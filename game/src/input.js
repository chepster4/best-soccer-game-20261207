// input.js — keyboard and mouse input for the soccer game.
// Tracks held keys, single-press edges, and canvas clicks in game coordinates.

export class GameInput {
  constructor(canvas) {
    this.canvas = canvas;
    this.heldKeys = new Set();
    this.pressedKeys = new Set();
    this.clickQueue = [];
    this.mouse = { x: 0, y: 0 };
    this.anyGesture = false;

    window.addEventListener('keydown', (event) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(event.key)) {
        event.preventDefault();
      }
      if (!event.repeat) this.pressedKeys.add(event.key.toLowerCase());
      this.heldKeys.add(event.key.toLowerCase());
      this.anyGesture = true;
    });
    window.addEventListener('keyup', (event) => {
      this.heldKeys.delete(event.key.toLowerCase());
    });
    canvas.addEventListener('pointerdown', (event) => {
      const rect = canvas.getBoundingClientRect();
      const scaleX = canvas.width / rect.width;
      const scaleY = canvas.height / rect.height;
      const x = (event.clientX - rect.left) * scaleX;
      const y = (event.clientY - rect.top) * scaleY;
      this.mouse.x = x;
      this.mouse.y = y;
      this.clickQueue.push({ x, y });
      this.anyGesture = true;
    });
    window.addEventListener('blur', () => {
      this.heldKeys.clear();
    });
  }

  // Movement vector from WASD or arrow keys, normalised.
  moveVector() {
    let x = 0;
    let y = 0;
    if (this.heldKeys.has('a') || this.heldKeys.has('arrowleft')) x -= 1;
    if (this.heldKeys.has('d') || this.heldKeys.has('arrowright')) x += 1;
    if (this.heldKeys.has('w') || this.heldKeys.has('arrowup')) y -= 1;
    if (this.heldKeys.has('s') || this.heldKeys.has('arrowdown')) y += 1;
    if (x !== 0 && y !== 0) {
      const length = Math.sqrt(2);
      x /= length;
      y /= length;
    }
    return { x, y };
  }

  sprintHeld() {
    return this.heldKeys.has('shift');
  }

  shootHeld() {
    return this.heldKeys.has('z') || this.heldKeys.has(' ');
  }

  passPressed() {
    return this.consumePress('x');
  }

  restartPressed() {
    return this.consumePress('r');
  }

  startPressed() {
    return this.consumePress('enter') || this.consumePress(' ');
  }

  consumePress(key) {
    if (this.pressedKeys.has(key)) {
      this.pressedKeys.delete(key);
      return true;
    }
    return false;
  }

  takeClicks() {
    const clicks = this.clickQueue;
    this.clickQueue = [];
    return clicks;
  }

  endFrame() {
    this.pressedKeys.clear();
  }
}
