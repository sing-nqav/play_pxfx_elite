export const CHARACTER_CREATION_OPTIONS = Object.freeze({
  elements: Object.freeze([
    { id: 'FIRE', name: 'Hỏa', color: '#ef7136', description: 'Sức ép gần · bùng nổ' },
    { id: 'WATER', name: 'Thủy', color: '#55aee5', description: 'Linh hoạt · hồi phục' },
    { id: 'EARTH', name: 'Thổ', color: '#a7a05e', description: 'Phòng thủ · chắc chắn' },
    { id: 'WIND', name: 'Phong', color: '#88c4a0', description: 'Tốc độ · cơ động' }
  ]),
  genders: Object.freeze([
    { id: 'male', name: 'Nam' },
    { id: 'female', name: 'Nữ' }
  ]),
  appearances: Object.freeze([
    { id: 'trail', name: 'Mộc mạc' },
    { id: 'village', name: 'Làng quê' },
    { id: 'ranger', name: 'Thợ săn' }
  ]),
  outfits: Object.freeze([
    { id: 'traveler', name: 'Trang phục lữ hành' },
    { id: 'guard', name: 'Áo hộ vệ' },
    { id: 'sage', name: 'Áo đạo sư' }
  ]),
  classes: Object.freeze([
    { id: 'tank', name: 'Đỡ đòn', role: 'DEFENSE' },
    { id: 'ranged', name: 'Tầm xa', role: 'LONG RANGE' },
    { id: 'assassin', name: 'Sát thủ', role: 'MOBILITY' },
    { id: 'knight', name: 'Kỵ sĩ', role: 'BALANCED' }
  ])
});

export const CHARACTER_ASSETS = Object.freeze({
  FIRE: Object.freeze({ male: 'player.fire_male', female: 'player.fire_female' }),
  WATER: Object.freeze({ male: 'player.water_male', female: 'player.water_female' }),
  EARTH: Object.freeze({ male: 'player.earth_male', female: 'player.earth_female' }),
  WIND: Object.freeze({ male: 'player.wind_male', female: 'player.wind_female' })
});

export function getCharacterAssetId(element, gender) {
  return CHARACTER_ASSETS[element]?.[gender] ?? CHARACTER_ASSETS.FIRE.male;
}
