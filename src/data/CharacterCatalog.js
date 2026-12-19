export const CHARACTER_CATALOG = Object.freeze([
  Object.freeze({
    id: 'traveler',
    name: 'Kael',
    title: 'Kỵ sĩ nguyên tố',
    classId: 'knight',
    className: 'Kỵ sĩ',
    role: 'Melee balanced',
    spriteId: 'player.traveler',
    description: 'Chiến binh cân bằng, đổi linh hoạt giữa bốn nguyên tố.',
    skillName: 'Kỹ năng nguyên tố',
    skillHint: 'K · tiêu hao 25 thể lực',
    skillMultiplier: 2.1,
    baseStats: Object.freeze({ maxHp: 140, maxStamina: 110, atk: 20, def: 8, speed: 115 }),
    equipment: Object.freeze({ weapon: 'Broadsword', armor: 'Knight Plate' }),
    progression: Object.freeze({ hp: 18, atk: 4, def: 2, stamina: 4 })
  }),
  Object.freeze({
    id: 'wayfarer_female',
    name: 'Mira',
    title: 'Nữ pháp sư lữ hành',
    classId: 'ranged',
    className: 'Pháp sư tầm xa',
    role: 'Long-range damage',
    spriteId: 'player.wayfarer_female',
    description: 'Nữ pháp sư cơ động, tập trung sức mạnh vào đòn kỹ năng.',
    skillName: 'Tinh Vũ',
    skillHint: 'K · tiêu hao 25 thể lực',
    skillMultiplier: 2.35,
    baseStats: Object.freeze({ maxHp: 105, maxStamina: 100, atk: 26, def: 4, speed: 125 }),
    equipment: Object.freeze({ weapon: 'Runic Staff', armor: 'Mageweave' }),
    progression: Object.freeze({ hp: 12, atk: 6, def: 1, stamina: 3 })
  }),
  Object.freeze({
    id: 'titan',
    name: 'Bram',
    title: 'Chiến binh lá chắn',
    classId: 'tank',
    className: 'Đỡ đòn',
    role: 'Defense',
    spriteId: 'player.traveler',
    description: 'Thể lực cao, phòng thủ mạnh và chịu sát thương tốt.',
    skillName: 'Khiên Nguyên Tố',
    skillHint: 'K · tiêu hao 25 thể lực',
    skillMultiplier: 1.75,
    baseStats: Object.freeze({ maxHp: 180, maxStamina: 120, atk: 15, def: 12, speed: 100 }),
    equipment: Object.freeze({ weapon: 'War Hammer', armor: 'Titan Aegis' }),
    progression: Object.freeze({ hp: 24, atk: 3, def: 3, stamina: 5 })
  }),
  Object.freeze({
    id: 'shade',
    name: 'Nyx',
    title: 'Sát thủ bóng tối',
    classId: 'assassin',
    className: 'Sát thủ',
    role: 'High mobility damage',
    spriteId: 'player.traveler',
    description: 'Tốc độ cao, né đòn và bùng nổ sát thương ngắn hạn.',
    skillName: 'Tập Kích Bóng',
    skillHint: 'K · tiêu hao 25 thể lực',
    skillMultiplier: 2.7,
    baseStats: Object.freeze({ maxHp: 115, maxStamina: 130, atk: 24, def: 6, speed: 150 }),
    equipment: Object.freeze({ weapon: 'Twin Daggers', armor: 'Shadow Leather' }),
    progression: Object.freeze({ hp: 14, atk: 5, def: 2, stamina: 6 })
  })
]);

export function getCharacter(characterId) {
  return CHARACTER_CATALOG.find((character) => character.id === characterId)
    ?? CHARACTER_CATALOG[0];
}

export function getCharacterByClass(classId) {
  return CHARACTER_CATALOG.find((character) => character.classId === classId)
    ?? CHARACTER_CATALOG[0];
}
