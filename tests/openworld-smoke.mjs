import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { AssetAdapter, OpenWorldGame, WorldMap } from '../src/openworld/index.js';

const first = new WorldMap(0, 12345);
const repeated = new WorldMap(0, 12345);
const different = new WorldMap(0, 54321);
assert.deepEqual(first.tiles, repeated.tiles, 'region terrain is deterministic for the same seed');
assert.deepEqual(first.npcs, repeated.npcs, 'generated residents are deterministic');
assert.notDeepEqual(first.tiles, different.tiles, 'different seeds produce different terrain');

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
        * metadata.frameHeight
    },
    metadata
  };
}
const messages = [];
const game = new OpenWorldGame({
  seed: 12345, storage, assets: runtimeAssets, onMessage: (message) => messages.push(message)
});

const startX = game.player.x;
const startY = game.player.y;
game.setKey('KeyD', true);
game.setKey('KeyS', true);
game.update(0.05);
assert.ok(game.player.x > startX && game.player.y > startY, 'normalized eight-way input moves on both axes');
assert.equal(game.player.direction, 'down', 'diagonal motion retains a four-way facing direction');
game.setKey('KeyD', false);
game.setKey('KeyS', false);
const animationTime = game.player.animationTime;
game.update(0.05);
assert.equal(game.player.getAnimation(), 'idle');
assert.ok(game.player.animationTime > animationTime, 'idle animation time advances');

let collision = null;
for (let y = 2; y < game.map.rows - 2 && !collision; y++) {
  for (let x = 2; x < game.map.columns - 2; x++) {
    if (!game.map.isBlockedTile(game.map.tileAt(x, y))
      && game.map.isBlockedTile(game.map.tileAt(x + 1, y))) {
      collision = { x, y };
      break;
    }
  }
}
assert.ok(collision, 'generated region contains a solid obstacle');
game.player.x = (collision.x + 0.5) * game.map.tileSize;
game.player.y = (collision.y + 0.5) * game.map.tileSize;
for (let i = 0; i < 35; i++) {
  game.setKey('KeyD', true);
  game.update(0.05);
}
game.setKey('KeyD', false);
assert.ok(
  game.player.x + game.player.radiusX <= (collision.x + 1) * game.map.tileSize + 0.1,
  'player collision blocks movement through solid terrain'
);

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
assert.equal(game.gather(), true, 'nearby resources can be harvested');
assert.equal(resource.remaining, 0);
assert.equal(game.exploration.gathered, 1);

const eastGate = game.map.portals.find((portal) => portal.targetRegion === 'village');
game.player.x = eastGate.x;
game.player.y = eastGate.y;
assert.equal(game.interact(), true, 'gate interaction changes regions');
assert.equal(game.map.region.id, 'village');
assert.ok(Math.abs(game.player.x - 5.5 * game.map.tileSize) < 1, 'entry uses the matching destination spawn');
const westGate = game.map.portals.find((portal) => portal.targetRegion === 'forest');
game.player.x = westGate.x;
game.player.y = westGate.y;
game.interact();
assert.equal(game.map.region.id, 'forest');
assert.ok(game.exploration.visitedRegions.has('village'), 'visited region state is retained between transitions');
assert.ok(Math.abs(game.player.x - eastGate.x) < 1, 'return travel restores the saved region position');

const context = {
  save() {}, restore() {}, translate() {}, fillRect() {}, fillText() {}, drawImage() {},
  set fillStyle(value) {}, set font(value) {}, set textBaseline(value) {}, set textAlign(value) {},
  set imageSmoothingEnabled(value) {}
};
game.render(context);
game.dispose();
const restored = new OpenWorldGame({ seed: 12345, storage, assets: runtimeAssets });
assert.equal(restored.exploration.gathered, 1, 'offline save restores exploration progress');
assert.equal(Object.values(restored.exploration.inventory).reduce((sum, value) => sum + value, 0), 1);
assert.equal(restored.map.region.id, 'forest');
assert.equal(restored.resources.find((item) => item.id === harvestedId).remaining, 0, 'harvested resources stay depleted after reload');
restored.dispose();

console.log('PASS open-world movement, collisions, deterministic regions, interactions, transitions, camera, rendering, and offline save');
