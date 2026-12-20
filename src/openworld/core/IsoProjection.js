export class IsoProjection {
  constructor(worldWidth, worldHeight, tileSize = 32) {
    this.worldWidth = worldWidth;
    this.worldHeight = worldHeight;
    this.tileSize = tileSize;
    this.scaleX = 0.75;
    this.scaleY = 0.375;
    this.elevationStep = 12;
    this.offsetX = worldHeight * this.scaleX;
    this.bounds = {
      width: (worldWidth + worldHeight) * this.scaleX,
      height: (worldWidth + worldHeight) * this.scaleY + this.elevationStep * 2
    };
  }

  worldToScreen(x, y, elevation = 0) {
    return {
      x: (x - y) * this.scaleX + this.offsetX,
      y: (x + y) * this.scaleY - elevation * this.elevationStep
    };
  }

  screenToWorld(x, y, elevation = 0) {
    const horizontal = (x - this.offsetX) / this.scaleX;
    const vertical = (y + elevation * this.elevationStep) / this.scaleY;
    return {
      x: (horizontal + vertical) / 2,
      y: (vertical - horizontal) / 2
    };
  }

  screenVectorToWorld(x, y) {
    const horizontal = x / this.scaleX;
    const vertical = y / this.scaleY;
    return {
      x: (horizontal + vertical) / 2,
      y: (vertical - horizontal) / 2
    };
  }

  visibleTileRange(camera, margin = 1) {
    const corners = [
      this.screenToWorld(camera.x, camera.y),
      this.screenToWorld(camera.x + camera.viewportWidth / camera.zoom, camera.y),
      this.screenToWorld(camera.x, camera.y + camera.viewportHeight / camera.zoom),
      this.screenToWorld(
        camera.x + camera.viewportWidth / camera.zoom,
        camera.y + camera.viewportHeight / camera.zoom
      )
    ];
    const xs = corners.map((point) => point.x / this.tileSize);
    const ys = corners.map((point) => point.y / this.tileSize);
    return {
      left: Math.max(0, Math.floor(Math.min(...xs)) - margin),
      right: Math.min(this.worldWidth / this.tileSize - 1, Math.ceil(Math.max(...xs)) + margin),
      top: Math.max(0, Math.floor(Math.min(...ys)) - margin),
      bottom: Math.min(this.worldHeight / this.tileSize - 1, Math.ceil(Math.max(...ys)) + margin)
    };
  }
}
