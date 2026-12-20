import { OpenWorldGame } from './OpenWorldGame.js';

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
  zoneName.textContent = game.map.region.name;
  coordinates.textContent = `${Math.floor(game.player.x / tileSize)}, ${Math.floor(game.player.y / tileSize)}`;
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
    window.__PIXEL_WORLD__ = game;
    let active = false;
    let paused = false;
    let previousTime = 0;
    let elapsed = 0;
    let frameCount = 0;
    let hudElapsed = 0;
    resizeCanvas(game);
    bindTouchControls(game);
    document.querySelector('#help-button').addEventListener('click', () => { help.hidden = !help.hidden; });
    document.querySelector('#close-help').addEventListener('click', () => { help.hidden = true; });
    beginButton.addEventListener('click', () => {
      active = true;
      paused = false;
      welcome.hidden = true;
      status.textContent = 'Your journey begins here';
      game.attachInput(window);
      canvas.focus?.();
    });
    window.addEventListener('keydown', (event) => {
      if (event.code !== 'Escape') return;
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
