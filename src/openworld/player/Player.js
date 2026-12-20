import { normalizeVector } from '../core/math.js';

export class Player {
  constructor(x, y, options = {}) {
    this.x = x;
    this.y = y;
    this.speed = options.speed ?? 150;
    this.radiusX = 9;
    this.radiusY = 7;
    this.direction = 'down';
    this.moving = false;
    this.animationTime = 0;
  }

  update(dt, movement, world) {
    const direction = normalizeVector(movement.x, movement.y);
    this.moving = direction.x !== 0 || direction.y !== 0;
    this.animationTime += dt;
    if (!this.moving) {
      return;
    }

    if (Math.abs(direction.x) > Math.abs(direction.y)) this.direction = direction.x < 0 ? 'left' : 'right';
    else this.direction = direction.y < 0 ? 'up' : 'down';
    const dx = direction.x * this.speed * dt;
    const dy = direction.y * this.speed * dt;
    const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / 6));
    for (let i = 0; i < steps; i++) {
      const stepX = dx / steps;
      const stepY = dy / steps;
      if (!world.isBlockedAABB(this.x + stepX, this.y, this.radiusX, this.radiusY)) this.x += stepX;
      if (!world.isBlockedAABB(this.x, this.y + stepY, this.radiusX, this.radiusY)) this.y += stepY;
    }
  }

  getAnimation() {
    return this.moving ? 'walk' : 'idle';
  }
}
