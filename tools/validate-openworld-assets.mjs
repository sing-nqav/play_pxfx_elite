import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const manifestPath = resolve('assets/openworld_manifest.json');
const manifest = JSON.parse(await readFile(manifestPath, 'utf8'));
assert.equal(manifest.projection, 'isometric-oblique');
assert.ok(Array.isArray(manifest.assets) && manifest.assets.length > 0);

const ids = new Set();
const metadataById = new Map();
for (const entry of manifest.assets) {
  assert.ok(entry.id && !ids.has(entry.id), `Asset ID must be unique: ${entry.id}`);
  ids.add(entry.id);
  assert.ok(entry.src.startsWith('./assets/'), `${entry.id} must use a local asset path.`);
  assert.ok(entry.metadata.startsWith('./assets/'), `${entry.id} must use local metadata.`);
  const [png, metadataText] = await Promise.all([
    readFile(resolve(entry.src)),
    readFile(resolve(entry.metadata), 'utf8')
  ]);
  assert.deepEqual(png.subarray(0, 8), Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), `${entry.id} must be a PNG.`);
  assert.ok(png.length >= 24, `${entry.id} PNG has an IHDR.`);
  const width = png.readUInt32BE(16);
  const height = png.readUInt32BE(20);
  const metadata = JSON.parse(metadataText);
  metadataById.set(entry.id, metadata);
  assert.ok(metadata.frameWidth > 0 && metadata.frameHeight > 0, `${entry.id} needs frame dimensions.`);
  assert.ok(width >= metadata.frameWidth && height >= metadata.frameHeight, `${entry.id} frame fits image bounds.`);
  if (metadata.columns !== undefined || metadata.rows !== undefined) {
    assert.ok(Number.isInteger(metadata.columns) && metadata.columns > 0, `${entry.id} needs a positive column count.`);
    assert.ok(Number.isInteger(metadata.rows) && metadata.rows > 0, `${entry.id} needs a positive row count.`);
    assert.ok(width >= metadata.columns * metadata.frameWidth, `${entry.id} columns exceed image width.`);
    assert.ok(height >= metadata.rows * metadata.frameHeight, `${entry.id} rows exceed image height.`);
    const frameCount = metadata.frameCount ?? metadata.columns * metadata.rows;
    assert.ok(metadata.columns * metadata.rows >= frameCount, `${entry.id} frame count exceeds its grid.`);
    for (const [animationName, animation] of Object.entries(metadata.animations ?? {})) {
      for (const frame of animation.frames ?? []) {
        assert.ok(Number.isInteger(frame) && frame >= 0 && frame < frameCount,
          `${entry.id}.${animationName} references invalid frame ${frame}.`);
      }
    }
  }
  if (metadata.frameCount !== undefined) {
    assert.ok(
      width * height >= metadata.frameCount * metadata.frameWidth * metadata.frameHeight,
      `${entry.id} declares frames beyond image dimensions.`
    );
    for (const [animationName, animation] of Object.entries(metadata.animations ?? {})) {
      for (const frame of animation.frames ?? []) {
        assert.ok(Number.isInteger(frame) && frame >= 0 && frame < metadata.frameCount,
          `${entry.id}.${animationName} references invalid frame ${frame}.`);
      }
    }
  }
}

for (const direction of ['down', 'left', 'right', 'up']) {
  assert.ok(Number.isInteger(manifest.animationMap.player.directionRows[direction]),
    `Player animation mapping is missing ${direction}.`);
  const animations = metadataById.get('player.obliqueWayfarer')?.animations ?? {};
  assert.ok(animations[`idle_${direction}`]?.frames?.length, `Player idle animation is missing ${direction}.`);
  assert.ok(animations[`walk_${direction}`]?.frames?.length, `Player walk animation is missing ${direction}.`);
}

const rosterIds = [
  'player.fire_male', 'player.fire_female',
  'player.water_male', 'player.water_female',
  'player.earth_male', 'player.earth_female',
  'player.wind_male', 'player.wind_female'
];
for (const id of rosterIds) {
  const metadata = metadataById.get(id);
  assert.ok(metadata?.frameWidth === 48 && metadata?.frameHeight === 64,
    `${id} must use 48x64 player frames.`);
  assert.ok(metadata.anchor?.x === 0.5 && metadata.anchor?.y === 0.92,
    `${id} must use the bottom-center foot pivot.`);
  for (const direction of [
    'down', 'down_right', 'right', 'up_right',
    'up', 'up_left', 'left', 'down_left'
  ]) {
    for (const animation of [
      'idle', 'walk', 'run', 'attack', 'skill',
      'dodge', 'hurt', 'death', 'interact'
    ]) {
      assert.ok(metadata.animations?.[`${animation}_${direction}`]?.frames?.length,
        `${id} is missing ${animation}_${direction}.`);
    }
  }
}

for (const species of manifest.animationMap.animals.species) {
  for (const direction of ['down', 'left', 'right', 'up']) {
    const animations = metadataById.get('animal.obliqueWildlife')?.animations ?? {};
    assert.ok(animations[`idle_${species}_${direction}`]?.frames?.length,
      `${species} idle animation is missing ${direction}.`);
    assert.ok(animations[`walk_${species}_${direction}`]?.frames?.length,
      `${species} walk animation is missing ${direction}.`);
  }
}

const terrainAnimations = metadataById.get('terrain.isometric')?.animations ?? {};
for (const surface of manifest.animationMap.terrain.surfaces) {
  assert.ok(terrainAnimations[surface]?.frames?.length, `Isometric surface is missing ${surface}.`);
}

for (const npcId of ['npc.elder_sol', 'npc.smith_vulcan', 'npc.fisher_kai']) {
  const animations = metadataById.get(npcId)?.animations ?? {};
  for (const direction of ['down', 'left', 'right', 'up']) {
    assert.ok(animations[`idle_${direction}`]?.frames?.length, `${npcId} idle animation is missing ${direction}.`);
  }

  const domestic = metadataById.get('animal.obliqueDomestic');
  assert.ok(domestic?.frameWidth === 48 && domestic?.frameHeight === 48,
    'Domestic animal sprites must use 48x48 frames.');
  for (const species of ['goat', 'sheep']) {
    for (const direction of ['down', 'left', 'right', 'up']) {
      for (const animation of ['idle', 'walk']) {
        assert.ok(domestic.animations?.[`${animation}_${species}_${direction}`]?.frames?.length,
          `Domestic animal is missing ${animation}_${species}_${direction}.`);
      }
    }
  }
}

console.log(`[validate-openworld-assets] Validated ${manifest.assets.length} open-world assets and animation references.`);
