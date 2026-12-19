import { getCharacter } from '../data/CharacterCatalog.js';

const DEFAULT_PROFILE = Object.freeze({
  basicAttackRange: 34,
  dodgeCost: 18,
  dodgeDuration: 0.28,
  dodgeCooldown: 1.2,
  damageTakenMultiplier: 1
});

const CLASS_PROFILES = Object.freeze({
  knight: Object.freeze({ basicAttackRange: 36 }),
  ranged: Object.freeze({ basicAttackRange: 54, dodgeDuration: 0.26 }),
  tank: Object.freeze({ basicAttackRange: 32, dodgeCost: 20, dodgeCooldown: 1.45, damageTakenMultiplier: 0.78 }),
  assassin: Object.freeze({ basicAttackRange: 42, dodgeCost: 14, dodgeDuration: 0.32, dodgeCooldown: 0.95 })
});

export function getCombatProfile(playerOrState) {
  const state = playerOrState?.saveState ?? playerOrState ?? {};
  const classId = state.classId || getCharacter(state.characterId).classId;
  return {
    classId,
    ...DEFAULT_PROFILE,
    ...CLASS_PROFILES[classId]
  };
}
