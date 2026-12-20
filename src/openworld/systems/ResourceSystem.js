export class ResourceSystem {
  constructor(game) {
    this.game = game;
  }

  normalize(resource) {
    if (!Number.isFinite(resource.hp)) {
      const spec = this.spec(resource.kind);
      resource.hp = spec.hits;
      resource.maxHp = spec.hits;
    }
  }

  spec(kind) {
    return ({
      tree: { hits: 3, yield: 2, item: 'wood' },
      wood: { hits: 2, yield: 2, item: 'wood' },
      ore: { hits: 3, yield: 2, item: 'ore' },
      'crystal_ore': { hits: 4, yield: 1, item: 'crystal' },
      'elemental-rock': { hits: 4, yield: 1, item: 'elemental_shard' },
      berry: { hits: 2, yield: 2, item: 'berry' },
      herb: { hits: 1, yield: 2, item: 'herb' }
    })[kind] ?? { hits: 1, yield: 1, item: kind };
  }

  harvest(resource) {
    if (!resource || resource.remaining <= 0) return false;
    this.normalize(resource);
    const spec = this.spec(resource.kind);
    resource.hp = Math.max(0, resource.hp - 1);
    if (resource.hp > 0) {
      this.game.showMessage(`${this.name(resource.kind)}: ${resource.hp}/${resource.maxHp} before harvest.`, 2);
      this.game.saveSystem.markDirty();
      return true;
    }
    const inventory = this.game.exploration.inventory;
    inventory[spec.item] = (inventory[spec.item] ?? 0) + spec.yield;
    resource.remaining = 0;
    this.game.exploration.harvested.add(resource.id);
    this.game.exploration.gathered++;
    this.game.saveSystem.markDirty();
    this.game.showMessage(`Harvested ${spec.yield} ${this.name(spec.item)}.`, 3);
    return true;
  }

  update(dt) {
    for (const resource of this.game.resources) {
      if (resource.remaining === 0 && resource.regrowTimer !== undefined) {
        resource.regrowTimer = Math.max(0, resource.regrowTimer - dt);
        if (resource.regrowTimer === 0) {
          const spec = this.spec(resource.kind);
          resource.remaining = 1;
          resource.hp = spec.hits;
          resource.maxHp = spec.hits;
          this.game.saveSystem.markDirty();
        }
      }
    }
  }

  restore(resource) {
    if (this.game.exploration.harvested.has(resource.id)) {
      resource.remaining = 0;
      resource.hp = 0;
      resource.maxHp = this.spec(resource.kind).hits;
      return;
    }
    const spec = this.spec(resource.kind);
    resource.hp = spec.hits;
    resource.maxHp = spec.hits;
  }

  name(kind) {
    return ({ wood: 'wood', ore: 'ore', crystal: 'crystal', berry: 'berries',
      herb: 'herbs', tree: 'tree', 'crystal_ore': 'crystal ore',
      'elemental-rock': 'elemental rock' })[kind] ?? kind.replace(/-/g, ' ');
  }
}
