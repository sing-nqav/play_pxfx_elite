import { AssetAdapter } from './assets/AssetRegistry.js';
import { Camera } from './core/Camera.js';
import { Input } from './core/Input.js';
import { clamp } from './core/math.js';
import { REGIONS, TILE_SIZE } from './world/regions.js';
import { WorldMap } from './world/WorldMap.js';
import { TileRenderer } from './world/TileRenderer.js';
import { Player } from './player/Player.js';
import { NPC } from './npc/NPC.js';
import { Wildlife } from './animals/Wildlife.js';
import { InteractionSystem } from './systems/InteractionSystem.js';
import { OfflineSave } from './systems/OfflineSave.js';
import { ResourceSystem } from './systems/ResourceSystem.js';
import { FarmingSystem } from './systems/FarmingSystem.js';
import { FishingSystem } from './systems/FishingSystem.js';
import { Overlay } from './ui/Overlay.js';

const STORAGE_REGION = new Map(REGIONS.map((region, index) => [region.id, index]));

export class OpenWorldGame {
  constructor({
    canvas = null,
    assets = {},
    onMessage = () => {},
    seed = 1640531527,
    storage,
    playerAssetId = 'player.obliqueWayfarer',
    animalAssetId = 'animal.obliqueWildlife',
    domesticAssetId = 'animal.obliqueDomestic'
  } = {}) {
    this.canvas = canvas;
    this.assets = new AssetAdapter(assets);
    this.onMessage = onMessage;
    this.seed = seed;
    this.playerAssetId = playerAssetId;
    this.animalAssetId = animalAssetId;
    this.domesticAssetId = domesticAssetId;
    this.viewportWidth = canvas?.width || 640;
    this.viewportHeight = canvas?.height || 360;
    this.input = new Input();
    this.saveSystem = new OfflineSave(storage);
    this.savedState = this.saveSystem.load();
    const savedRegion = STORAGE_REGION.get(this.savedState?.region);
    this.regionIndex = savedRegion ?? 1;
    this.mapCache = new Map();
    this._activateRegion(this.regionIndex);
    this._validateActiveAssets();
    const savedPosition = this.savedState?.position;
    const spawn = savedPosition && !this.map.isBlockedAABB(
      savedPosition.x, savedPosition.y, 9, 7
    ) ? savedPosition : { x: 35.5 * TILE_SIZE, y: 30.5 * TILE_SIZE };
    this.player = new Player(spawn.x, spawn.y, { profile: this.savedState.player });
    this.camera = new Camera(this.viewportWidth, this.viewportHeight);
    const projectedSpawn = this.map.projection.worldToScreen(
      this.player.x, this.player.y, this._elevationAt(this.player.x, this.player.y)
    );
    this.camera.x = clamp(
      projectedSpawn.x - this.viewportWidth / 2, 0,
      this.map.projectedBounds.width - this.viewportWidth
    );
    this.camera.y = clamp(
      projectedSpawn.y - this.viewportHeight / 2, 0,
      this.map.projectedBounds.height - this.viewportHeight
    );
    this.overlay = new Overlay();
    this.interactions = new InteractionSystem(this);
    this.resourceSystem = new ResourceSystem(this);
    this.farmingSystem = new FarmingSystem(this);
    this.fishingSystem = new FishingSystem(this);
    this.message = '';
    this.messageTime = 0;
    this.exploration = {
      gathered: this.savedState?.gathered ?? 0,
      inventory: { ...(this.savedState?.inventory ?? {}) },
      harvested: new Set(this.savedState?.harvested ?? []),
      visitedRegions: new Set(this.savedState?.visitedRegions ?? [this.map.region.id]),
      positions: { ...(this.savedState?.positions ?? {}) },
      seen: new Map()
    };
    for (const [regionId, tiles] of Object.entries(this.savedState?.seen ?? {})) {
      this.exploration.seen.set(regionId, new Set(tiles));
    }
    this._restoreLifecycleState();
    this.exploration.visitedRegions.add(this.map.region.id);
    this._applyHarvested();
    this._markCurrentTile();
  }

  get resources() { return this.map.resources; }
  get npcs() { return this.map.npcs; }
  get animals() { return this.map.animals; }
  get seenCount() { return this.exploration.seen.get(this.map.region.id)?.size ?? 0; }

  attachInput(target = this.canvas?.ownerDocument?.defaultView ?? globalThis.window ?? this.canvas) {
    this.input.attach(target, this.canvas ?? target);
  }

  detachInput() {
    this.input.detach();
  }

  setKey(code, down) {
    this.input.setKey(code, down);
  }

  interact() {
    return this.interactions.interact();
  }

  setPlayerProfile(profile) {
    if (!profile || typeof profile !== 'object') return false;
    this.savedState.player = {
      ...(this.savedState.player ?? {}),
      ...profile,
      creationComplete: true
    };
    this.player.profile = this.savedState.player;
    if (typeof profile.assetId === 'string') this.playerAssetId = profile.assetId;
    this.saveSystem.markDirty();
    this.saveSystem.flush(this._snapshot());
    return true;
  }

  gather() {
    return this.interactions.gather();
  }

  update(dt) {
    const delta = Math.min(0.05, Math.max(0, Number.isFinite(dt) ? dt : 0));
    if (this.input.wasPressed('KeyE', 'Space', 'Enter')) this.interact();
    else if (this.input.wasPressed('KeyF')) this.gather();
    if (this.input.wasPressed('Equal', 'NumpadAdd')) {
      this.camera.setZoom(this.camera.zoom + 0.1, this.map.projectedBounds);
    } else if (this.input.wasPressed('Minus', 'NumpadSubtract')) {
      this.camera.setZoom(this.camera.zoom - 0.1, this.map.projectedBounds);
    }
    const pan = this.input.consumeCameraPan();
    if (pan.x || pan.y) this.camera.pan(-pan.x, -pan.y, this.map.projectedBounds);
    const wheel = this.input.consumeWheel();
    if (wheel) {
      this.camera.setZoom(
        this.camera.zoom * Math.exp(-wheel * 0.001),
        this.map.projectedBounds
      );
    }
    const running = this.input.keys.has('ShiftLeft') || this.input.keys.has('ShiftRight');
    this.player.update(delta, this.input.movement(), this.map, this.map.projection, running);
    for (const npc of this.npcs) npc.update(delta, this.player, this.map);
    for (const animal of this.animals) animal.update(delta, this.player, this.map);
    this.resourceSystem.update(delta);
    this.farmingSystem.update(delta);
    this.fishingSystem.update(delta);
    const playerScreen = this.map.projection.worldToScreen(
      this.player.x, this.player.y, this._elevationAt(this.player.x, this.player.y)
    );
    this.camera.follow(playerScreen, this.map.projectedBounds, delta);
    if (this.messageTime > 0) {
      this.messageTime -= delta;
      if (this.messageTime <= 0) this.message = '';
    }
    this._markCurrentTile();
    this.saveSystem.update(delta, this._snapshot());
    this.input.endFrame();
  }

  render(ctx = this.canvas?.getContext?.('2d')) {
    if (!ctx) return;
    if (this.canvas?.width && this.canvas?.height) {
      if (this.viewportWidth !== this.canvas.width || this.viewportHeight !== this.canvas.height) {
        this.viewportWidth = this.canvas.width;
        this.viewportHeight = this.canvas.height;
        this.camera.resize(this.viewportWidth, this.viewportHeight);
        this.camera.follow(
          this.map.projection.worldToScreen(
            this.player.x, this.player.y, this._elevationAt(this.player.x, this.player.y)
          ),
          this.map.projectedBounds,
          1
        );
      }
    }
    ctx.imageSmoothingEnabled = false;
    ctx.save?.();
    ctx.scale?.(this.camera.zoom, this.camera.zoom);
    ctx.translate?.(-this.camera.x, -this.camera.y);
    this.tileRenderer.draw(ctx, this.camera);
    this._drawWorldEntities(ctx);
    ctx.restore?.();
    this.overlay.draw(ctx, this);
  }

  showMessage(message, seconds = 3.5) {
    this.message = message;
    this.messageTime = seconds;
    this.onMessage(message);
  }

  changeRegion(portal) {
    const targetIndex = portal.targetIndex ?? STORAGE_REGION.get(portal.targetRegion);
    if (targetIndex == null || targetIndex < 0 || targetIndex >= REGIONS.length) return false;
    this.exploration.positions[this.map.region.id] = { x: this.player.x, y: this.player.y };
    this.saveSystem.markDirty();
    this._activateRegion(targetIndex);
    this._applyHarvested();
    const remembered = this.exploration.positions[this.map.region.id];
    const spawn = remembered && !this.map.isBlockedAABB(remembered.x, remembered.y, 9, 7)
      ? remembered
      : portal.spawn;
    this.player.x = spawn.x;
    this.player.y = spawn.y;
    this.player.moving = false;
    this.exploration.visitedRegions.add(this.map.region.id);
    this.camera.resetPan();
    const projectedSpawn = this.map.projection.worldToScreen(
      this.player.x, this.player.y, this._elevationAt(this.player.x, this.player.y)
    );
    this.camera.x = clamp(
      projectedSpawn.x - this.viewportWidth / (2 * this.camera.zoom), 0,
      this.map.projectedBounds.width - this.viewportWidth / this.camera.zoom
    );
    this.camera.y = clamp(
      projectedSpawn.y - this.viewportHeight / (2 * this.camera.zoom), 0,
      this.map.projectedBounds.height - this.viewportHeight / this.camera.zoom
    );
    this._markCurrentTile();
    this.showMessage(`Entered ${this.map.region.name}.`, 3);
    this.saveSystem.markDirty();
    this.saveSystem.flush(this._snapshot());
    return true;
  }

  getPrompt() {
    if (this.fishingSystem?.active) return 'E · Reel in';
    const fishingSpot = this.fishingSystem?.nearest(32);
    if (fishingSpot) return 'E · Fish';
    const farmPlot = this.farmingSystem?.nearest(32);
    if (farmPlot) return farmPlot.stage === 0
      ? 'E · Plant Hearthroot'
      : farmPlot.stage === 1 && !farmPlot.watered
        ? 'E · Water crop'
        : farmPlot.stage >= 3
          ? 'E · Harvest crop'
          : 'E · Check crop';
    const portal = this.interactions.nearest(this.map.portals, 42);
    if (portal) return `E · ${portal.label}`;
    if (this.interactions.nearest(this.npcs, 42)) return 'E · Talk';
    const animal = this.interactions.nearest(this.animals, 34);
    if (animal) return `E · Observe ${animal.kind}`;
    if (this.interactions.nearest(this.resources.filter((item) => item.remaining > 0), 42)) return 'F · Gather';
    return '';
  }

  dispose() {
    this.detachInput();
    this.saveSystem.markDirty();
    this.saveSystem.flush(this._snapshot());
  }

  _activateRegion(index) {
    this.regionIndex = index;
    const regionId = REGIONS[index].id;
    if (!this.mapCache.has(regionId)) {
      const map = new WorldMap(index, this.seed);
      map.npcs = map.npcs.map((npc) => new NPC(npc));
      map.animals = map.animals.map((animal) => new Wildlife(animal));
      this.mapCache.set(regionId, { map, renderer: new TileRenderer(map, this.assets) });
    }
    const cached = this.mapCache.get(regionId);
    this.map = cached.map;
    this.tileRenderer = cached.renderer;
    this.projection = this.map.projection;
    this.exploration?.visitedRegions?.add(regionId);
  }

  _applyHarvested() {
    for (const resource of this.map.resources) {
      if (this.exploration.harvested.has(resource.id)) resource.remaining = 0;
    }
  }

  _restoreLifecycleState() {
    for (const resource of this.resources) {
      const state = this.savedState?.resources?.[resource.id];
      if (state) {
        resource.remaining = state.remaining;
        resource.hp = state.hp;
        resource.regrowTimer = state.regrowTimer;
      }
      this.resourceSystem.restore(resource);
    }
    for (const plot of this.map.farmPlots) {
      const state = this.savedState?.crops?.[plot.id];
      if (!state) continue;
      plot.stage = state.stage;
      plot.watered = state.watered;
      plot.timer = state.timer;
    }
  }

  _markCurrentTile() {
    const regionId = this.map.region.id;
    if (!this.exploration.seen.has(regionId)) this.exploration.seen.set(regionId, new Set());
    const tiles = this.exploration.seen.get(regionId);
    const key = `${Math.floor(this.player.x / TILE_SIZE)},${Math.floor(this.player.y / TILE_SIZE)}`;
    if (!tiles.has(key)) {
      tiles.add(key);
      this.saveSystem.markDirty();
    }
  }

  _snapshot() {
    return {
      ...this.savedState,
      region: this.map.region.id,
      position: { x: this.player.x, y: this.player.y },
      player: this.player.profile,
      positions: this.exploration.positions,
      inventory: this.exploration.inventory,
      gathered: this.exploration.gathered,
      harvested: [...this.exploration.harvested],
      visitedRegions: [...this.exploration.visitedRegions],
      seen: Object.fromEntries([...this.exploration.seen].map(([id, tiles]) => [id, [...tiles].slice(-1500)])),
      resources: Object.fromEntries(this.resources.map((resource) => [resource.id, {
        remaining: resource.remaining,
        hp: resource.hp,
        regrowTimer: resource.regrowTimer
      }])),
      crops: Object.fromEntries(this.map.farmPlots.map((plot) => [plot.id, {
        stage: plot.stage,
        watered: plot.watered,
        timer: plot.timer
      }]))
    };
  }

  _drawWorldEntities(ctx) {
    const range = this.map.getVisibleTileRange(this.camera, 5);
    const minX = range.left * TILE_SIZE;
    const maxX = (range.right + 1) * TILE_SIZE;
    const minY = range.top * TILE_SIZE;
    const maxY = (range.bottom + 1) * TILE_SIZE;
    const drawables = [];
    const add = (entity, draw) => {
      if (entity.x < minX || entity.x > maxX || entity.y < minY || entity.y > maxY) return;
      drawables.push({
        depth: entity.x + entity.y - (entity.elevation ?? 0) * TILE_SIZE,
        draw
      });
    };
    for (const object of this.map.staticObjects) {
      add(object, () => this.tileRenderer.drawProp(
        ctx, object.kind, object.x, object.y, object.elevation
      ));
    }
    for (const resource of this.resources) {
      add(resource, () => this._drawResource(ctx, resource));
    }
    for (const building of this.map.buildings) {
      add(building, () => this.tileRenderer.drawBuilding(ctx, building));
    }
    for (const npc of this.npcs) {
      add(npc, () => this._drawNpc(ctx, npc));
    }
    for (const animal of this.animals) {
      add(animal, () => this._drawAnimal(ctx, animal));
    }
    add(this.player, () => this._drawPlayer(ctx));
    drawables.sort((a, b) => a.depth - b.depth);
    for (const item of drawables) item.draw();
  }

  _drawPlayer(ctx) {
    const elevation = this._elevationAt(this.player.x, this.player.y);
    this.tileRenderer.drawCharacter(
      ctx, this.playerAssetId, this.player.getAnimation(), this.player.direction,
      this.player.animationTime, this.player.x, this.player.y, elevation
    );
  }

  _drawNpc(ctx, npc) {
    this.tileRenderer.drawCharacter(
      ctx, npc.assetId, npc.moving ? 'walk' : 'idle',
      npc.direction, npc.animationTime, npc.x, npc.y,
      this._elevationAt(npc.x, npc.y)
    );
  }

  _drawAnimal(ctx, animal) {
    const moving = Math.hypot(animal.vx, animal.vy) > 2;
    const direction = Math.abs(animal.vx) > Math.abs(animal.vy)
      ? animal.vx < 0 ? 'left' : 'right'
      : animal.vy < 0 ? 'up' : 'down';
    const animation = `${moving ? 'walk' : 'idle'}_${animal.kind}`;
    const domestic = ['goat', 'sheep'].includes(animal.kind);
    const assetId = domestic ? this.domesticAssetId : this.animalAssetId;
    const point = this.map.projection.worldToScreen(
      animal.x, animal.y, this._elevationAt(animal.x, animal.y)
    );
    if (!this.assets.draw(
      ctx, assetId, animation, direction,
      animal.animationTime, point.x - 24, point.y - 44, 48, 48
    )) throw new Error(`Missing oblique animal animation: ${assetId}/${animation}_${direction}.`);
  }

  _drawResource(ctx, resource) {
    const kind = !resource.remaining ? 'stump'
      : resource.kind === 'ore' ? 'ore_rock'
        : resource.kind === 'elemental-rock' || resource.kind === 'crystal_ore' ? 'crystal_ore'
          : resource.kind === 'berry' ? 'berry_bush'
            : resource.kind === 'herb' ? 'flower_clump'
              : resource.kind === 'tree' || resource.kind === 'wood' ? 'oak' : 'vegetable_crate';
    this.tileRenderer.drawProp(
      ctx, kind, resource.x, resource.y, this._elevationAt(resource.x, resource.y)
    );
  }

  _elevationAt(x, y) {
    return this.map.elevationAt(Math.floor(x / TILE_SIZE), Math.floor(y / TILE_SIZE));
  }

  _validateActiveAssets() {
    const player = this.assets.get(this.playerAssetId);
    if (!player) throw new Error(`Required oblique player asset is unavailable: ${this.playerAssetId}.`);
    const frameWidth = player.metadata?.frameWidth ?? 32;
    const directions = frameWidth >= 48
      ? ['down', 'down_right', 'right', 'up_right', 'up', 'up_left', 'left', 'down_left']
      : ['down', 'left', 'right', 'up'];
    const animations = frameWidth >= 48
      ? ['idle', 'walk', 'run', 'attack', 'skill', 'dodge', 'hurt', 'death', 'interact']
      : ['idle', 'walk'];
    for (const direction of directions) {
      for (const animation of animations) {
        const frames = player.metadata.animations?.[`${animation}_${direction}`]?.frames;
        if (!Array.isArray(frames) || !frames.length) {
          throw new Error(`Oblique player sprite is missing ${animation}_${direction} frames.`);
        }
      }
    }

    const wildlife = this.assets.get(this.animalAssetId);
    if (!wildlife) throw new Error(`Required oblique wildlife spritesheet is unavailable: ${this.animalAssetId}.`);
    for (const species of ['hare', 'deer']) {
      for (const direction of ['down', 'left', 'right', 'up']) {
        for (const animation of ['idle', 'walk']) {
          const frames = wildlife.metadata.animations?.[`${animation}_${species}_${direction}`]?.frames;
          if (!Array.isArray(frames) || !frames.length) {
            throw new Error(`Oblique wildlife sheet is missing ${animation}_${species}_${direction} frames.`);
          }
        }

        const domestic = this.assets.get(this.domesticAssetId);
        if (!domestic) throw new Error(`Required domestic animal spritesheet is unavailable: ${this.domesticAssetId}.`);
        for (const species of ['goat', 'sheep']) {
          for (const direction of ['down', 'left', 'right', 'up']) {
            for (const animation of ['idle', 'walk']) {
              const frames = domestic.metadata.animations?.[`${animation}_${species}_${direction}`]?.frames;
              if (!Array.isArray(frames) || !frames.length) {
                throw new Error(`Domestic animal sheet is missing ${animation}_${species}_${direction} frames.`);
              }
            }
          }
        }
      }
    }

    for (const npc of this.map.npcs) {
      const metadata = this.assets.get(npc.assetId)?.metadata;
      if (!['down', 'left', 'right', 'up'].every((direction) =>
        metadata?.animations?.[`idle_${direction}`]?.frames?.length
      )) {
        throw new Error(`Required oblique NPC sprite is unavailable: ${npc.assetId}.`);
      }
    }
    const terrain = this.assets.get('terrain.isometric')?.metadata?.animations;
    for (const surface of [
      'grass', 'grass_light', 'grass_forest', 'dirt', 'village_road', 'stone',
      'sand', 'water', 'deep_water', 'shore', 'bridge', 'farm_soil', 'crop_rows',
      'cave_floor', 'ramp_grass', 'cliff_grass', 'cliff_rock', 'flowers'
    ]) {
      if (!terrain?.[surface]?.frames?.length) {
        throw new Error(`Isometric terrain atlas is missing ${surface}.`);
      }
    }
    const props = this.assets.get('environment.isometricProps')?.metadata?.animations;
    for (const prop of [
      'oak', 'pine', 'young_tree', 'berry_bush', 'ore_rock', 'crystal_ore',
      'flower_clump', 'fence_east', 'fence_south', 'campfire', 'well',
      'vegetable_crate', 'signpost', 'reed_clump', 'mine_entrance', 'stump'
    ]) {
      if (!props?.[prop]?.frames?.length) throw new Error(`Isometric prop atlas is missing ${prop}.`);
    }
    const buildings = this.assets.get('building.village')?.metadata;
    for (const building of ['cottage', 'smithy_workshop', 'shrine_inn']) {
      if (!buildings?.animations?.[building]?.frames?.length) {
        throw new Error(`Village building artwork is missing: ${building}.`);
      }
    }
  }
}
