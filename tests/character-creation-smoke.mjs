import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import {
  CHARACTER_CREATION_OPTIONS,
  CHARACTER_ASSETS,
  getCharacterAssetId
} from '../src/openworld/data/CharacterCreationCatalog.js';
import { createDefaultWorldSave, migrateWorldSave } from '../src/openworld/systems/SaveMigration.js';

assert.equal(CHARACTER_CREATION_OPTIONS.elements.length, 4);
assert.equal(CHARACTER_CREATION_OPTIONS.genders.length, 2);
assert.equal(CHARACTER_CREATION_OPTIONS.classes.length, 4);
assert.equal(Object.values(CHARACTER_ASSETS).flatMap((byGender) => Object.values(byGender)).length, 8);

for (const element of ['FIRE', 'WATER', 'EARTH', 'WIND']) {
  for (const gender of ['male', 'female']) {
    const assetId = getCharacterAssetId(element, gender);
    assert.equal(assetId, CHARACTER_ASSETS[element][gender]);
  }
}

const defaults = createDefaultWorldSave();
assert.equal(defaults.player.creationComplete, false);
assert.equal(defaults.player.assetId, 'player.fire_male');

const profile = {
  name: 'Lyra',
  characterId: 'wayfarer_female',
  classId: 'ranged',
  gender: 'female',
  appearanceId: 'ranger',
  outfitId: 'sage',
  primaryElement: 'WATER',
  assetId: 'player.water_female',
  equipment: { weapon: 'Runic Staff', armor: 'Mageweave' },
  creationComplete: true
};
const saved = migrateWorldSave({
  version: 2,
  region: 'village',
  player: profile,
  inventory: { herb: 4 }
});
assert.equal(saved.player.name, 'Lyra');
assert.equal(saved.player.assetId, 'player.water_female');
assert.equal(saved.player.creationComplete, true);
assert.deepEqual(saved.inventory, { herb: 4 });

const manifest = JSON.parse(await readFile(new URL('../assets/openworld_manifest.json', import.meta.url), 'utf8'));
for (const [element, genders] of Object.entries(CHARACTER_ASSETS)) {
  for (const [gender, assetId] of Object.entries(genders)) {
    const entry = manifest.assets.find((asset) => asset.id === assetId);
    assert.ok(entry, `Missing manifest roster asset ${assetId}`);
    const metadata = JSON.parse(await readFile(new URL(`../${entry.metadata.replace('./', '')}`, import.meta.url), 'utf8'));
    assert.equal(metadata.frameWidth, 48);
    assert.equal(metadata.frameHeight, 64);
    assert.deepEqual(metadata.anchor, { x: 0.5, y: 0.92 });
    for (const direction of [
      'down', 'down_right', 'right', 'up_right',
      'up', 'up_left', 'left', 'down_left'
    ]) {
      for (const action of [
        'idle', 'walk', 'run', 'attack', 'skill',
        'dodge', 'hurt', 'death', 'interact'
      ]) {
        assert.ok(metadata.animations[`${action}_${direction}`]?.frames?.length,
          `${assetId} missing ${action}_${direction}`);
      }
    }
  }
}

console.log('PASS P03 character creation profile and eight 48x64 player atlases');
