import { hash2, hashString, seededRandom } from '../core/random.js';
import { IsoProjection } from '../core/IsoProjection.js';
import { REGION_COLUMNS, REGION_ROWS, REGIONS, TILE_SIZE } from './regions.js';

const indexOf = (x, y) => y * REGION_COLUMNS + x;
const point = (tx, ty) => ({ x: (tx + 0.5) * TILE_SIZE, y: (ty + 0.5) * TILE_SIZE });
const VILLAGE_BUILDINGS = [
  { id: 'village-cottage', kind: 'cottage', tileX: 22, tileY: 19, x0: 20, x1: 24, y0: 14, y1: 19 },
  { id: 'village-smithy', kind: 'smithy_workshop', tileX: 49, tileY: 28, x0: 46, x1: 51, y0: 22, y1: 28 },
  { id: 'village-inn', kind: 'shrine_inn', tileX: 36, tileY: 14, x0: 33, x1: 38, y0: 8, y1: 14 }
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
    this.projection = new IsoProjection(this.width, this.height, TILE_SIZE);
    this.projectedBounds = this.projection.bounds;
    this.tiles = new Array(this.columns * this.rows);
    this.surfaces = new Array(this.columns * this.rows);
    this.elevations = new Array(this.columns * this.rows).fill(0);
    this.resources = [];
    this.npcs = [];
    this.animals = [];
    this.portals = [];
    this.buildings = [];
    this.staticObjects = [];
    this.zones = [];
    this.farmPlots = [];
    this.fishingSpots = [];
    this._generate();
  }

  tileAt(tx, ty) {
    if (tx < 0 || ty < 0 || tx >= this.columns || ty >= this.rows) return 'wall';
    return this.tiles[indexOf(tx, ty)];
  }

  surfaceAt(tx, ty) {
    if (tx < 0 || ty < 0 || tx >= this.columns || ty >= this.rows) return 'cliff_rock';
    return this.surfaces[indexOf(tx, ty)];
  }

  elevationAt(tx, ty) {
    if (tx < 0 || ty < 0 || tx >= this.columns || ty >= this.rows) return 0;
    return this.elevations[indexOf(tx, ty)];
  }

  isBlockedTile(tile) {
    return tile === 'tree' || tile === 'rock' || tile === 'water' || tile === 'wall' || tile === 'building';
  }

  isBlockedAt(x, y) {
    return this.isBlockedTile(this.tileAt(Math.floor(x / TILE_SIZE), Math.floor(y / TILE_SIZE)));
  }

  isBlockedAABB(x, y, halfWidth, halfHeight, fromX = x, fromY = y) {
    const left = Math.floor((x - halfWidth) / TILE_SIZE);
    const right = Math.floor((x + halfWidth - 0.01) / TILE_SIZE);
    const top = Math.floor((y - halfHeight) / TILE_SIZE);
    const bottom = Math.floor((y + halfHeight - 0.01) / TILE_SIZE);
    for (let ty = top; ty <= bottom; ty++) {
      for (let tx = left; tx <= right; tx++) {
        if (this.isBlockedTile(this.tileAt(tx, ty))) return true;
      }
    }
    const fromTx = Math.floor(fromX / TILE_SIZE);
    const fromTy = Math.floor(fromY / TILE_SIZE);
    const toTx = Math.floor(x / TILE_SIZE);
    const toTy = Math.floor(y / TILE_SIZE);
    if (this.elevationAt(toTx, toTy) > this.elevationAt(fromTx, fromTy)
      && this.surfaceAt(toTx, toTy) !== 'ramp_grass'
      && this.surfaceAt(fromTx, fromTy) !== 'ramp_grass') return true;
    return false;
  }

  getVisibleTileRange(camera, margin = 1) {
    return this.projection.visibleTileRange(camera, margin);
  }

  getZoneAt(tx, ty) {
    return this.zones.find((zone) =>
      tx >= zone.x0 && tx <= zone.x1 && ty >= zone.y0 && ty <= zone.y1
    ) ?? null;
  }

  _generate() {
    const rng = seededRandom(this.seed);
    for (let y = 0; y < this.rows; y++) {
      for (let x = 0; x < this.columns; x++) {
        const edge = x === 0 || y === 0 || x === this.columns - 1 || y === this.rows - 1;
        this.tiles[indexOf(x, y)] = edge ? 'wall' : 'ground';
        this.surfaces[indexOf(x, y)] = this._baseSurface();
      }
    }
    for (let x = 0; x < this.columns; x++) {
      for (let y = 22; y <= 25; y++) this._setSurface(x, y, 'village_road');
    }
    if (this.region.id === 'village') this._buildVillage();
    else this._buildRegion(rng);

    this._buildZones();

    if (this.regionIndex > 0) this._addPortal(5, 24, this.regionIndex - 1, 66, 24, 'west');
    if (this.regionIndex < REGIONS.length - 1) this._addPortal(66, 24, this.regionIndex + 1, 5, 24, 'east');
    this._addResources(rng);
    this._addResidents(rng);
    this._addWildlife(rng);
  }

  _buildZones() {
    const id = this.region.id;
    if (id === 'village') {
      this.zones = [
        { id: 'village-square', name: 'Central Village Square', x0: 27, y0: 18, x1: 43, y1: 31 },
        { id: 'residential', name: 'Residential Quarter', x0: 17, y0: 6, x1: 38, y1: 17 },
        { id: 'farm', name: 'Hearthvale Farms', x0: 46, y0: 6, x1: 64, y1: 21 },
        { id: 'lake', name: 'Blueglass Fishing Shore', x0: 43, y0: 31, x1: 63, y1: 43 },
        { id: 'forest', name: 'Hearthvale Woodland', x0: 3, y0: 3, x1: 26, y1: 42 },
        { id: 'mining-ridge', name: 'Crownstone Mining Ridge', x0: 56, y0: 4, x1: 68, y1: 17 }
      ];
      for (let y = 8; y <= 17; y += 3) {
        for (let x = 48; x <= 60; x += 4) {
          this.farmPlots.push({
            id: `farm-${x}-${y}`, x: (x + 0.5) * TILE_SIZE, y: (y + 0.5) * TILE_SIZE,
            radius: 20, stage: 0, watered: false, timer: 0
          });
        }
      }
      this.fishingSpots.push({
        id: 'village-fishing', x: 53 * TILE_SIZE, y: 33 * TILE_SIZE,
        radius: 25, kind: 'lake'
      });
    } else if (id === 'forest') {
      this.zones = [
        { id: 'deep-forest', name: 'Whispering Deepwood', x0: 3, y0: 3, x1: 68, y1: 44 }
      ];
    } else if (id === 'lake-river') {
      this.zones = [
        { id: 'river', name: 'Blueglass River', x0: 29, y0: 3, x1: 40, y1: 44 },
        { id: 'lake-shore', name: 'Lake Shore', x0: 3, y0: 3, x1: 28, y1: 44 }
      ];
      for (let y = 12; y < 38; y += 8) {
        this.fishingSpots.push({
          id: `river-fishing-${y}`, x: 42 * TILE_SIZE, y: y * TILE_SIZE,
          radius: 24, kind: 'river'
        });
      }
    } else if (id === 'mountains') {
      this.zones = [
        { id: 'high-ridge', name: 'Crownstone High Ridge', x0: 48, y0: 4, x1: 68, y1: 20 },
        { id: 'mountain-pass', name: 'Old Mountain Pass', x0: 3, y0: 3, x1: 47, y1: 44 }
      ];
    } else if (id === 'caves') {
      this.zones = [
        { id: 'echo-chamber', name: 'Echoing Cave Chambers', x0: 3, y0: 3, x1: 68, y1: 44 }
      ];
    } else if (id === 'dungeon') {
      this.zones = [
        { id: 'dungeon-entry', name: 'Old Dungeon — Floor I', x0: 3, y0: 3, x1: 68, y1: 44 }
      ];
    } else {
      this.zones = [
        { id: 'grassland', name: 'Sunmeadow Grassland', x0: 3, y0: 3, x1: 68, y1: 44 }
      ];
    }
  }

  _baseSurface() {
    if (this.region.id === 'mountains') return 'stone';
    if (this.region.id === 'caves' || this.region.id === 'dungeon') return 'cave_floor';
    if (this.region.id === 'forest') return 'grass_forest';
    return 'grass';
  }

  _setSurface(x, y, surface) {
    if (x < 0 || y < 0 || x >= this.columns || y >= this.rows) return;
    this.surfaces[indexOf(x, y)] = surface;
  }

  _setTile(x, y, tile, surface = null) {
    if (x < 0 || y < 0 || x >= this.columns || y >= this.rows) return;
    this.tiles[indexOf(x, y)] = tile;
    if (surface) this._setSurface(x, y, surface);
  }

  _addObject(kind, tx, ty, { blocks = false, elevation = 0 } = {}) {
    const position = point(tx, ty);
    this.staticObjects.push({
      id: `${this.region.id}-${kind}-${tx}-${ty}`,
      kind,
      ...position,
      elevation
    });
    if (blocks) this._setTile(tx, ty, kind === 'ore_rock' || kind === 'crystal_ore' ? 'rock' : 'tree');
  }

  _buildVillage() {
    for (let x = 27; x <= 43; x++) {
      for (let y = 18; y <= 31; y++) this._setSurface(x, y, 'stone');
    }
    for (let y = 7; y <= 40; y++) {
      for (let x = 34; x <= 37; x++) this._setSurface(x, y, 'village_road');
    }
    for (let x = 4; x <= 66; x++) {
      for (let y = 23; y <= 26; y++) this._setSurface(x, y, 'village_road');
    }
    for (let x = 17; x <= 26; x++) {
      for (let y = 11; y <= 20; y++) this._setSurface(x, y, 'grass_light');
    }

    this.buildings = VILLAGE_BUILDINGS.map((building) => {
      for (let x = building.x0; x <= building.x1; x++) {
        for (let y = building.y0; y <= building.y1; y++) this._setTile(x, y, 'building');
      }
      const position = point(building.tileX, building.tileY);
      return { ...building, assetId: 'building.village', ...position };
    });

    for (let x = 46; x <= 64; x++) {
      for (let y = 6; y <= 20; y++) {
        this._setSurface(x, y, y % 3 === 0 ? 'crop_rows' : 'farm_soil');
      }
    }
    for (let x = 54; x <= 56; x++) {
      for (let y = 20; y <= 22; y++) this._setSurface(x, y, 'village_road');
    }
    for (let x = 46; x <= 64; x++) {
      this._addObject('fence_east', x, 6, { blocks: true });
      if (x < 54 || x > 56) this._addObject('fence_south', x, 20, { blocks: true });
    }
    for (let y = 7; y < 20; y++) {
      this._addObject('fence_south', 46, y, { blocks: true });
      this._addObject('fence_east', 64, y, { blocks: true });
    }
    this._addObject('vegetable_crate', 50, 18);
    this._addObject('vegetable_crate', 58, 18);

    for (let y = 31; y <= 43; y++) {
      for (let x = 43; x <= 63; x++) {
        const distance = ((x - 53) / 10) ** 2 + ((y - 37) / 6) ** 2;
        if (distance < 0.82) this._setTile(x, y, 'water', 'water');
        else if (distance < 1.15) this._setSurface(x, y, 'shore');
      }
    }
    for (let x = 51; x <= 54; x++) {
      for (let y = 29; y <= 36; y++) this._setTile(x, y, 'ground', 'bridge');
    }
    this._addObject('reed_clump', 45, 34);
    this._addObject('reed_clump', 60, 38);
    this._addObject('signpost', 52, 30);

    for (let x = 56; x <= 68; x++) {
      for (let y = 4; y <= 16; y++) {
        const ridge = x > 59 && y < 15 && (x - 60) + Math.abs(y - 9) < 14;
        if (!ridge) continue;
        this.elevations[indexOf(x, y)] = 1;
        this._setSurface(x, y, x + y > 72 ? 'cliff_rock' : 'cliff_grass');
      }
    }
    for (let i = 0; i < 7; i++) this._setSurface(56 + i, 17 - i, 'ramp_grass');
    this._addObject('mine_entrance', 64, 10, { elevation: 1 });
    this._addObject('ore_rock', 60, 8, { blocks: true, elevation: 1 });
    this._addObject('crystal_ore', 66, 12, { blocks: true, elevation: 1 });
    this._addPortal(64, 10, 5, 35, 24, 'mine');

    for (const [x, y, kind] of [
      [7, 10, 'oak'], [11, 12, 'pine'], [14, 16, 'young_tree'],
      [7, 34, 'oak'], [11, 37, 'berry_bush'], [15, 40, 'pine'],
      [17, 7, 'oak'], [25, 9, 'flower_clump'], [25, 34, 'oak'],
      [39, 38, 'flower_clump'], [41, 12, 'flower_clump']
    ]) this._addObject(kind, x, y, { blocks: ['oak', 'pine', 'young_tree'].includes(kind) });
    for (const [x, y] of [[17, 27], [26, 33], [42, 34], [29, 13]]) this._addObject('campfire', x, y);
    this._addObject('well', 40, 25);
  }

  _buildRegion(rng) {
    const id = this.region.id;
    if (id === 'lake-river') {
      for (let y = 3; y < this.rows - 3; y++) {
        const river = 34 + Math.floor(Math.sin(y / 5) * 2);
        for (let x = river - 3; x <= river + 3; x++) this._setTile(x, y, 'water', 'water');
        this._setSurface(river - 4, y, 'shore');
        this._setSurface(river + 4, y, 'shore');
      }
      for (let x = 31; x <= 37; x++) this._setSurface(x, 23, 'bridge');
      for (let x = 5; x < this.columns - 5; x += 7) this._addObject('reed_clump', x, 19 + (x % 7));
    }
    if (id === 'mountains') {
      for (let x = 48; x <= 66; x++) {
        for (let y = 7; y <= 17; y++) {
          if (x + y < 60 || x - y > 59) continue;
          this.elevations[indexOf(x, y)] = 1;
          this._setSurface(x, y, x + y > 73 ? 'cliff_rock' : 'cliff_grass');
        }
      }
      for (let i = 0; i < 7; i++) this._setSurface(49 + i, 19 - i, 'ramp_grass');
    }
    if (id === 'caves' || id === 'dungeon') {
      for (let x = 3; x < this.columns - 3; x++) {
        for (let y = 3; y < this.rows - 3; y++) {
          if (hash2(this.seed, x, y) % (id === 'caves' ? 17 : 12) === 0
            && Math.abs(y - 24) > 5) {
            this._setTile(x, y, 'rock', 'cliff_rock');
            this._addObject('ore_rock', x, y, { blocks: true });
          }
        }
      }
      this._setSurface(32, 23, 'ramp_grass');
      this._setSurface(33, 23, 'ramp_grass');
    }
    if (id === 'forest' || id === 'grassland' || id === 'lake-river') {
      const density = id === 'forest' ? 18 : 8;
      for (let y = 5; y < this.rows - 5; y++) {
        for (let x = 7; x < this.columns - 7; x++) {
          if (y >= 21 && y <= 26) continue;
          if (hash2(this.seed, x, y) % 100 < density) {
            const kind = hash2(this.seed, x + 17, y) % 5 === 0 ? 'pine' : 'oak';
            this._addObject(kind, x, y, { blocks: true });
          } else if (id === 'grassland' && hash2(this.seed, x, y + 13) % 37 === 0) {
            this._addObject('flower_clump', x, y);
          }
        }
        if (id === 'grassland') {
          for (let y = 6; y < this.rows - 6; y += 4) {
            for (let x = 7; x < this.columns - 7; x += 4) {
              if (hash2(this.seed, x, y) % 4 !== 0) continue;
              for (let dy = 0; dy < 3; dy++) {
                for (let dx = 0; dx < 3; dx++) this._setSurface(x + dx, y + dy, 'grass_light');
              }
            }
          }
        }
      }
    }

    if (this.region.id === 'lake-river') {
      for (let x = 31; x <= 37; x++) {
        for (let y = 22; y <= 24; y++) this._setTile(x, y, 'ground', 'bridge');
      }
    }
  }

  _addPortal(tx, ty, targetIndex, spawnX, spawnY, side) {
    const at = point(tx, ty);
    this._setTile(tx, ty, 'gate', 'village_road');
    this._addObject('signpost', tx, ty);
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
    const villageSites = [[12, 19, 'tree'], [14, 31, 'berry'], [10, 39, 'tree'],
      [25, 37, 'herb'], [43, 29, 'berry'], [58, 24, 'ore'], [62, 18, 'ore']];
    if (this.region.id === 'village') {
      villageSites.forEach(([x, y, kind], i) => this.resources.push({
        id: `${this.region.id}-resource-${i}`, kind,
        ...point(x, y), radius: 20, remaining: 1,
        hp: kind === 'ore' ? 3 : kind === 'tree' ? 3 : 2,
        maxHp: kind === 'ore' ? 3 : kind === 'tree' ? 3 : 2,
        regrowTimer: 90
      }));
      return;
    }
    const names = this.region.id === 'mountains' || this.region.id === 'caves'
      || this.region.id === 'dungeon'
      ? ['ore', 'ore', 'elemental-rock', 'crystal_ore']
      : ['tree', 'tree', 'herb', 'berry', 'wood'];
    for (let i = 0; i < 12; i++) {
      const at = this._randomOpenPoint(rng);
      this.resources.push({
        id: `${this.region.id}-resource-${i}`,
        kind: names[i % names.length],
        x: at.x,
        y: at.y,
        radius: 20,
        remaining: 1,
        hp: names[i % names.length] === 'tree' ? 3 : 2,
        maxHp: names[i % names.length] === 'tree' ? 3 : 2,
        regrowTimer: 90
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
        ? point([33, 47, 56][index] ?? 36, [27, 29, 30][index] ?? 25)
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
    const count = this.region.id === 'village' ? 7 : 5;
    for (let i = 0; i < count; i++) {
      const at = this._randomOpenPoint(rng, 8, 63, 8, 40);
      let kind = i % 2 ? 'hare' : 'deer';
      if (this.region.id === 'village' && i >= 5) kind = i === 5 ? 'goat' : 'sheep';
      this.animals.push({
        id: `${this.region.id}-wildlife-${i}`,
        kind,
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
