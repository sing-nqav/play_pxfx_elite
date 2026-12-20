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
    this.homeX = data.x;
    this.homeY = data.y;
    this.vx = 0;
    this.vy = 0;
    this.timer = data.timer ?? 1.2;
    this.direction = 'down';
    this.animationTime = 0;
    this.moving = false;
  }
  speak(regionId) {
    const lines = DIALOGUE[regionId] ?? DIALOGUE.forest;
    const line = lines[this.dialogueIndex % lines.length];
    this.dialogueIndex++;
    return `${this.name}: ${line}`;
  }

  update(dt, player, world) {
    this.timer -= dt;
    if (this.timer <= 0) {
      this.timer = 2.5 + ((this.id.length * 17 + Math.floor(this.x)) % 40) / 10;
      const angle = ((this.x * 13 + this.y * 19 + this.id.length * 31) % 628) / 100;
      this.vx = Math.cos(angle) * 8;
      this.vy = Math.sin(angle) * 8;
    }
    const playerDistance = Math.hypot(this.x - player.x, this.y - player.y);
    if (playerDistance < 64) {
      this.vx = 0;
      this.vy = 0;
    }
    const nx = this.x + this.vx * dt;
    const ny = this.y + this.vy * dt;
    if (!world.isBlockedAABB(nx, ny, 8, 7) &&
        Math.hypot(nx - this.homeX, ny - this.homeY) < 72) {
      this.x = nx;
      this.y = ny;
      this.moving = Math.hypot(this.vx, this.vy) > 1;
    } else {
      this.vx = 0;
      this.vy = 0;
      this.moving = false;
    }
    if (this.moving) {
      if (Math.abs(this.vx) > Math.abs(this.vy)) this.direction = this.vx < 0 ? 'left' : 'right';
      else this.direction = this.vy < 0 ? 'up' : 'down';
      this.animationTime += dt * 5;
    } else {
      this.animationTime += dt;
    }
  }
}
