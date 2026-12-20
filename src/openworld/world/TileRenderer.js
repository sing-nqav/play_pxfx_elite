import { hash2 } from '../core/random.js';
import { TILE_SIZE } from './regions.js';

const CHUNK_SIZE = 12;
const MAX_CACHED_CHUNKS = 20;

export class TileRenderer {
  constructor(map, assets = null) {
    this.map = map;
    this.assets = assets;
    this.chunks = new Map();
  }

  draw(ctx, camera) {
    const range = this.map.getVisibleTileRange(camera, 0);
    if (!this._canCache()) {
      this._drawTiles(ctx, range.left, range.top, range.right, range.bottom, 0, 0);
      return;
    }

    const firstChunkX = Math.floor(range.left / CHUNK_SIZE);
    const lastChunkX = Math.floor(range.right / CHUNK_SIZE);
    const firstChunkY = Math.floor(range.top / CHUNK_SIZE);
    const lastChunkY = Math.floor(range.bottom / CHUNK_SIZE);
    for (let cy = firstChunkY; cy <= lastChunkY; cy++) {
      for (let cx = firstChunkX; cx <= lastChunkX; cx++) {
        const chunk = this._getChunk(cx, cy);
        const x = cx * CHUNK_SIZE * TILE_SIZE;
        const y = cy * CHUNK_SIZE * TILE_SIZE;
        ctx.drawImage(chunk, x, y);
      }
    }
  }

  drawBuilding(ctx, building) {
    if (!this.assets?.draw(
      ctx, building.assetId, building.kind, 'down', 0,
      building.x - 32, building.y - 64, 64, 64
    )) throw new Error(`Missing village building artwork: ${building.kind}.`);
  }

  clear() {
    this.chunks.clear();
  }

  _canCache() {
    return typeof globalThis.OffscreenCanvas === 'function'
      || typeof globalThis.document?.createElement === 'function';
  }

  _getChunk(cx, cy) {
    const key = `${cx}:${cy}`;
    if (this.chunks.has(key)) return this.chunks.get(key);
    const Canvas = globalThis.OffscreenCanvas;
    const canvas = Canvas
      ? new Canvas(CHUNK_SIZE * TILE_SIZE, CHUNK_SIZE * TILE_SIZE)
      : globalThis.document.createElement('canvas');
    canvas.width = CHUNK_SIZE * TILE_SIZE;
    canvas.height = CHUNK_SIZE * TILE_SIZE;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.imageSmoothingEnabled = false;
      this._drawTiles(
        ctx,
        cx * CHUNK_SIZE,
        cy * CHUNK_SIZE,
        Math.min(this.map.columns - 1, (cx + 1) * CHUNK_SIZE - 1),
        Math.min(this.map.rows - 1, (cy + 1) * CHUNK_SIZE - 1),
        cx * CHUNK_SIZE * TILE_SIZE,
        cy * CHUNK_SIZE * TILE_SIZE
      );
    }
    if (this.chunks.size >= MAX_CACHED_CHUNKS) this.chunks.delete(this.chunks.keys().next().value);
    this.chunks.set(key, canvas);
    return canvas;
  }

  _drawTiles(ctx, left, top, right, bottom, originX, originY) {
    const colors = this.map.region;
    for (let ty = top; ty <= bottom; ty++) {
      for (let tx = left; tx <= right; tx++) {
        const tile = this.map.tileAt(tx, ty);
        const color = this._colorFor(tile, colors);
        const x = tx * TILE_SIZE - originX;
        const y = ty * TILE_SIZE - originY;
        ctx.fillStyle = color;
        ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
        this._drawTerrainTexture(ctx, tile, x, y, tx, ty);
        if (tile === 'tree') this._drawTree(ctx, x, y, colors);
        else if (tile === 'rock') this._drawRock(ctx, x, y, colors);
        else if (tile === 'building') this._drawBuilding(ctx, x, y, colors);
        else if (tile === 'water') this._drawWater(ctx, x, y, tx, ty, colors);
        else if (tile === 'gate') this._drawGate(ctx, x, y, colors);
        else if (hash2(this.map.seed, tx, ty) % 17 === 0) {
          ctx.fillStyle = colors.shade;
          ctx.fillRect(x + 6, y + 8, 2, 2);
          ctx.fillRect(x + 24, y + 22, 2, 2);
        }
      }
    }
  }

  _drawTerrainTexture(ctx, tile, x, y, tx, ty) {
    if (tile === 'building' || tile === 'wall') return;
    const regionId = this.map.region.id;
    const tileset = regionId === 'lake-river' ? 'tileset.water'
      : ['mountains', 'caves', 'dungeon'].includes(regionId) ? 'tileset.metal'
        : 'tileset.wood';
    const animation = tile === 'path' || tile === 'bridge' ? 'detail' : 'ground';
    const variation = hash2(this.map.seed, tx, ty) % 2;
    if (!this.assets?.draw(
      ctx, tileset, animation, 'down', variation, x, y, TILE_SIZE, TILE_SIZE
    )) throw new Error(`Missing terrain tile art: ${tileset}/${animation}.`);
  }

  _colorFor(tile, colors) {
    if (tile === 'shade' || tile === 'rock' || tile === 'wall') return colors.shade;
    if (tile === 'path' || tile === 'bridge') return colors.path;
    if (tile === 'water') return '#377d98';
    if (tile === 'building') return '#755b4d';
    return colors.ground;
  }

  _drawTree(ctx, x, y, colors) {
    if (!this.assets?.draw(ctx, 'props.resources', 'tree_intact', 'down', 0, x - 4, y - 8, 40, 40)) {
      throw new Error('Missing tree prop artwork.');
    }
  }

  _drawRock(ctx, x, y, colors) {
    if (!this.assets?.draw(ctx, 'props.resources', 'ore_intact', 'down', 0, x, y, TILE_SIZE, TILE_SIZE)) {
      throw new Error('Missing rock prop artwork.');
    }
  }

  _drawBuilding(ctx, x, y, colors) {
    ctx.fillStyle = '#604a41';
    ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
  }

  _drawWater(ctx, x, y, tx, ty, colors) {
    ctx.fillStyle = '#5da4b1';
    const shimmer = hash2(this.map.seed, tx + ty, ty) % 12;
    ctx.fillRect(x + 5 + shimmer, y + 10, 8, 2);
    ctx.fillStyle = colors.accent;
    ctx.fillRect(x + 18, y + 23, 6, 2);
  }

  _drawGate(ctx, x, y, colors) {
    if (!this.assets?.draw(ctx, 'props.gates', 'dungeon_gate', 'down', 0, x - 8, y - 32, 48, 64)) {
      throw new Error('Missing world transition gate artwork.');
    }
  }
}
