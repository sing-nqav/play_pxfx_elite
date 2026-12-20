import { distanceSquared } from '../core/math.js';

export class InteractionSystem {
  constructor(game) {
    this.game = game;
  }

  nearest(candidates, maxDistance = 48) {
    const player = this.game.player;
    let result = null;
    let bestDistance = maxDistance * maxDistance;
    for (const candidate of candidates) {
      const distance = distanceSquared(player, candidate);
      if (distance <= bestDistance) {
        result = candidate;
        bestDistance = distance;
      }
    }
    return result;
  }

  interact() {
    const game = this.game;
    if (game.fishingSystem.active) {
      game.fishingSystem.interact();
      return true;
    }
    const fishingSpot = game.fishingSystem.nearest(32);
    if (fishingSpot) {
      game.fishingSystem.interact();
      return true;
    }
    const farmPlot = game.farmingSystem.nearest(32);
    if (farmPlot) {
      game.farmingSystem.interact(farmPlot);
      return true;
    }
    const portal = this.nearest(game.map.portals, 42);
    if (portal) return game.changeRegion(portal);

    const npc = this.nearest(game.npcs, 42);
    if (npc) {
      game.showMessage(npc.speak(game.map.region.id), 4.5);
      return true;
    }

    const animal = this.nearest(game.animals, 34);
    if (animal) {
      animal.startle();
      game.showMessage(`A ${animal.kind} darts away into the ${game.map.region.name.toLowerCase()}.`, 3);
      return true;
    }
    return this.gather();
  }

  gather() {
    const game = this.game;
    const resource = this.nearest(game.resources.filter((item) => item.remaining > 0), 42);
    if (!resource) return false;
    return game.resourceSystem.harvest(resource);
  }
}
