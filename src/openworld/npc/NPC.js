import { WorldEntity } from '../entities/WorldEntity.js';

const DIALOGUE = {
  forest: ['The old trails remember every traveller.', 'Follow the pale path; it will lead you onward.'],
  village: ['Welcome to Hearthvale. Rest your feet a while.', 'The river bridge is sturdy, even after the spring floods.', 'Bring gathered herbs to the village when you can.'],
  grassland: ['The grass sings when the wind comes from the west.', 'Keep an eye out for berries along the trail.'],
  'lake-river': ['The lake is deep, but the old bridge is safe.', 'The waterfowl return here every season.'],
  mountains: ['Stone paths are safest; loose slopes can be treacherous.', 'There are caves beyond the high ridge.'],
  caves: ['Listen for the drip of water. It marks the way back.', 'The dungeon lies deeper in the mountain.'],
  dungeon: ['This place was built to keep something in.', 'The surface trail is still open behind you.']
};

export class NPC extends WorldEntity {
  constructor(data) {
    super(data);
    Object.assign(this, data);
  }
  speak(regionId) {
    const lines = DIALOGUE[regionId] ?? DIALOGUE.forest;
    const line = lines[this.dialogueIndex % lines.length];
    this.dialogueIndex++;
    return `${this.name}: ${line}`;
  }
}
