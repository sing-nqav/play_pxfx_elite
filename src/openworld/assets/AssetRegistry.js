function lookup(assets, id) {
  if (!assets) return null;
  if (Array.isArray(assets)) return assets.find((record) => record?.id === id) ?? null;
  if (typeof assets.get === 'function') return assets.get(id) ?? null;
  if (assets.assets && typeof assets.assets.get === 'function') return assets.assets.get(id) ?? null;
  return assets[id] ?? assets.assets?.[id] ?? assets.images?.[id] ?? null;
}

export class AssetAdapter {
  constructor(assets = {}) {
    this.assets = Array.isArray(assets)
      ? { assets: Object.fromEntries(assets.filter((item) => item?.id).map((item) => [item.id, item])) }
      : assets;
  }

  get(id) {
    const record = lookup(this.assets, id);
    if (!record) return null;
    if (record.image || record.bitmap || record.source) {
      return {
        image: record.image ?? record.bitmap ?? record.source,
        metadata: record.metadata ?? record.meta ?? this.assets.metadata?.[id] ?? {}
      };
    }
    if (typeof record === 'object' && Number.isFinite(record.width) && Number.isFinite(record.height)) {
      return { image: record, metadata: this.assets.metadata?.[id] ?? {} };
    }
    return null;
  }

  draw(ctx, id, animation, direction, time, x, y, width, height) {
    const asset = this.get(id);
    if (!asset?.image || typeof ctx.drawImage !== 'function') return false;
    const metadata = asset.metadata ?? {};
    const frameWidth = metadata.frameWidth ?? asset.image.width;
    const frameHeight = metadata.frameHeight ?? asset.image.height;
    if (!frameWidth || !frameHeight) return false;
    const frame = this._frame(metadata, animation, direction, time);
    const columns = Math.max(1, Math.floor(asset.image.width / frameWidth));
    const sourceX = (frame % columns) * frameWidth;
    const sourceY = Math.floor(frame / columns) * frameHeight;
    ctx.drawImage(asset.image, sourceX, sourceY, frameWidth, frameHeight, x, y, width, height);
    return true;
  }

  _frame(metadata, animationName, direction, time) {
    const animations = metadata.animations ?? {};
    const animation = animations[`${animationName}_${direction}`]
      ?? animations[animationName]?.directions?.[direction]
      ?? metadata.directionalAnimations?.[animationName]?.[direction]
      ?? animations[animationName]
      ?? metadata.directions?.[direction]?.[animationName];
    if (!animation) return 0;
    const frames = Array.isArray(animation) ? animation : (animation.frames ?? []);
    if (!frames.length) return 0;
    const fps = typeof animation === 'object' ? (animation.fps ?? 5) : 5;
    const index = Math.floor(time * fps) % frames.length;
    return frames[index] ?? 0;
  }
}
