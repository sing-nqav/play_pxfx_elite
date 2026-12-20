export class WorldEntity {
  constructor({ id, x, y, radius = 12, assetId = null } = {}) {
    this.id = id;
    this.x = x;
    this.y = y;
    this.radius = radius;
    this.assetId = assetId;
  }
}
