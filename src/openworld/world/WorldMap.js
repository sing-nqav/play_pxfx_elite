import { hash2, hashString, seededRandom } from '../core/random.js';
import { REGION_COLUMNS, REGION_ROWS, REGIONS, TILE_SIZE } from './regions.js';

const indexOf = (x, y) => y * REGION_COLUMNS + x;
const point = (tx, ty) => ({ x: (tx + 0.5) * TILE_SIZE, y: (ty + 0.5) * TILE_SIZE });
const VILLAGE_BUILDINGS = [
  { id: 'village-cottage', kind: 'cottage', x0: 16, x1: 19, y0: 14, y1: 17 },
  { id: 'village-smithy', kind: 'smithy_workshop', x0: 48, x1: 52, y0: 29, y1: 33 },
  { id: 'village-inn', kind: 'shrine_inn', x0: 29, x1: 32, y0: 7, y1: 10 }
];

export class WorldMap {
  constructor(regionIndex, seed = 1) {
    this.regionIndex = regionIndex;
    this.region = REGIONS[regionIndex];
    this.seed = hashString(`${seed}:${this.region.id}`);
    this.columns = REGION_COLUMNS;
    this.rows = REGION_ROWS;
    this.tileSize = TILE_SIZE;
    this.width = this.columns * TILE_SIZE;
    this.height = this.rows * TILE_SIZE;
    this.tiles = new Array(this.columns * this.rows);
    this.resources = [];
    this.npcs = [];
    this.animals = [];
    this.portals = [];
    this.buildings = [];
    this._generate();
  }

  tileAt(tx, ty) {
    if (tx < 0 || ty < 0 || tx >= this.columns || ty >= this.rows) return 'wall';
    return this.tiles[indexOf(tx, ty)];
  }

  isBlockedTile(tile) {
    return tile === 'tree' || tile === 'rock' || tile === 'water' || tile === 'wall' || tile === 'building';
  }

  isBlockedAt(x, y) {
    return this.isBlockedTile(this.tileAt(Math.floor(x / TILE_SIZE), Math.floor(y / TILE_SIZE)));
  }

  isBlockedAABB(x, y, halfWidth, halfHeight) {
    const left = Math.floor((x - halfWidth) / TILE_SIZE);
    const right = Math.floor((x + halfWidth - 0.01) / TILE_SIZE);
    const top = Math.floor((y - halfHeight) / TILE_SIZE);
    const bottom = Math.floor((y + halfHeight - 0.01) / TILE_SIZE);
    for (let ty = top; ty <= bottom; ty++) {
      for (let tx = left; tx <= right; tx++) {
        if (this.isBlockedTile(this.tileAt(tx, ty))) return true;
      }
    }
    return false;
  }

  getVisibleTileRange(camera, margin = 1) {
    return {
      left: Math.max(0, Math.floor(camera.x / TILE_SIZE) - margin),
      right: Math.min(this.columns - 1, Math.ceil((camera.x + camera.viewportWidth) / TILE_SIZE) + margin),
      top: Math.max(0, Math.floor(camera.y / TILE_SIZE) - margin),
      bottom: Math.min(this.rows - 1, Math.ceil((camera.y + camera.viewportHeight) / TILE_SIZE) + margin)
    };
  }

  _generate() {
    const rng = seededRandom(this.seed);
    for (let y = 0; y < this.rows; y++) {
      for (let x = 0; x < this.columns; x++) this.tiles[indexOf(x, y)] = this._terrainAt(x, y);
    }

    for (let x = 0; x < this.columns; x++) {
      for (let y = 22; y <= 25; y++) this.tiles[indexOf(x, y)] = 'path';
    }
    this._addLandmarks();

    if (this.regionIndex > 0) this._addPortal(5, 24, this.regionIndex - 1, 66, 24, 'west');
    if (this.regionIndex < REGIONS.length - 1) this._addPortal(66, 24, this.regionIndex + 1, 5, 24, 'east');
    this._addResources(rng);
    this._addResidents(rng);
    this._addWildlife(rng);
  }

  _terrainAt(x, y) {
    const id = this.region.id;
    const value = hash2(this.seed, x, y);
    const roll = value % 100;
    if (x === 0 || y === 0 || x === this.columns - 1 || y === this.rows - 1) return 'wall';

    if (id === 'lake-river') {
      const riverColumn = 34 + Math.floor(Math.sin(y / 5) * 2);
      if (Math.abs(x - riverColumn) <= 2 && !(y >= 22 && y <= 25)) return 'water';
      if ((x - 34) ** 2 / 28 + (y - 11) ** 2 / 35 < 1) return 'water';
    }
    if (id === 'village') {
      if (VILLAGE_BUILDINGS.some((building) =>
        x >= building.x0 && x <= building.x1 && y >= building.y0 && y <= building.y1
      )) return 'building';
    }
    if (id === 'mountains' && roll < 17 && Math.abs(y - 24) > 4) return 'rock';
    if ((id === 'caves' || id === 'dungeon') && (x < 3 || y < 3 || x > 68 || y > 44)) return 'wall';
    if ((id === 'caves' || id === 'dungeon') && roll < 8 && Math.abs(y - 24) > 5) return 'rock';
    if ((id === 'forest' || id === 'village' || id === 'grassland' || id === 'lake-river') && roll < (id === 'forest' ? 16 : 5)) {
      return 'tree';
    }
    if (roll < 35) return 'shade';
    return 'ground';
  }

  _addLandmarks() {
    if (this.region.id === 'village') {
      this.buildings = VILLAGE_BUILDINGS.map((building) => ({
        ...building,
        assetId: 'building.village',
        x: ((building.x0 + building.x1 + 1) / 2) * TILE_SIZE,
        y: (building.y1 + 1) * TILE_SIZE
      }));
      for (let x = 15; x <= 23; x++) {
        this.tiles[indexOf(x, 20)] = 'path';
        this.tiles[indexOf(x, 21)] = 'path';
      }
      for (let x = 46; x <= 55; x++) this.tiles[indexOf(x, 27)] = 'path';
      for (let y = 23; y <= 29; y++) this.tiles[indexOf(50, y)] = 'path';
    }
    if (this.region.id === 'lake-river') {
      for (let y = 21; y <= 26; y++) this.tiles[indexOf(34 + Math.floor(Math.sin(y / 5) * 2), y)] = 'bridge';
    }
  }

  _addPortal(tx, ty, targetIndex, spawnX, spawnY, side) {
    const at = point(tx, ty);
    this.tiles[indexOf(tx, ty)] = 'gate';
    this.portals.push({
      id: `${this.region.id}-exit-${side}`,
      ...at,
      radius: 25,
      targetRegion: REGIONS[targetIndex].id,
      targetIndex,
      spawn: point(spawnX, spawnY),
      label: side === 'west' ? `To ${REGIONS[targetIndex].name}` : `To ${REGIONS[targetIndex].name}`
    });
  }

  _randomOpenPoint(rng, minX = 3, maxX = this.columns - 4, minY = 3, maxY = this.rows - 4) {
    for (let attempt = 0; attempt < 120; attempt++) {
      const tx = minX + Math.floor(rng() * (maxX - minX + 1));
      const ty = minY + Math.floor(rng() * (maxY - minY + 1));
      if (this.isBlockedTile(this.tileAt(tx, ty))) continue;
      if (ty >= 22 && ty <= 25 && (tx < 10 || tx > 61)) continue;
      return point(tx, ty);
    }
    return point(30, 18);
  }

  _addResources(rng) {
    const names = this.region.id === 'mountains' || this.region.id === 'caves'
      ? ['ore', 'ore', 'elemental-rock', 'ore']
      : ['tree', 'tree', 'herb', 'berry', 'wood'];
    for (let i = 0; i < 12; i++) {
      const at = this._randomOpenPoint(rng);
      this.resources.push({
        id: `${this.region.id}-resource-${i}`,
        kind: names[i % names.length],
        x: at.x,
        y: at.y,
        radius: 20,
        remaining: 1
      });
    }
  }

  _addResidents(rng) {
    const names = this.region.id === 'village'
      ? ['Elder Rowan', 'Mira the Smith', 'Kai the Fisher']
      : this.region.id === 'forest'
        ? ['Lark the Forager', 'Old Warden']
        : this.region.id === 'dungeon'
          ? ['Lost Cartographer']
          : ['Wandering Guide', 'Trail Keeper'];
    names.forEach((name, index) => {
      const at = this.region.id === 'village'
        ? point([13, 26, 43][index] ?? 36, [25, 23, 26][index] ?? 25)
        : this._randomOpenPoint(rng, 12, 59, 12, 36);
      this.npcs.push({
        id: `${this.region.id}-npc-${index}`,
        name,
        x: at.x,
        y: at.y,
        radius: 25,
        dialogueIndex: 0,
        assetId: ['npc.elder_sol', 'npc.smith_vulcan', 'npc.fisher_kai'][index % 3]
      });
    });
  }

  _addWildlife(rng) {
    for (let i = 0; i < 5; i++) {
      const at = this._randomOpenPoint(rng, 8, 63, 8, 40);
      this.animals.push({
        id: `${this.region.id}-wildlife-${i}`,
        kind: i % 2 ? 'hare' : 'deer',
        x: at.x,
        y: at.y,
        homeX: at.x,
        homeY: at.y,
        vx: 0,
        vy: 0,
        timer: rng() * 2,
        radius: 11,
        fleeUntil: 0
      });
    }
  }
}
