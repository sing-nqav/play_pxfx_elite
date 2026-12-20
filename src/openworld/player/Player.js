import { normalizeVector } from '../core/math.js';

export class Player {
  constructor(x, y, options = {}) {
    this.x = x;
    this.y = y;
    this.profile = options.profile ?? null;
    this.speed = options.speed ?? 150;
    this.radiusX = 9;
    this.radiusY = 7;
    this.direction = 'down';
    this.moving = false;
    this.animationTime = 0;
  }

  update(dt, movement, world, projection, running = false) {
    const facing = normalizeVector(movement.x, movement.y);
    this.moving = facing.x !== 0 || facing.y !== 0;
    this.animationTime += dt;
    if (!this.moving) {
      return;
    }

    if (Math.abs(facing.x) > Math.abs(facing.y)) this.direction = facing.x < 0 ? 'left' : 'right';
    else this.direction = facing.y < 0 ? 'up' : 'down';
    const direction = projection.screenVectorToWorld(facing.x, facing.y);
    const speed = this.speed * (running ? 1.55 : 1);
    const dx = direction.x * speed * dt;
    const dy = direction.y * speed * dt;
    const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / 6));
    for (let i = 0; i < steps; i++) {
      const stepX = dx / steps;
      const stepY = dy / steps;
      if (!world.isBlockedAABB(
        this.x + stepX, this.y, this.radiusX, this.radiusY, this.x, this.y
      )) this.x += stepX;
      if (!world.isBlockedAABB(
        this.x, this.y + stepY, this.radiusX, this.radiusY, this.x, this.y
      )) this.y += stepY;
    }
  }

  getAnimation() {
    return this.moving ? 'walk' : 'idle';
  }
}
