import { CHARACTER_CREATION_OPTIONS, getCharacterAssetId } from '../data/CharacterCreationCatalog.js';
import { getCharacterByClass } from '../../data/CharacterCatalog.js';

export class CharacterCreation {
  constructor({ root, game, onComplete }) {
    if (!root) throw new Error('CharacterCreation requires a root element.');
    this.root = root;
    this.game = game;
    this.onComplete = onComplete;
    this.state = {
      name: '',
      gender: 'male',
      appearanceId: 'trail',
      outfitId: 'traveler',
      primaryElement: 'FIRE',
      classId: 'knight'
    };
    this.root.addEventListener('click', (event) => this._handleClick(event));
    this.root.addEventListener('input', (event) => this._handleInput(event));
  }

  open(profile = {}) {
    this.state = {
      name: typeof profile.name === 'string' ? profile.name : '',
      gender: profile.gender === 'female' ? 'female' : 'male',
      appearanceId: profile.appearanceId || 'trail',
      outfitId: profile.outfitId || 'traveler',
      primaryElement: ['FIRE', 'WATER', 'EARTH', 'WIND'].includes(profile.primaryElement)
        ? profile.primaryElement : 'FIRE',
      classId: profile.classId || 'knight'
    };
    this.root.hidden = false;
    this.render();
  }

  close() {
    this.root.hidden = true;
  }

  render() {
    this.root.innerHTML = this._markup();
    const canvas = this.root.querySelector('[data-character-preview]');
    this.canvas = canvas;
    canvas.width = 220;
    canvas.height = 150;
    this.ctx = canvas.getContext?.('2d') ?? null;
    this.root.querySelector('[data-character-name]').value = this.state.name;
    for (const button of this.root.querySelectorAll('[data-choice]')) {
      const { choice, value } = button.dataset;
      button.classList.toggle('is-selected', this.state[choice] === value);
      button.setAttribute('aria-pressed', String(this.state[choice] === value));
    }
    this.root.querySelector('[data-preview-name]').textContent =
      this.state.name.trim() || 'Lữ khách';
    this.root.querySelector('[data-preview-element]').textContent =
      CHARACTER_CREATION_OPTIONS.elements.find((item) => item.id === this.state.primaryElement)?.name || 'Hỏa';
    this._drawPreview();
  }

  _markup() {
    const choiceButtons = (choice, choices) => choices.map((item) =>
      `<button type="button" class="character-choice" data-choice="${choice}"
        data-value="${item.id}" aria-pressed="false">
        <span>${item.name}</span>${item.description ? `<small>${item.description}</small>` : ''}
      </button>`
    ).join('');
    return `
      <div class="character-create-frame">
        <header class="character-create-header">
          <div><p class="eyebrow">TẠO LỮ KHÁCH</p><h2>Chọn hình tượng</h2></div>
          <span class="character-create-step">01 / 02</span>
        </header>
        <div class="character-create-grid">
          <aside class="character-preview-card">
            <canvas data-character-preview aria-label="Xem trước nhân vật"></canvas>
            <strong data-preview-name>Lữ khách</strong>
            <span data-preview-element>Hỏa</span>
          </aside>
          <div class="character-options">
            <label class="character-name-field">
              <span>TÊN NHÂN VẬT</span>
              <input data-character-name maxlength="24" autocomplete="nickname"
                placeholder="Nhập tên..." value="">
            </label>
            <fieldset>
              <legend>GIỚI TÍNH</legend>
              <div class="choice-row">${choiceButtons('gender', CHARACTER_CREATION_OPTIONS.genders)}</div>
            </fieldset>
            <fieldset>
              <legend>NGUYÊN TỐ</legend>
              <div class="choice-row">${choiceButtons('primaryElement', CHARACTER_CREATION_OPTIONS.elements)}</div>
            </fieldset>
            <fieldset>
              <legend>LỚP NHÂN VẬT</legend>
              <div class="choice-row">${choiceButtons('classId', CHARACTER_CREATION_OPTIONS.classes)}</div>
            </fieldset>
            <fieldset>
              <legend>NGOẠI HÌNH</legend>
              <div class="choice-row">${choiceButtons('appearanceId', CHARACTER_CREATION_OPTIONS.appearances)}</div>
            </fieldset>
            <fieldset>
              <legend>TRANG PHỤC</legend>
              <div class="choice-row">${choiceButtons('outfitId', CHARACTER_CREATION_OPTIONS.outfits)}</div>
            </fieldset>
          </div>
        </div>
        <button type="button" class="begin-button character-create-button" data-create-character>
          Bắt đầu hành trình <span aria-hidden="true">→</span>
        </button>
      </div>`;
  }

  _handleInput(event) {
    if (event.target.matches('[data-character-name]')) {
      this.state.name = event.target.value.slice(0, 24);
      this.render();
    }
  }

  _handleClick(event) {
    const button = event.target.closest('[data-choice], [data-create-character]');
    if (!button || !this.root.contains(button)) return;
    if (button.hasAttribute('data-create-character')) {
      const name = this.state.name.trim();
      if (!name) {
        const input = this.root.querySelector('[data-character-name]');
        input.classList.add('is-invalid');
        input.focus();
        return;
      }
      const character = getCharacterByClass(this.state.classId);
      const profile = {
        name,
        characterId: character.id,
        classId: this.state.classId,
        gender: this.state.gender,
        appearanceId: this.state.appearanceId,
        outfitId: this.state.outfitId,
        primaryElement: this.state.primaryElement,
        assetId: getCharacterAssetId(this.state.primaryElement, this.state.gender),
        equipment: { ...character.equipment },
        creationComplete: true
      };
      this.onComplete?.(profile);
      this.close();
      return;
    }
    const choice = button.dataset.choice;
    const value = button.dataset.value;
    if (choice === 'gender') this.state.gender = value;
    if (choice === 'appearanceId') this.state.appearanceId = value;
    if (choice === 'outfitId') this.state.outfitId = value;
    if (choice === 'primaryElement') this.state.primaryElement = value;
    if (choice === 'classId') this.state.classId = value;
    this.render();
  }

  _drawPreview() {
    if (!this.ctx) return;
    const assetId = getCharacterAssetId(this.state.primaryElement, this.state.gender);
    const asset = this.game.assets.get(assetId);
    const canvas = this.root.querySelector('[data-character-preview]');
    if (!canvas) return;
    const width = canvas.width;
    const height = canvas.height;
    this.ctx.clearRect(0, 0, width, height);
    this.ctx.fillStyle = 'rgba(18, 31, 23, 0.96)';
    this.ctx.fillRect(0, 0, width, height);
    this.ctx.imageSmoothingEnabled = false;
    if (asset?.image) {
      const metadata = asset.metadata;
      const frameWidth = metadata.frameWidth;
      const frameHeight = metadata.frameHeight;
      const frame = metadata.animations?.idle_down?.frames?.[0] ?? 0;
      const columns = metadata.columns || Math.max(1, Math.floor((asset.image.naturalWidth || asset.image.width || frameWidth) / frameWidth));
      this.ctx.drawImage(
        asset.image,
        (frame % columns) * frameWidth,
        Math.floor(frame / columns) * frameHeight,
        frameWidth,
        frameHeight,
        Math.round(width / 2 - 48),
        Math.round(height - 96),
        96,
        128
      );
    }
  }
}
