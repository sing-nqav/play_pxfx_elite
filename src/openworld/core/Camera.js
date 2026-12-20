import { clamp } from './math.js';

export class Camera {
  constructor(viewportWidth = 640, viewportHeight = 360) {
    this.x = 0;
    this.y = 0;
    this.viewportWidth = viewportWidth;
    this.viewportHeight = viewportHeight;
    this.zoom = 1;
    this.offsetX = 0;
    this.offsetY = 0;
  }

  resize(width, height) {
    this.viewportWidth = Math.max(1, width || 1);
    this.viewportHeight = Math.max(1, height || 1);
  }

  follow(target, world, dt = 1) {
    const targetX = target.x + this.offsetX - this.viewportWidth / (2 * this.zoom);
    const targetY = target.y + this.offsetY - this.viewportHeight / (2 * this.zoom);
    const smoothing = 1 - Math.exp(-Math.max(0, dt) * 10);
    this.x += (targetX - this.x) * smoothing;
    this.y += (targetY - this.y) * smoothing;
    this.clamp(world);
  }

  pan(dx, dy, world) {
    this.x += dx / this.zoom;
    this.y += dy / this.zoom;
    this.offsetX += dx / this.zoom;
    this.offsetY += dy / this.zoom;
    this.clamp(world);
  }

  resetPan() {
    this.offsetX = 0;
    this.offsetY = 0;
  }

  setZoom(value, world, anchorX = this.viewportWidth / 2, anchorY = this.viewportHeight / 2) {
    const next = clamp(value, 0.65, 1.8);
    const anchorWorldX = this.x + anchorX / this.zoom;
    const anchorWorldY = this.y + anchorY / this.zoom;
    this.zoom = next;
    this.x = anchorWorldX - anchorX / next;
    this.y = anchorWorldY - anchorY / next;
    this.clamp(world);
  }

  clamp(world) {
    this.x = clamp(this.x, 0, Math.max(0, world.width - this.viewportWidth / this.zoom));
    this.y = clamp(this.y, 0, Math.max(0, world.height - this.viewportHeight / this.zoom));
  }
}
