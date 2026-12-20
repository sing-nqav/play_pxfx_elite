const SAVE_KEY = 'openworld.exploration.v1';

function defaultStorage() {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

export class OfflineSave {
  constructor(storage = defaultStorage()) {
    this.storage = storage;
    this.dirty = false;
    this.elapsed = 0;
  }

  load() {
    try {
      const raw = this.storage?.getItem(SAVE_KEY);
      if (!raw) return null;
      const data = JSON.parse(raw);
      if (!data || data.version !== 1 || typeof data.region !== 'string') return null;
      return data;
    } catch {
      return null;
    }
  }

  markDirty() {
    this.dirty = true;
  }

  update(dt, snapshot) {
    if (!this.dirty) return;
    this.elapsed += dt;
    if (this.elapsed >= 8 && !this.flush(snapshot)) this.elapsed = 0;
  }

  flush(snapshot) {
    if (!this.dirty || !this.storage?.setItem) return false;
    try {
      this.storage.setItem(SAVE_KEY, JSON.stringify({ version: 1, ...snapshot }));
      this.dirty = false;
      this.elapsed = 0;
      return true;
    } catch {
      return false;
    }
  }
}
