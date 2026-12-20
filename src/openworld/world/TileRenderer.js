import { TILE_SIZE } from './regions.js';

const TILE_WIDTH = 48;
const TILE_HEIGHT = 24;
const TILE_FRAME_HEIGHT = 40;
const TILE_ANIMATIONS = new Set([
  'grass', 'grass_light', 'grass_forest', 'dirt', 'village_road', 'stone',
  'sand', 'water', 'deep_water', 'shore', 'bridge', 'farm_soil', 'crop_rows',
  'cave_floor', 'ramp_grass', 'cliff_grass', 'cliff_rock', 'flowers'
]);

export class TileRenderer {
  constructor(map, assets = null) {
    this.map = map;
    this.assets = assets;
  }

  draw(ctx, camera) {
    const range = this.map.getVisibleTileRange(camera, 2);
    ctx.fillStyle = '#1c3038';
    ctx.fillRect(camera.x, camera.y, camera.viewportWidth / camera.zoom, camera.viewportHeight / camera.zoom);
    for (let depth = range.left + range.top; depth <= range.right + range.bottom; depth++) {
      const startX = Math.max(range.left, depth - range.bottom);
      const endX = Math.min(range.right, depth - range.top);
      for (let tx = startX; tx <= endX; tx++) {
        const ty = depth - tx;
        if (ty < range.top || ty > range.bottom) continue;
        this._drawGroundTile(ctx, tx, ty);
      }
    }
  }

  drawBuilding(ctx, building) {
    const tx = Math.floor(building.x / TILE_SIZE);
    const elevation = this.map.elevationAt(tx, Math.floor(building.y / TILE_SIZE));
    const point = this.map.projection.worldToScreen(building.x, building.y, elevation);
    if (!this.assets?.draw(
      ctx, building.assetId, building.kind, 'down', 0,
      point.x - 48, point.y - 112, 96, 112
    )) throw new Error(`Missing isometric building artwork: ${building.kind}.`);
  }

  drawProp(ctx, kind, x, y, elevation = 0) {
    const point = this.map.projection.worldToScreen(x, y, elevation);
    if (!this.assets?.draw(
      ctx, 'environment.isometricProps', kind, 'down', 0,
      point.x - 32, point.y - 80, 64, 80
    )) throw new Error(`Missing isometric prop artwork: ${kind}.`);
  }

  drawCharacter(ctx, assetId, animation, direction, time, x, y, elevation = 0) {
    const point = this.map.projection.worldToScreen(x, y, elevation);
    const asset = this.assets?.get(assetId);
    const metadata = asset?.metadata ?? {};
    const frameWidth = metadata.frameWidth || 32;
    const frameHeight = metadata.frameHeight || 40;
    const anchor = metadata.anchor || { x: 0.5, y: 0.92 };
    const drawWidth = frameWidth;
    const drawHeight = frameHeight;
    if (!this.assets?.draw(
      ctx, assetId, animation, direction, time,
      point.x - drawWidth * anchor.x,
      point.y - drawHeight * anchor.y,
      drawWidth,
      drawHeight
    )) throw new Error(`Missing oblique character animation: ${assetId}/${animation}_${direction}.`);
  }

  _drawGroundTile(ctx, tx, ty) {
    let surface = this.map.surfaceAt(tx, ty);
    const terrain = this.map.tileAt(tx, ty);
    if (terrain === 'wall' && this.map.elevationAt(tx, ty) === 0) surface = 'cliff_rock';
    if (!TILE_ANIMATIONS.has(surface)) surface = 'grass';
    const elevation = this.map.elevationAt(tx, ty);
    const point = this.map.projection.worldToScreen(
      (tx + 0.5) * TILE_SIZE,
      (ty + 0.5) * TILE_SIZE,
      elevation
    );
    const x = point.x - TILE_WIDTH / 2;
    const y = point.y - TILE_HEIGHT / 2;
    if (!this.assets?.draw(
      ctx, 'terrain.isometric', surface, 'down', 0,
      x, y, TILE_WIDTH, TILE_FRAME_HEIGHT
    )) throw new Error(`Missing isometric ground tile: ${surface}.`);
  }
}
