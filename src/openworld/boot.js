import { OpenWorldGame } from './OpenWorldGame.js';
import { CharacterCreation } from './ui/CharacterCreation.js';

const canvas = document.querySelector('#world-canvas');
const ctx = canvas?.getContext('2d', { alpha: false, desynchronized: true });
const welcome = document.querySelector('#welcome-panel');
const help = document.querySelector('#controls-panel');
const interactionHint = document.querySelector('#interaction-hint');
const toast = document.querySelector('#message-toast');
const status = document.querySelector('#world-status');
const zoneName = document.querySelector('#zone-name');
const coordinates = document.querySelector('#world-coordinates');
const fpsCounter = document.querySelector('#fps-counter');
const beginButton = document.querySelector('#begin-button');
const characterCreatePanel = document.querySelector('#character-create-panel');
const inventoryPanel = document.querySelector('#inventory-panel');
const inventoryProfile = document.querySelector('#inventory-profile');
const inventoryItems = document.querySelector('#inventory-items');

if (!canvas || !ctx) throw new Error('Pixel World requires a Canvas 2D context.');

async function loadAssets() {
  const response = await fetch('./assets/openworld_manifest.json');
  if (!response.ok) throw new Error(`Could not load open-world asset manifest (${response.status}).`);
  const manifest = await response.json();
  const records = new Map();
  await Promise.all(manifest.assets.map(async (entry) => {
    const [image, metadataResponse] = await Promise.all([
      loadImage(entry.src),
      fetch(entry.metadata)
    ]);
    if (!metadataResponse.ok) throw new Error(`Could not load metadata for ${entry.id}.`);
    const metadata = await metadataResponse.json();
    if (!metadata.frameWidth || !metadata.frameHeight ||
        image.width < metadata.frameWidth || image.height < metadata.frameHeight) {
      throw new Error(`Invalid frame metadata for ${entry.id}.`);
    }
    records.set(entry.id, { image, metadata });
  }));
  return { assets: records };
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error(`Could not load game asset: ${src}`));
    image.src = src;
  });
}

function resizeCanvas(game) {
  const width = Math.max(320, Math.round(canvas.clientWidth));
  const height = Math.max(240, Math.round(canvas.clientHeight));
  if (canvas.width === width && canvas.height === height) return;
  canvas.width = width;
  canvas.height = height;
  game?.render(ctx);
}

function showMessage(message) {
  toast.textContent = message;
  toast.classList.add('is-visible');
  clearTimeout(showMessage.timer);
  showMessage.timer = setTimeout(() => toast.classList.remove('is-visible'), 2800);
}

function renderInventory(game) {
  if (!inventoryPanel || !inventoryProfile || !inventoryItems) return;
  const profile = game.savedState?.player ?? game.player.profile ?? {};
  inventoryProfile.innerHTML =
    `<strong>${profile.name || 'Lữ khách'}</strong>` +
    `<small>${profile.classId || 'knight'} · ${profile.primaryElement || 'FIRE'}</small>` +
    `<small>${profile.gender === 'female' ? 'Nữ' : 'Nam'} · ${profile.appearanceId || 'trail'}</small>`;
  const items = game.exploration?.inventory ?? {};
  const entries = Object.entries(items);
  inventoryItems.innerHTML = entries.length
    ? entries.map(([name, count]) =>
      `<div class="inventory-item"><span>${name.replace(/-/g, ' ')}</span><strong>${count}</strong></div>`
    ).join('')
    : '<div class="inventory-item"><span>Chưa có vật phẩm</span><strong>0</strong></div>';
}

function toggleInventory(game) {
  if (!inventoryPanel) return;
  inventoryPanel.hidden = !inventoryPanel.hidden;
  if (!inventoryPanel.hidden) renderInventory(game);
}

function bindTouchControls(game) {
  const keyForDirection = { up: 'KeyW', down: 'KeyS', left: 'KeyA', right: 'KeyD' };
  document.querySelectorAll('[data-move]').forEach((button) => {
    const key = keyForDirection[button.dataset.move];
    const release = (event) => {
      if (event.pointerId !== undefined && button.hasPointerCapture?.(event.pointerId)) {
        button.releasePointerCapture(event.pointerId);
      }
      game.setKey(key, false);
      button.classList.remove('is-active');
    };
    button.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      game.setKey(key, true);
      button.classList.add('is-active');
      button.setPointerCapture?.(event.pointerId);
    });
    button.addEventListener('pointerup', release);
    button.addEventListener('pointercancel', release);
    button.addEventListener('lostpointercapture', release);
  });

  const joystick = document.querySelector('#touch-joystick');
  const thumb = document.querySelector('#touch-joystick-thumb');
  let joystickPointer = null;
  const updateJoystick = (event) => {
    const rect = joystick.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;
    const maxTravel = rect.width * 0.31;
    let dx = (event.clientX - centerX) / maxTravel;
    let dy = (event.clientY - centerY) / maxTravel;
    const magnitude = Math.hypot(dx, dy);
    if (magnitude > 1) {
      dx /= magnitude;
      dy /= magnitude;
    }
    const deadZone = 0.16;
    const outputMagnitude = magnitude > deadZone
      ? (Math.min(1, magnitude) - deadZone) / (1 - deadZone)
      : 0;
    const directionX = magnitude > 0 ? dx / magnitude : 0;
    const directionY = magnitude > 0 ? dy / magnitude : 0;
    game.input.setTouchVector(directionX * outputMagnitude, directionY * outputMagnitude);
    thumb.style.transform = `translate(${Math.round(dx * maxTravel)}px, ${Math.round(dy * maxTravel)}px)`;
  };
  if (joystick) {
    const releaseJoystick = (event) => {
      if (joystickPointer !== event.pointerId) return;
      joystickPointer = null;
      game.input.setTouchVector(0, 0);
      thumb.style.transform = 'translate(0px, 0px)';
      if (joystick.hasPointerCapture?.(event.pointerId)) joystick.releasePointerCapture(event.pointerId);
    };
    joystick.addEventListener('pointerdown', (event) => {
      event.preventDefault?.();
      if (joystickPointer !== null) return;
      joystickPointer = event.pointerId;
      joystick.setPointerCapture?.(event.pointerId);
      updateJoystick(event);
    });
    joystick.addEventListener('pointermove', (event) => {
      if (joystickPointer === event.pointerId) updateJoystick(event);
    });
    joystick.addEventListener('pointerup', releaseJoystick);
    joystick.addEventListener('pointercancel', releaseJoystick);
    joystick.addEventListener('lostpointercapture', releaseJoystick);
  }

  document.querySelectorAll('[data-touch-action]').forEach((button) => {
    const code = button.dataset.touchAction;
    const release = (event) => {
      if (code !== 'KeyI') game.setKey(code, false);
      button.classList.remove('is-active');
    };
    button.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      if (code === 'KeyI') {
        toggleInventory(game);
      } else {
        game.setKey(code, true);
      }
      button.classList.add('is-active');
      button.setPointerCapture?.(event.pointerId);
    });
    button.addEventListener('pointerup', release);
    button.addEventListener('pointercancel', release);
    button.addEventListener('lostpointercapture', release);
  });

  const action = document.querySelector('#touch-interact');
  const actionKey = () => game.getPrompt().startsWith('F ·') ? 'KeyF' : 'KeyE';
  let activeKey = 'KeyE';
  action.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    activeKey = actionKey();
    game.setKey(activeKey, true);
    action.setPointerCapture?.(event.pointerId);
  });
  const releaseAction = (event) => {
    game.setKey(activeKey, false);
    if (event.pointerId !== undefined && action.hasPointerCapture?.(event.pointerId)) {
      action.releasePointerCapture(event.pointerId);
    }
  };
  action.addEventListener('pointerup', releaseAction);
  action.addEventListener('pointercancel', releaseAction);
  action.addEventListener('lostpointercapture', releaseAction);
}

function updateHud(game) {
  const tileSize = game.map.tileSize;
  const tx = Math.floor(game.player.x / tileSize);
  const ty = Math.floor(game.player.y / tileSize);
  const zone = game.map.getZoneAt?.(tx, ty);
  zoneName.textContent = zone?.name || game.map.region.name;
  coordinates.textContent = `${tx}, ${ty}`;
  const prompt = game.getPrompt();
  interactionHint.hidden = !prompt;
  document.querySelector('#interaction-label').textContent = prompt.replace(/^[EF] · /, '');
  status.textContent = `${game.exploration.visitedRegions.size} regions discovered`;
}

function showStartupError(error) {
  const panel = document.createElement('section');
  panel.className = 'welcome-panel startup-error';
  panel.setAttribute('role', 'alert');
  panel.innerHTML = '<p class="eyebrow">WORLD COULD NOT START</p><h1>Something went wrong.</h1><p class="welcome-copy"></p>';
  panel.querySelector('.welcome-copy').textContent = error.message;
  document.querySelector('#game-shell').append(panel);
  console.error('[Pixel World]', error);
}

async function start() {
  try {
    const assets = await loadAssets();
    const game = new OpenWorldGame({
      canvas,
      assets,
      playerAssetId: 'player.obliqueWayfarer',
      onMessage: showMessage
    });
    const savedProfile = game.savedState?.player ?? null;
    if (savedProfile?.creationComplete && savedProfile.assetId) {
      game.setPlayerProfile(savedProfile);
      game._validateActiveAssets();
    }
    window.__PIXEL_WORLD__ = game;
    let active = false;
    let paused = false;
    let previousTime = 0;
    let elapsed = 0;
    let frameCount = 0;
    let hudElapsed = 0;
    resizeCanvas(game);
    bindTouchControls(game);
    const characterCreation = new CharacterCreation({
      root: characterCreatePanel,
      game,
      onComplete: (profile) => {
        if (!game.setPlayerProfile(profile)) return;
        game._validateActiveAssets();
        welcome.hidden = false;
        beginButton.innerHTML = 'Enter the world <span aria-hidden="true">→</span>';
        showMessage(`Character created: ${profile.name}.`, 3);
      }
    });
    document.querySelector('#help-button').addEventListener('click', () => { help.hidden = !help.hidden; });
    document.querySelector('#close-help').addEventListener('click', () => { help.hidden = true; });
    document.querySelector('#close-inventory')?.addEventListener('click', () => {
      inventoryPanel.hidden = true;
    });
    beginButton.addEventListener('click', () => {
      if (!game.savedState?.player?.creationComplete) {
        welcome.hidden = true;
        characterCreation.open(game.savedState?.player);
        return;
      }
      active = true;
      paused = false;
      welcome.hidden = true;
      status.textContent = 'Your journey begins here';
      game.attachInput(window);
      canvas.focus?.();
    });
    window.addEventListener('keydown', (event) => {
      if (event.code === 'KeyI') {
        event.preventDefault();
        toggleInventory(game);
        return;
      }
      if (event.code !== 'Escape') return;
      if (!characterCreatePanel.hidden) {
        characterCreatePanel.hidden = true;
        welcome.hidden = false;
        return;
      }
      if (help.hidden === false) {
        help.hidden = true;
        return;
      }
      paused = !paused;
      welcome.hidden = !paused;
      beginButton.innerHTML = paused ? 'Resume exploring <span aria-hidden="true">→</span>' : 'Enter the world <span aria-hidden="true">→</span>';
      if (paused) {
        game.detachInput();
        status.textContent = 'Journey paused';
      } else {
        game.attachInput(window);
        status.textContent = 'Your journey continues';
      }
    });
    window.addEventListener('resize', () => resizeCanvas(game), { passive: true });
    const renderFrame = (now) => {
      const dt = previousTime ? Math.min((now - previousTime) / 1000, 0.05) : 0;
      previousTime = now;
      if (active && !paused) game.update(dt);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      game.render(ctx);
      elapsed += dt;
      hudElapsed += dt;
      frameCount++;
      if (elapsed >= 1) {
        fpsCounter.textContent = `${Math.round(frameCount / elapsed)} FPS`;
        elapsed = 0;
        frameCount = 0;
      }
      if (hudElapsed >= 0.15) {
        updateHud(game);
        hudElapsed = 0;
      }
      requestAnimationFrame(renderFrame);
    };
    window.addEventListener('pagehide', () => game.dispose(), { once: true });
    requestAnimationFrame(renderFrame);
  } catch (error) {
    showStartupError(error);
  }
}

start();
