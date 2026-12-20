import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { AssetAdapter, IsoProjection, OpenWorldGame, WorldMap } from '../src/openworld/index.js';

const first = new WorldMap(0, 12345);
const repeated = new WorldMap(0, 12345);
const different = new WorldMap(0, 54321);
assert.deepEqual(first.tiles, repeated.tiles, 'region terrain is deterministic for the same seed');
assert.deepEqual(first.surfaces, repeated.surfaces, 'ground surfaces are deterministic');
assert.deepEqual(first.staticObjects, repeated.staticObjects, 'placed world props are deterministic');
assert.deepEqual(first.npcs, repeated.npcs, 'generated residents are deterministic');
assert.notDeepEqual(first.tiles, different.tiles, 'different seeds produce different terrain');

const projection = new IsoProjection(72 * 32, 48 * 32);
const projectedPoint = projection.worldToScreen(640, 384, 1);
const unprojectedPoint = projection.screenToWorld(projectedPoint.x, projectedPoint.y, 1);
assert.ok(Math.abs(unprojectedPoint.x - 640) < 0.001);
assert.ok(Math.abs(unprojectedPoint.y - 384) < 0.001);

const spriteDraws = [];
const sprites = new AssetAdapter({
  'player.traveler': {
    image: { width: 96, height: 32 },
    metadata: {
      frameWidth: 32,
      frameHeight: 32,
      animations: {
        walk: {
          frames: [0, 1],
          directions: { left: { frames: [2] } }
        }
      }
    }
  }
});
assert.equal(sprites.draw({ drawImage: (...args) => spriteDraws.push(args) },
  'player.traveler', 'walk', 'left', 0, 1, 2, 32, 32), true);
assert.equal(spriteDraws[0][1], 64, 'directional asset metadata selects the matching sprite frame');

const stored = new Map();
const storage = {
  getItem: (key) => stored.get(key) ?? null,
  setItem: (key, value) => stored.set(key, value)
};
const openWorldManifest = JSON.parse(await readFile(resolve('assets/openworld_manifest.json'), 'utf8'));
const runtimeAssets = {};
for (const entry of openWorldManifest.assets) {
  const metadata = JSON.parse(await readFile(resolve(entry.metadata), 'utf8'));
  runtimeAssets[entry.id] = {
    image: {
      width: (metadata.columns ?? metadata.frameCount ?? 1) * metadata.frameWidth,
      height: (metadata.rows ?? Math.ceil((metadata.frameCount ?? 1) / (metadata.columns ?? metadata.frameCount ?? 1)))
        * metadata.frameHeight,
      id: entry.id
    },
    metadata
  };
}
const messages = [];
const game = new OpenWorldGame({
  seed: 12345, storage, assets: runtimeAssets, onMessage: (message) => messages.push(message)
});
assert.equal(game.map.region.id, 'village', 'new games begin in the reconstructed village');
for (const surface of ['stone', 'farm_soil', 'crop_rows', 'shore', 'water', 'bridge', 'cliff_grass', 'ramp_grass']) {
  assert.ok(game.map.surfaces.includes(surface), `village composition includes ${surface}`);
}
assert.ok(game.map.buildings.length >= 3, 'village contains service and residential buildings');
assert.ok(game.map.staticObjects.some((object) => object.kind === 'mine_entrance'));
assert.ok(game.map.elevations.some((elevation) => elevation > 0), 'village mine has an elevated ridge');
assert.ok(game.map.zones.some((zone) => zone.id === 'farm'));
assert.ok(game.map.zones.some((zone) => zone.id === 'lake'));
assert.ok(game.map.zones.some((zone) => zone.id === 'mining-ridge'));
assert.ok(game.map.farmPlots.length >= 12, 'village has interactive farm plots');
assert.ok(game.map.fishingSpots.length >= 1, 'village has a real fishing spot');
assert.ok(game.map.portals.some((portal) => portal.targetRegion === 'caves'),
  'village mine entrance is connected to the cave region');
const rampPoint = { x: 59.5 * game.map.tileSize, y: 13.5 * game.map.tileSize };
const raisedRampPoint = { x: 60.5 * game.map.tileSize, y: 13.5 * game.map.tileSize };
assert.equal(game.map.surfaceAt(60, 13), 'ramp_grass');
assert.equal(game.map.elevationAt(60, 13), 1);
assert.equal(game.map.isBlockedAABB(
  raisedRampPoint.x, raisedRampPoint.y, 5, 5, rampPoint.x, rampPoint.y
), false, 'the authored ramp connects lower ground to the raised mine');
const cliffFrom = { x: 64.5 * game.map.tileSize, y: 15.5 * game.map.tileSize };
const cliffTop = { x: 64.5 * game.map.tileSize, y: 14.5 * game.map.tileSize };
assert.equal(game.map.isBlockedAABB(cliffTop.x, cliffTop.y, 5, 5, cliffFrom.x, cliffFrom.y),
  true, 'elevated cliff edges block movement outside the ramp');

const startX = game.player.x;
const startY = game.player.y;
game.setKey('KeyD', true);
game.setKey('KeyS', true);
game.update(0.05);
assert.ok(game.player.x > startX && game.player.y > startY,
  'projected diagonal input moves across both logical world axes');
assert.equal(game.player.direction, 'down_right', 'diagonal motion resolves to an eight-way facing direction');
game.setKey('KeyD', false);
game.setKey('KeyS', false);
const beforeScreenUp = game.map.projection.worldToScreen(game.player.x, game.player.y);
game.setKey('KeyW', true);
game.update(0.05);
game.setKey('KeyW', false);
const afterScreenUp = game.map.projection.worldToScreen(game.player.x, game.player.y);
assert.ok(afterScreenUp.y < beforeScreenUp.y, 'up input moves upward on the projected screen');
const animationTime = game.player.animationTime;
game.update(0.05);
assert.equal(game.player.getAnimation(), 'idle');
assert.ok(game.player.animationTime > animationTime, 'idle animation time advances');

let collision = null;
for (let y = 2; y < game.map.rows - 2 && !collision; y++) {
  for (let x = 2; x < game.map.columns - 2; x++) {
    if (!game.map.isBlockedTile(game.map.tileAt(x, y))
      && !game.map.isBlockedTile(game.map.tileAt(x + 1, y))
      && game.map.isBlockedTile(game.map.tileAt(x + 1, y - 1))) {
      collision = { x, y };
      break;
    }
  }
}
assert.ok(collision, 'generated region contains a solid obstacle');
game.player.x = (collision.x + 0.5) * game.map.tileSize;
game.player.y = (collision.y + 0.5) * game.map.tileSize;
for (let i = 0; i < 60; i++) {
  game.setKey('KeyD', true);
  game.update(0.05);
}
game.setKey('KeyD', false);
assert.ok(game.player.y >= collision.y * game.map.tileSize + game.player.radiusY - 0.1,
  'logical collision blocks a diagonal step into solid terrain');

game.camera.x = 0;
game.camera.y = 0;
game.camera.resetPan();
const oldCamera = { x: game.camera.x, y: game.camera.y };
game.player.x = 1300;
game.player.y = 1100;
game.update(0.05);
assert.ok(game.camera.x > oldCamera.x && game.camera.y > oldCamera.y, 'camera follows the player in both axes');

const resident = game.npcs[0];
game.player.x = resident.x;
game.player.y = resident.y;
assert.equal(game.interact(), true, 'nearby NPCs can be interacted with');
assert.ok(messages.some((message) => message.includes(resident.name)), 'NPC interaction produces dialogue');

const resource = game.resources.find((candidate) =>
  game.npcs.every((npc) => Math.hypot(candidate.x - npc.x, candidate.y - npc.y) > 60)
);
assert.ok(resource, 'region has gatherable resources');
const harvestedId = resource.id;
game.player.x = resource.x;
game.player.y = resource.y;
for (let attempt = 0; attempt < 6 && resource.remaining > 0; attempt++) {
  assert.equal(game.gather(), true, 'nearby resources accept harvest hits');
}
assert.equal(resource.remaining, 0);
assert.equal(game.exploration.gathered, 1);

const farmPlot = game.map.farmPlots[0];
game.player.x = farmPlot.x;
game.player.y = farmPlot.y;
assert.equal(game.interact(), true, 'farm plots accept planting');
assert.equal(farmPlot.stage, 1);
assert.equal(game.interact(), true, 'planted crops accept watering');
assert.equal(farmPlot.watered, true);
for (let i = 0; i < 40; i++) game.farmingSystem.update(1);
assert.equal(farmPlot.stage, 3, 'watered crops advance through growth stages');
assert.equal(game.interact(), true, 'mature crops can be harvested');
assert.equal(farmPlot.stage, 0);

const fishingSpot = game.map.fishingSpots[0];
game.player.x = fishingSpot.x;
game.player.y = fishingSpot.y;
assert.equal(game.interact(), true, 'a real lake fishing spot starts fishing');
assert.equal(game.fishingSystem.active, true);
game.fishingSystem.position = 0.5;
assert.equal(game.interact(), true, 'the fishing minigame can reel in');
assert.equal(game.exploration.inventory.fish, 1);

const domestic = game.animals.find((animal) => animal.kind === 'goat');
assert.ok(domestic, 'village contains domestic goat wildlife');
const npcBefore = { x: resident.x, y: resident.y };
resident.timer = 0;
resident.update(0.1, game.player, game.map);
assert.ok(Number.isFinite(resident.x) && Number.isFinite(resident.y), 'NPC behavior remains in valid coordinates');

const eastGate = game.map.portals.find((portal) => portal.targetRegion === 'grassland');
assert.ok(eastGate);
game.player.x = eastGate.x;
game.player.y = eastGate.y;
assert.equal(game.interact(), true, 'gate interaction changes regions');
assert.equal(game.map.region.id, 'grassland');
assert.ok(Math.abs(game.player.x - 5.5 * game.map.tileSize) < 1, 'entry uses the matching destination spawn');
const westGate = game.map.portals.find((portal) => portal.targetRegion === 'village');
assert.ok(westGate);
game.player.x = westGate.x;
game.player.y = westGate.y;
game.interact();
assert.equal(game.map.region.id, 'village');
assert.ok(game.exploration.visitedRegions.has('grassland'), 'visited region state is retained between transitions');
assert.ok(Math.abs(game.player.x - eastGate.x) < 1, 'return travel restores the saved village position');

const context = {
  save() {}, restore() {}, translate() {}, scale() {}, fillRect() {}, fillText() {}, drawImage() {},
  set fillStyle(value) {}, set font(value) {}, set textBaseline(value) {}, set textAlign(value) {},
  set imageSmoothingEnabled(value) {}
};
const drawnAssetIds = [];
context.drawImage = (image) => drawnAssetIds.push(image.id);
game.player.x = 35.5 * game.map.tileSize;
game.player.y = 30.5 * game.map.tileSize;
game.camera.follow(
  game.map.projection.worldToScreen(game.player.x, game.player.y),
  game.map.projectedBounds, 1
);
game.render(context);
assert.ok(drawnAssetIds.includes('terrain.isometric'), 'the active world renders actual isometric ground PNGs');
assert.ok(drawnAssetIds.includes('environment.isometricProps'), 'the active world renders isometric prop PNGs');
assert.ok(drawnAssetIds.includes('building.village'), 'the active village renders isometric building PNGs');
const previousZoom = game.camera.zoom;
game.camera.setZoom(previousZoom + 0.1, game.map.projectedBounds);
assert.ok(game.camera.zoom > previousZoom, 'camera zoom is configurable');
const previousPan = { x: game.camera.offsetX, y: game.camera.offsetY };
game.camera.pan(20, -10, game.map.projectedBounds);
assert.ok(game.camera.offsetX > previousPan.x && game.camera.offsetY < previousPan.y,
  'camera panning changes the projected view');
game.dispose();
const restored = new OpenWorldGame({ seed: 12345, storage, assets: runtimeAssets });
assert.equal(restored.exploration.gathered, 1, 'offline save restores exploration progress');
assert.ok(Object.values(restored.exploration.inventory).reduce((sum, value) => sum + value, 0) >= 1);
assert.equal(restored.map.region.id, 'village');
assert.equal(restored.resources.find((item) => item.id === harvestedId).remaining, 0, 'harvested resources stay depleted after reload');
restored.dispose();

console.log('PASS open-world movement, collisions, deterministic regions, interactions, transitions, camera, rendering, and offline save');
