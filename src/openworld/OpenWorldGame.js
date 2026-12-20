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
import { Overlay } from './ui/Overlay.js';

const STORAGE_REGION = new Map(REGIONS.map((region, index) => [region.id, index]));

export class OpenWorldGame {
  constructor({
    canvas = null,
    assets = {},
    onMessage = () => {},
    seed = 1640531527,
    storage,
    playerAssetId = 'player.topdownWayfarer',
    animalAssetId = 'animal.wildlife'
  } = {}) {
    this.canvas = canvas;
    this.assets = new AssetAdapter(assets);
    this.onMessage = onMessage;
    this.seed = seed;
    this.playerAssetId = playerAssetId;
    this.animalAssetId = animalAssetId;
    this.viewportWidth = canvas?.width || 640;
    this.viewportHeight = canvas?.height || 360;
    this.input = new Input();
    this.saveSystem = new OfflineSave(storage);
    this.savedState = this.saveSystem.load();
    const savedRegion = STORAGE_REGION.get(this.savedState?.region);
    this.regionIndex = savedRegion ?? 0;
    this.mapCache = new Map();
    this._activateRegion(this.regionIndex);
    this._validateActiveAssets();
    const savedPosition = this.savedState?.position;
    const spawn = savedPosition && !this.map.isBlockedAABB(
      savedPosition.x, savedPosition.y, 9, 7
    ) ? savedPosition : { x: 8.5 * TILE_SIZE, y: 24.5 * TILE_SIZE };
    this.player = new Player(spawn.x, spawn.y);
    this.camera = new Camera(this.viewportWidth, this.viewportHeight);
    this.camera.x = clamp(this.player.x - this.viewportWidth / 2, 0, this.map.width - this.viewportWidth);
    this.camera.y = clamp(this.player.y - this.viewportHeight / 2, 0, this.map.height - this.viewportHeight);
    this.overlay = new Overlay();
    this.interactions = new InteractionSystem(this);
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

  gather() {
    return this.interactions.gather();
  }

  update(dt) {
    const delta = Math.min(0.05, Math.max(0, Number.isFinite(dt) ? dt : 0));
    if (this.input.wasPressed('KeyE', 'Space', 'Enter')) this.interact();
    else if (this.input.wasPressed('KeyF')) this.gather();
    this.player.update(delta, this.input.movement(), this.map);
    for (const animal of this.animals) animal.update(delta, this.player, this.map);
    this.camera.follow(this.player, this.map.width, this.map.height, delta);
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
        this.camera.follow(this.player, this.map.width, this.map.height, 1);
      }
    }
    ctx.imageSmoothingEnabled = false;
    ctx.save?.();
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
    this.camera.x = clamp(this.player.x - this.viewportWidth / 2, 0, this.map.width - this.viewportWidth);
    this.camera.y = clamp(this.player.y - this.viewportHeight / 2, 0, this.map.height - this.viewportHeight);
    this._markCurrentTile();
    this.showMessage(`Entered ${this.map.region.name}.`, 3);
    this.saveSystem.markDirty();
    this.saveSystem.flush(this._snapshot());
    return true;
  }

  getPrompt() {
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
    for (const cached of this.mapCache.values()) cached.renderer.clear();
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
    this.exploration?.visitedRegions?.add(regionId);
  }

  _applyHarvested() {
    for (const resource of this.map.resources) {
      if (this.exploration.harvested.has(resource.id)) resource.remaining = 0;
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
      region: this.map.region.id,
      position: { x: this.player.x, y: this.player.y },
      positions: this.exploration.positions,
      inventory: this.exploration.inventory,
      gathered: this.exploration.gathered,
      harvested: [...this.exploration.harvested],
      visitedRegions: [...this.exploration.visitedRegions],
      seen: Object.fromEntries([...this.exploration.seen].map(([id, tiles]) => [id, [...tiles].slice(-1500)]))
    };
  }

  _drawWorldEntities(ctx) {
    const range = this.map.getVisibleTileRange(this.camera, 2);
    const minX = range.left * TILE_SIZE - 40;
    const maxX = (range.right + 1) * TILE_SIZE + 40;
    const minY = range.top * TILE_SIZE - 45;
    const maxY = (range.bottom + 1) * TILE_SIZE + 40;
    const drawables = [];
    for (const resource of this.resources) {
      if (resource.x >= minX && resource.x <= maxX && resource.y >= minY && resource.y <= maxY) {
        drawables.push({ y: resource.y, draw: () => this._drawResource(ctx, resource) });
      }
    }
    for (const building of this.map.buildings) {
      if (building.x >= minX && building.x <= maxX && building.y >= minY && building.y <= maxY) {
        drawables.push({
          y: building.y,
          draw: () => this.tileRenderer.drawBuilding(ctx, building)
        });
      }
    }
    for (const npc of this.npcs) {
      if (npc.x >= minX && npc.x <= maxX && npc.y >= minY && npc.y <= maxY) {
        drawables.push({ y: npc.y, draw: () => this._drawNpc(ctx, npc) });
      }
    }
    for (const animal of this.animals) {
      if (animal.x >= minX && animal.x <= maxX && animal.y >= minY && animal.y <= maxY) {
        drawables.push({ y: animal.y, draw: () => this._drawAnimal(ctx, animal) });
      }
    }
    if (this.player.x >= minX && this.player.x <= maxX && this.player.y >= minY && this.player.y <= maxY) {
      drawables.push({ y: this.player.y, draw: () => this._drawPlayer(ctx) });
    }
    drawables.sort((a, b) => a.y - b.y);
    for (const item of drawables) item.draw();
  }

  _drawPlayer(ctx) {
    if (!this.assets.draw(
      ctx, this.playerAssetId, this.player.getAnimation(), this.player.direction,
      this.player.animationTime, this.player.x - 16, this.player.y - 30, 32, 32
    )) throw new Error(`Missing top-down player animation: ${this.playerAssetId}/${this.player.getAnimation()}_${this.player.direction}.`);
  }

  _drawNpc(ctx, npc) {
    if (!this.assets.draw(ctx, npc.assetId, 'idle', 'down', 0, npc.x - 16, npc.y - 30, 32, 32)) {
      throw new Error(`Missing NPC sprite or idle animation: ${npc.assetId}.`);
    }
  }

  _drawAnimal(ctx, animal) {
    const moving = Math.hypot(animal.vx, animal.vy) > 2;
    const direction = Math.abs(animal.vx) > Math.abs(animal.vy)
      ? animal.vx < 0 ? 'left' : 'right'
      : animal.vy < 0 ? 'up' : 'down';
    const animation = `${moving ? 'walk' : 'idle'}_${animal.kind}`;
    if (!this.assets.draw(
      ctx, this.animalAssetId, animation, direction,
      animal.animationTime, animal.x - 12, animal.y - 22, 24, 24
    )) throw new Error(`Missing wildlife animation: ${this.animalAssetId}/${animation}_${direction}.`);
  }

  _drawResource(ctx, resource) {
    const animation = resource.remaining > 0
      ? (resource.kind === 'ore' ? 'ore_intact' : resource.kind === 'elemental-rock' ? 'elemental_rock_intact' : 'tree_intact')
      : (resource.kind === 'ore' ? 'ore_depleted' : resource.kind === 'elemental-rock' ? 'elemental_rock_depleted' : 'tree_depleted');
    if (!this.assets.draw(ctx, 'props.resources', animation, 'down', 0, resource.x - 16, resource.y - 32, 32, 32)) {
      throw new Error(`Missing resource sprite animation: props.resources/${animation}.`);
    }
  }

  _validateActiveAssets() {
    const player = this.assets.get(this.playerAssetId);
    if (!player) throw new Error(`Required top-down player asset is unavailable: ${this.playerAssetId}.`);
    for (const direction of ['down', 'left', 'right', 'up']) {
      for (const animation of ['idle', 'walk']) {
        const frames = player.metadata.animations?.[`${animation}_${direction}`]?.frames;
        if (!Array.isArray(frames) || !frames.length) {
          throw new Error(`Player sprite is missing ${animation}_${direction} frames.`);
        }
      }
    }

    const wildlife = this.assets.get(this.animalAssetId);
    if (!wildlife) throw new Error(`Required wildlife spritesheet is unavailable: ${this.animalAssetId}.`);
    for (const species of ['hare', 'deer']) {
      for (const direction of ['down', 'left', 'right', 'up']) {
        for (const animation of ['idle', 'walk']) {
          const frames = wildlife.metadata.animations?.[`${animation}_${species}_${direction}`]?.frames;
          if (!Array.isArray(frames) || !frames.length) {
            throw new Error(`Wildlife sheet is missing ${animation}_${species}_${direction} frames.`);
          }
        }
      }
    }

    for (const npc of this.map.npcs) {
      const metadata = this.assets.get(npc.assetId)?.metadata;
      if (!metadata?.animations?.idle?.frames?.length) {
        throw new Error(`Required NPC idle sprite is unavailable: ${npc.assetId}.`);
      }
    }
    if (!this.assets.get('props.resources')?.metadata?.animations) {
      throw new Error('Required resource sprite sheet is unavailable.');
    }
    for (const [assetId, animationNames] of [
      ['tileset.wood', ['ground', 'detail']],
      ['tileset.water', ['ground', 'detail']],
      ['tileset.metal', ['ground', 'detail']],
      ['props.gates', ['dungeon_gate']]
    ]) {
      const metadata = this.assets.get(assetId)?.metadata;
      if (!metadata) throw new Error(`Required world art asset is unavailable: ${assetId}.`);
      for (const animation of animationNames) {
        if (!metadata.animations?.[animation]?.frames?.length) {
          throw new Error(`World art asset ${assetId} is missing the ${animation} frames.`);
        }
      }
    }
    const buildings = this.assets.get('building.village')?.metadata;
    for (const building of ['cottage', 'smithy_workshop', 'shrine_inn']) {
      if (!buildings?.animations?.[building]?.frames?.length) {
        throw new Error(`Village building artwork is missing: ${building}.`);
      }
    }
  }
}
