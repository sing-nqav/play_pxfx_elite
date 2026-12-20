import { getCharacter, getCharacterByClass } from '../../data/CharacterCatalog.js';
import { GameConfig } from '../../config/GameConfig.js';

export const OPEN_WORLD_SAVE_KEY = 'openworld.player.v2';
export const LEGACY_SAVE_KEYS = ['openworld.exploration.v1', GameConfig.STORAGE_KEYS.SAVE];
export const OPEN_WORLD_SAVE_VERSION = 2;

const ELEMENT_ALIASES = Object.freeze({
  FIRE: 'FIRE',
  WATER: 'WATER',
  EARTH: 'EARTH',
  WIND: 'WIND',
  WOOD: 'EARTH',
  LIGHTNING: 'WIND'
});
const VALID_REGIONS = new Set([
  'forest', 'village', 'grassland', 'lake-river', 'mountains', 'caves', 'dungeon'
]);
const DEFAULT_PLAYER = Object.freeze({
  name: 'Traveler',
  characterId: 'traveler',
  classId: 'knight',
  gender: 'male',
  appearanceId: 'wayfarer_male',
  outfitId: 'traveler',
  primaryElement: 'FIRE',
  equipment: { weapon: 'Broadsword', armor: 'Knight Plate' },
  assetId: 'player.fire_male',
  creationComplete: false
});

export function createDefaultWorldSave() {
  return {
    version: OPEN_WORLD_SAVE_VERSION,
    region: 'village',
    position: null,
    positions: {},
    inventory: {},
    gathered: 0,
    harvested: [],
    visitedRegions: ['village'],
    seen: {},
    player: { ...DEFAULT_PLAYER, equipment: { ...DEFAULT_PLAYER.equipment } },
    progression: {
      level: 1, xp: 0, nextXp: 100, gold: 100,
      hp: 140, maxHp: 140, stamina: 110, maxStamina: 110,
      atk: 20, def: 8, weaponTier: 1, armorTier: 0
    },
    quests: { activeId: null, progress: 0, completed: [] },
    fishCaught: {},
    resources: {},
    crops: {},
    dungeon: { floor: 0, state: {} },
    legacyProgress: null
  };
}

export function migrateWorldSave(record) {
  if (!record || typeof record !== 'object' || Array.isArray(record)) {
    throw new Error('Save data must be a JSON object.');
  }
  if (record.version !== OPEN_WORLD_SAVE_VERSION &&
      record.version !== 1 && record.saveVersion !== 1) {
    throw new Error(`Unsupported save format version: ${String(record.version ?? record.saveVersion)}.`);
  }

  const defaults = createDefaultWorldSave();
  const isLegacyRpg = record.saveVersion === 1;
  const profile = record.player && typeof record.player === 'object' ? record.player : {};
  const legacyCharacter = profile.characterId || record.characterId
    ? getCharacter(profile.characterId ?? record.characterId)
    : getCharacterByClass(record.classId);
  const oldElement = record.primaryElement ?? record.element ?? DEFAULT_PLAYER.primaryElement;
  const primaryElement = ELEMENT_ALIASES[oldElement] ?? DEFAULT_PLAYER.primaryElement;
  const isFemale = profile.gender === 'female' || record.gender === 'female'
    || ['wayfarer_female', 'shade'].includes(legacyCharacter.id);
  const classStats = legacyCharacter.baseStats;
  const defaultProgression = {
    ...defaults.progression,
    hp: classStats.maxHp,
    maxHp: classStats.maxHp,
    stamina: classStats.maxStamina,
    maxStamina: classStats.maxStamina,
    atk: classStats.atk,
    def: classStats.def
  };
  const progression = isLegacyRpg
    ? Object.fromEntries([
      'level', 'xp', 'nextXp', 'gold', 'hp', 'maxHp', 'stamina',
      'maxStamina', 'atk', 'def', 'weaponTier', 'armorTier'
    ].filter((key) => record[key] !== undefined).map((key) => [key, record[key]]))
    : {};

  const region = VALID_REGIONS.has(record.region) ? record.region : defaults.region;
  const migrated = {
    ...defaults,
    ...record,
    version: OPEN_WORLD_SAVE_VERSION,
    region,
    position: validPoint(record.position) ? { ...record.position } : null,
    positions: objectRecord(record.positions),
    inventory: objectRecord(record.inventory),
    gathered: finiteNonNegative(record.gathered) ? record.gathered : 0,
    harvested: stringList(record.harvested),
    visitedRegions: stringList(record.visitedRegions, [region]),
    seen: objectRecord(record.seen),
    player: {
      ...defaults.player,
      ...profile,
      name: nonEmptyString(profile.name ?? record.name, DEFAULT_PLAYER.name),
      characterId: legacyCharacter.id,
      classId: legacyCharacter.classId,
      gender: isFemale ? 'female' : 'male',
      appearanceId: nonEmptyString(
        profile.appearanceId ?? record.appearanceId,
        isFemale ? 'wayfarer_female' : DEFAULT_PLAYER.appearanceId
      ),
      outfitId: nonEmptyString(profile.outfitId ?? record.outfitId, legacyCharacter.id),
      primaryElement,
      assetId: nonEmptyString(profile.assetId ?? record.assetId, legacyCharacter.id === 'traveler'
        ? 'player.fire_male'
        : profile.primaryElement === 'WATER' ? 'player.water_male' : 'player.fire_male'),
      creationComplete: profile.creationComplete === true || record.creationComplete === true,
      equipment: {
        ...legacyCharacter.equipment,
        ...objectRecord(profile.equipment ?? record.equipment)
      }
    },
    progression: {
      ...defaultProgression,
      ...objectRecord(record.progression),
      ...progression
    },
    quests: normalizeQuests(record.quests, defaults.quests),
    fishCaught: objectRecord(record.fishCaught),
    resources: objectRecord(record.resources),
    crops: objectRecord(record.crops),
    dungeon: {
      ...defaults.dungeon,
      ...objectRecord(record.dungeon),
      state: objectRecord(record.dungeon?.state)
    },
    legacyProgress: isLegacyRpg
      ? { ...record, primaryElement: oldElement }
      : record.legacyProgress ?? null
  };
  return migrated;
}

function validPoint(point) {
  return point && Number.isFinite(point.x) && Number.isFinite(point.y);
}

function finiteNonNegative(value) {
  return Number.isFinite(value) && value >= 0;
}

function objectRecord(value) {
  return value && typeof value === 'object' && !Array.isArray(value) ? value : {};
}

function stringList(value, fallback = []) {
  return Array.isArray(value) ? value.filter((item) => typeof item === 'string') : fallback;
}

function nonEmptyString(value, fallback) {
  return typeof value === 'string' && value.trim() ? value.trim() : fallback;
}

function normalizeQuests(value, fallback) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return fallback;
  return {
    activeId: typeof value.activeId === 'string' ? value.activeId : null,
    progress: finiteNonNegative(value.progress) ? value.progress : 0,
    completed: stringList(value.completed)
  };
}
