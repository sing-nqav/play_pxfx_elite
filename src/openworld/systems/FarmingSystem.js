export class FarmingSystem {
  constructor(game) {
    this.game = game;
  }

  nearest(maxDistance = 32) {
    let found = null;
    let best = maxDistance * maxDistance;
    for (const plot of this.game.map.farmPlots) {
      const dx = plot.x - this.game.player.x;
      const dy = plot.y - this.game.player.y;
      const distance = dx * dx + dy * dy;
      if (distance <= best) {
        found = plot;
        best = distance;
      }
    }
    return found;
  }

  interact(plot) {
    if (!plot) return false;
    if (plot.stage === 0) {
      plot.stage = 1;
      plot.watered = false;
      plot.timer = 0;
      this.game.showMessage('Planted Hearthroot. Water the plot to grow it.', 3);
    } else if (plot.stage === 1 && !plot.watered) {
      plot.watered = true;
      plot.timer = 18;
      this.game.showMessage('Plot watered. The crop will grow while you explore.', 3);
    } else if (plot.stage >= 3) {
      const count = 2 + ((plot.id.length + plot.stage) % 2);
      const inventory = this.game.exploration.inventory;
      inventory.hearthroot = (inventory.hearthroot ?? 0) + count;
      plot.stage = 0;
      plot.watered = false;
      plot.timer = 0;
      this.game.showMessage(`Harvested ${count} Hearthroot.`, 3);
    } else {
      this.game.showMessage('Crop is growing. Check back after it reaches maturity.', 3);
    }
    this.game.saveSystem.markDirty();
    this.game.saveSystem.flush(this.game._snapshot());
    return true;
  }

  update(dt) {
    let changed = false;
    for (const plot of this.game.map.farmPlots) {
      if (plot.stage === 0 || !plot.watered) continue;
      plot.timer = Math.max(0, plot.timer - dt);
      if (plot.timer === 0) {
        plot.stage = Math.min(3, plot.stage + 1);
        plot.timer = 18;
        changed = true;
      }
    }
    if (changed) this.game.saveSystem.markDirty();
  }
}
