import { GameConfig } from '../config/GameConfig.js';

export class IsoDepthEngine {
  static getPerspectiveScale(y) {
    const { LANE_TOP, LANE_BOTTOM, PERSPECTIVE_SCALE_MIN, PERSPECTIVE_SCALE_MAX } = GameConfig.DEPTH;
    const t = Math.max(0, Math.min(1, (y - LANE_TOP) / Math.max(1, LANE_BOTTOM - LANE_TOP)));
    return PERSPECTIVE_SCALE_MIN + (PERSPECTIVE_SCALE_MAX - PERSPECTIVE_SCALE_MIN) * t;
  }

  static worldToScreen(x, y, z = 0, camera = { x: 0, y: 0 }) {
    const cameraX = camera?.x || 0;
    const cameraY = camera?.y || 0;
    return {
      sx: Math.round(x - cameraX),
      sy: Math.round(y - z - cameraY),
      groundY: Math.round(y - cameraY),
      scale: this.getPerspectiveScale(y)
    };
  }

  static getDiamondGrid(cameraX = 0, viewportWidth = GameConfig.LOGICAL_WIDTH, top = 128, bottom = 270) {
    const tileWidth = 32;
    const tileHeight = 16;
    const halfWidth = tileWidth / 2;
    const rowStep = tileHeight / 2;
    const firstRow = Math.ceil((top + tileHeight / 2) / rowStep);
    const lastRow = Math.ceil((bottom - tileHeight / 2) / rowStep);
    const tiles = [];

    for (let row = firstRow; row <= lastRow; row++) {
      const worldY = row * rowStep;
      const rowOffset = row % 2 === 0 ? 0 : halfWidth;
      const firstColumn = Math.floor((cameraX - tileWidth - rowOffset) / tileWidth);
      const lastColumn = Math.ceil((cameraX + viewportWidth + tileWidth - rowOffset) / tileWidth);
      const scale = this.getPerspectiveScale(worldY);
      for (let column = firstColumn; column <= lastColumn; column++) {
        const worldX = column * tileWidth + rowOffset;
        tiles.push({
          x: worldX - cameraX,
          y: worldY,
          w: tileWidth * scale,
          h: tileHeight * scale,
          row,
          column,
          scale
        });
      }
    }
    return tiles;
  }

  static overlaps25D(a, b, rangeX = 24, rangeY = GameConfig.DEPTH.HIT_DEPTH_TOLERANCE, rangeZ = 24) {
    return (
      Math.abs((a.x || 0) - (b.x || 0)) <= rangeX &&
      Math.abs((a.y || 0) - (b.y || 0)) <= rangeY &&
      Math.abs((a.z || 0) - (b.z || 0)) <= rangeZ
    );
  }
}
