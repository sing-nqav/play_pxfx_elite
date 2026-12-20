export class FishingSystem {
  constructor(game) {
    this.game = game;
    this.active = false;
    this.elapsed = 0;
    this.position = 0.1;
    this.direction = 1;
  }

  nearest(maxDistance = 36) {
    let found = null;
    let best = maxDistance * maxDistance;
    for (const spot of this.game.map.fishingSpots) {
      const dx = spot.x - this.game.player.x;
      const dy = spot.y - this.game.player.y;
      const distance = dx * dx + dy * dy;
      if (distance <= best) {
        found = spot;
        best = distance;
      }
    }
    return found;
  }

  interact() {
    if (!this.active) {
      this.active = true;
      this.elapsed = 0;
      this.position = 0.1;
      this.direction = 1;
      this.game.showMessage('Fishing: press E again when the bobber reaches the gold zone.', 3);
      return true;
    }
    this.active = false;
    const hit = this.position >= 0.38 && this.position <= 0.62;
    if (hit) {
      const inventory = this.game.exploration.inventory;
      inventory.fish = (inventory.fish ?? 0) + 1;
      this.game.saveSystem.markDirty();
      this.game.showMessage('Caught a Blueglass fish.', 3);
    } else {
      this.game.showMessage('The fish slipped away.', 3);
    }
    return true;
  }

  update(dt) {
    if (!this.active) return;
    this.elapsed += dt;
    if (this.elapsed > 20) {
      this.active = false;
      this.game.showMessage('The fishing line went slack.', 3);
      return;
    }
    this.position += this.direction * 0.9 * dt;
    if (this.position >= 1) {
      this.position = 1;
      this.direction = -1;
    } else if (this.position <= 0) {
      this.position = 0;
      this.direction = 1;
    }
  }
}
