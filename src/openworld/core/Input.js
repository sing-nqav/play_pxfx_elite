const MOVEMENT_KEYS = new Map([
  ['ArrowUp', 'up'], ['KeyW', 'up'],
  ['ArrowDown', 'down'], ['KeyS', 'down'],
  ['ArrowLeft', 'left'], ['KeyA', 'left'],
  ['ArrowRight', 'right'], ['KeyD', 'right']
]);

export class Input {
  constructor() {
    this.keys = new Set();
    this.pressed = new Set();
    this.target = null;
    this.pointerTarget = null;
    this.pointer = null;
    this.touchVector = { x: 0, y: 0 };
    this.panPointer = null;
    this.panDelta = { x: 0, y: 0 };
    this.wheelDelta = 0;
    this._onKeyDown = (event) => {
      if (!this.keys.has(event.code)) this.pressed.add(event.code);
      this.keys.add(event.code);
      if (MOVEMENT_KEYS.has(event.code) || ['Space', 'KeyE', 'KeyF'].includes(event.code)) {
        event.preventDefault?.();
      }
    };
    this._onKeyUp = (event) => this.keys.delete(event.code);
    this._onBlur = () => this.clear();
    this._onPointerDown = (event) => {
      if (event.button === 1 || event.button === 2 || event.altKey) {
        this.panPointer = { id: event.pointerId, x: event.clientX, y: event.clientY };
        event.preventDefault?.();
        this.pointerTarget?.setPointerCapture?.(event.pointerId);
        return;
      }
      this.pointer = this._pointerVector(event);
      this.target?.setPointerCapture?.(event.pointerId);
    };
    this._onPointerMove = (event) => {
      if (this.panPointer?.id === event.pointerId) {
        this.panDelta.x += event.clientX - this.panPointer.x;
        this.panDelta.y += event.clientY - this.panPointer.y;
        this.panPointer.x = event.clientX;
        this.panPointer.y = event.clientY;
        return;
      }
      if (this.pointer) this.pointer = this._pointerVector(event);
    };
    this._onPointerUp = (event) => {
      this.pointer = null;
      if (!event || this.panPointer?.id === event.pointerId) this.panPointer = null;
    };
    this._onWheel = (event) => {
      this.wheelDelta += event.deltaY;
      event.preventDefault?.();
    };
  }

  attach(target = globalThis.window, pointerTarget = target) {
    if (this.target === target && this.pointerTarget === pointerTarget) return;
    this.detach();
    if (!target?.addEventListener) return;
    this.target = target;
    this.pointerTarget = pointerTarget?.addEventListener ? pointerTarget : target;
    target.addEventListener('keydown', this._onKeyDown);
    target.addEventListener('keyup', this._onKeyUp);
    target.addEventListener('blur', this._onBlur);
    this.pointerTarget.addEventListener('pointerdown', this._onPointerDown);
    this.pointerTarget.addEventListener('pointermove', this._onPointerMove);
    this.pointerTarget.addEventListener('pointerup', this._onPointerUp);
    this.pointerTarget.addEventListener('pointercancel', this._onPointerUp);
    this.pointerTarget.addEventListener('wheel', this._onWheel, { passive: false });
  }

  detach() {
    if (this.target?.removeEventListener) {
      this.target.removeEventListener('keydown', this._onKeyDown);
      this.target.removeEventListener('keyup', this._onKeyUp);
      this.target.removeEventListener('blur', this._onBlur);
    }
    if (this.pointerTarget?.removeEventListener) {
      this.pointerTarget.removeEventListener('pointerdown', this._onPointerDown);
      this.pointerTarget.removeEventListener('pointermove', this._onPointerMove);
      this.pointerTarget.removeEventListener('pointerup', this._onPointerUp);
      this.pointerTarget.removeEventListener('pointercancel', this._onPointerUp);
      this.pointerTarget.removeEventListener('wheel', this._onWheel);
    }
    this.target = null;
    this.pointerTarget = null;
    this.clear();
  }

  setKey(code, down) {
    if (down && !this.keys.has(code)) this.pressed.add(code);
    if (down) this.keys.add(code);
    else this.keys.delete(code);
  }

  setTouchVector(x, y) {
    this.touchVector = { x: Number.isFinite(x) ? x : 0, y: Number.isFinite(y) ? y : 0 };
  }

  movement() {
    let x = 0;
    let y = 0;
    for (const [code, direction] of MOVEMENT_KEYS) {
      if (!this.keys.has(code)) continue;
      if (direction === 'up') y--;
      if (direction === 'down') y++;
      if (direction === 'left') x--;
      if (direction === 'right') x++;
    }
    if (this.pointer) {
      x += this.pointer.x;
      y += this.pointer.y;
    }
    x += this.touchVector.x;
    y += this.touchVector.y;
    const length = Math.hypot(x, y);
    return length > 1 ? { x: x / length, y: y / length } : { x, y };
  }

  wasPressed(...codes) {
    const found = codes.some((code) => this.pressed.has(code));
    if (found) codes.forEach((code) => this.pressed.delete(code));
    return found;
  }

  consumeCameraPan() {
    const delta = this.panDelta;
    this.panDelta = { x: 0, y: 0 };
    return delta;
  }

  consumeWheel() {
    const delta = this.wheelDelta;
    this.wheelDelta = 0;
    return delta;
  }

  endFrame() {
    this.pressed.clear();
  }

  clear() {
    this.keys.clear();
    this.pressed.clear();
    this.pointer = null;
    this.touchVector = { x: 0, y: 0 };
    this.panPointer = null;
    this.panDelta = { x: 0, y: 0 };
    this.wheelDelta = 0;
  }

  _pointerVector(event) {
    const rect = this.pointerTarget?.getBoundingClientRect?.();
    if (!rect || !rect.width || !rect.height) return { x: 0, y: 0 };
    const dx = (event.clientX - rect.left - rect.width / 2) / (rect.width / 2);
    const dy = (event.clientY - rect.top - rect.height / 2) / (rect.height / 2);
    const length = Math.hypot(dx, dy);
    return length > 0.18 ? { x: dx / Math.max(1, length), y: dy / Math.max(1, length) } : { x: 0, y: 0 };
  }
}
