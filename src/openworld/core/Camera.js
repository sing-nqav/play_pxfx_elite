import { clamp } from './math.js';

export class Camera {
  constructor(viewportWidth = 640, viewportHeight = 360) {
    this.x = 0;
    this.y = 0;
    this.viewportWidth = viewportWidth;
    this.viewportHeight = viewportHeight;
  }

  resize(width, height) {
    this.viewportWidth = Math.max(1, width || 1);
    this.viewportHeight = Math.max(1, height || 1);
  }

  follow(target, worldWidth, worldHeight, dt = 1) {
    const targetX = target.x - this.viewportWidth / 2;
    const targetY = target.y - this.viewportHeight / 2;
    const smoothing = 1 - Math.exp(-Math.max(0, dt) * 10);
    this.x += (targetX - this.x) * smoothing;
    this.y += (targetY - this.y) * smoothing;
    this.x = clamp(this.x, 0, Math.max(0, worldWidth - this.viewportWidth));
    this.y = clamp(this.y, 0, Math.max(0, worldHeight - this.viewportHeight));
  }
}
