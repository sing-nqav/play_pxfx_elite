import assert from 'node:assert/strict';
import { GameConfig } from '../src/config/GameConfig.js';
import { OfflineSave } from '../src/openworld/systems/OfflineSave.js';
import {
  migrateWorldSave,
  OPEN_WORLD_SAVE_KEY,
  OPEN_WORLD_SAVE_VERSION
} from '../src/openworld/systems/SaveMigration.js';

const activeV1 = migrateWorldSave({
  version: 1,
  region: 'grassland',
  position: { x: 820, y: 440 },
  positions: { village: { x: 1100, y: 960 } },
  inventory: { wood: 3 },
  gathered: 3,
  harvested: ['grassland-resource-2'],
  visitedRegions: ['village', 'grassland'],
  seen: { grassland: ['3,4'] }
});
assert.equal(activeV1.version, OPEN_WORLD_SAVE_VERSION);
assert.equal(activeV1.region, 'grassland');
assert.deepEqual(activeV1.position, { x: 820, y: 440 });
assert.deepEqual(activeV1.inventory, { wood: 3 });
assert.equal(activeV1.player.characterId, 'traveler');

const oldRpg = migrateWorldSave({
  saveVersion: 1,
  name: 'Nyx',
  characterId: 'shade',
  classId: 'assassin',
  primaryElement: 'LIGHTNING',
  element: 'LIGHTNING',
  level: 8,
  xp: 30,
  gold: 420,
  hp: 91,
  maxHp: 130,
  atk: 54,
  def: 20,
  equipment: { weapon: 'Twin Daggers', armor: 'Shadow Leather' },
  inventory: { wood: 7, ore: 5, potion_hp: 2 },
  quests: { activeId: 'q_fish_1', progress: 1, completed: ['q_gather_1'] },
  fishCaught: { fish_carp: 4 }
});
assert.equal(oldRpg.player.name, 'Nyx');
assert.equal(oldRpg.player.characterId, 'shade');
assert.equal(oldRpg.player.classId, 'assassin');
assert.equal(oldRpg.player.gender, 'female');
assert.equal(oldRpg.player.primaryElement, 'WIND', 'legacy lightning maps to the new wind identity');
assert.deepEqual(oldRpg.player.equipment, { weapon: 'Twin Daggers', armor: 'Shadow Leather' });
assert.equal(oldRpg.progression.level, 8);
assert.equal(oldRpg.progression.gold, 420);
assert.deepEqual(oldRpg.inventory, { wood: 7, ore: 5, potion_hp: 2 });
assert.deepEqual(oldRpg.quests.completed, ['q_gather_1']);
assert.deepEqual(oldRpg.fishCaught, { fish_carp: 4 });
assert.equal(oldRpg.legacyProgress.primaryElement, 'LIGHTNING');
assert.throws(() => migrateWorldSave({ version: 3 }), /Unsupported save format version/);

const stored = new Map([[
  GameConfig.STORAGE_KEYS.SAVE,
  JSON.stringify({ saveVersion: 1, characterId: 'titan', classId: 'tank', element: 'WOOD', inventory: { ore: 9 } })
]]);
const storage = {
  getItem(key) { return stored.get(key) ?? null; },
  setItem(key, value) { stored.set(key, value); }
};
const save = new OfflineSave(storage);
const migrated = save.load();
assert.equal(migrated.player.characterId, 'titan');
assert.equal(migrated.player.gender, 'male');
assert.equal(migrated.player.primaryElement, 'EARTH');
assert.deepEqual(migrated.inventory, { ore: 9 });
assert.equal(migrated.progression.maxHp, 180, 'class-specific base stats survive legacy saves without explicit stat fields');
assert.ok(stored.has(GameConfig.STORAGE_KEYS.SAVE), 'migration leaves the source save intact');
assert.equal(JSON.parse(stored.get(OPEN_WORLD_SAVE_KEY)).version, OPEN_WORLD_SAVE_VERSION);

const reloaded = new OfflineSave(storage).load();
assert.equal(reloaded.player.characterId, 'titan');
assert.equal(reloaded.inventory.ore, 9);
assert.equal(save.flush(reloaded), false, 'a clean save does not claim that a write occurred');
save.markDirty();
assert.equal(save.flush({ ...reloaded, region: 'village' }), true);
assert.equal(JSON.parse(stored.get(OPEN_WORLD_SAVE_KEY)).region, 'village');

const blocked = new OfflineSave({
  getItem() { return null; },
  setItem() { throw new Error('quota exceeded'); }
});
blocked.load();
blocked.markDirty();
const warn = console.warn;
console.warn = () => {};
try {
  assert.equal(blocked.flush({ version: OPEN_WORLD_SAVE_VERSION }), false);
  assert.match(blocked.warning.message, /quota exceeded/);
} finally {
  console.warn = warn;
}

console.log('PASS active and legacy save migrations preserve player and world progress offline');
