import {
  createDefaultWorldSave,
  LEGACY_SAVE_KEYS,
  migrateWorldSave,
  OPEN_WORLD_SAVE_KEY
} from './SaveMigration.js';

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
    this.warning = null;
  }

  load() {
    if (!this.storage?.getItem) return createDefaultWorldSave();
    for (const key of [OPEN_WORLD_SAVE_KEY, ...LEGACY_SAVE_KEYS]) {
      let raw;
      try {
        raw = this.storage.getItem(key);
      } catch (error) {
        this._warn('Local save could not be read.', error);
        return createDefaultWorldSave();
      }
      if (!raw) continue;
      try {
        const data = migrateWorldSave(JSON.parse(raw));
        if (key !== OPEN_WORLD_SAVE_KEY || data.version !== JSON.parse(raw).version) {
          this._writeMigrated(data);
        }
        return data;
      } catch (error) {
        this._warn(`Save at "${key}" could not be migrated; trying another saved format.`, error);
      }
    }
    return createDefaultWorldSave();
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
    if (!this.dirty) return false;
    if (!this.storage?.setItem) {
      this._warn('Local storage is unavailable; progress cannot be saved.');
      return false;
    }
    try {
      this.storage.setItem(OPEN_WORLD_SAVE_KEY, JSON.stringify({
        ...snapshot,
        version: 2
      }));
      this.dirty = false;
      this.elapsed = 0;
      this.warning = null;
      return true;
    } catch (error) {
      this._warn('Progress could not be saved to local storage.', error);
      return false;
    }
  }

  _writeMigrated(data) {
    try {
      this.storage.setItem(OPEN_WORLD_SAVE_KEY, JSON.stringify(data));
    } catch (error) {
      this.dirty = true;
      this._warn('Legacy progress was loaded but could not yet be copied to the current save format.', error);
    }
  }

  _warn(message, error = null) {
    this.warning = error ?? new Error(message);
    console.warn(`[OfflineSave] ${message}`, error ?? '');
  }
}
