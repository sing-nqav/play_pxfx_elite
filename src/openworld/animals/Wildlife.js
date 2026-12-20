import { normalizeVector } from '../core/math.js';
import { WorldEntity } from '../entities/WorldEntity.js';

export class Wildlife extends WorldEntity {
  constructor(data) {
    super(data);
    Object.assign(this, data);
    this.animationTime = 0;
  }

  update(dt, player, world) {
    const dx = this.x - player.x;
    const dy = this.y - player.y;
    const distance = Math.hypot(dx, dy);
    if (distance < 92) this.fleeUntil = 1.8;
    else this.fleeUntil = Math.max(0, this.fleeUntil - dt);

    this.timer -= dt;
    let vector = { x: 0, y: 0 };
    if (this.fleeUntil > 0 && distance > 0) vector = normalizeVector(dx, dy);
    else if (this.timer <= 0) {
      this.timer = 1 + ((this.id.length * 13 + Math.floor(this.x)) % 24) / 10;
      const angle = ((this.x * 17 + this.y * 11) % 628) / 100;
      vector = { x: Math.cos(angle), y: Math.sin(angle) };
    }

    const speed = this.fleeUntil > 0 ? 70 : 14;
    const nx = this.x + vector.x * speed * dt;
    const ny = this.y + vector.y * speed * dt;
    if (world.isBlockedAABB(nx, ny, this.radius * 0.6, this.radius * 0.6)) {
      this.timer = 0;
      return;
    }
    if (Math.hypot(nx - this.homeX, ny - this.homeY) < 120 || this.fleeUntil > 0) {
      this.x = nx;
      this.y = ny;
    }
    this.vx = vector.x * speed;
    this.vy = vector.y * speed;
    this.animationTime += dt * (this.fleeUntil > 0 ? 1.8 : 0.6);
  }

  startle() {
    this.fleeUntil = 1.8;
  }
}
