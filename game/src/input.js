// input.js — keyboard and mouse controls. WASD/arrows pitch and roll, Shift/Ctrl
// (or +/-) throttle, Space airbrake, mouse held off-centre also steers. Menu keys are
// reported as one-shot events so the state machine stays in main.js.

export class Input {
  constructor(canvas) {
    this.keys = new Set();
    this.mouse = { down: false, x: 0, y: 0 };
    this.events = [];
    window.addEventListener('keydown', (e) => {
      const k = e.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
      if (!e.repeat) this.events.push(k);
      this.keys.add(k);
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase()));
    canvas.addEventListener('mousedown', (e) => {
      this.mouse.down = true;
      this.mouse.x = e.clientX; this.mouse.y = e.clientY;
      this.events.push('mousedown');
    });
    window.addEventListener('mouseup', () => { this.mouse.down = false; });
    window.addEventListener('mousemove', (e) => {
      this.mouse.x = e.clientX; this.mouse.y = e.clientY;
    });
    canvas.addEventListener('click', (e) => {
      this.events.push({ click: true, x: e.clientX, y: e.clientY });
    });
  }

  // Drain one-shot events (key names and click objects) since last frame.
  takeEvents() {
    const out = this.events;
    this.events = [];
    return out;
  }

  // Continuous flight controls for this frame.
  flightControls(canvasWidth, canvasHeight) {
    const k = this.keys;
    let pitch = 0, roll = 0, throttleDelta = 0;
    if (k.has('w') || k.has('arrowup')) pitch += 1;
    if (k.has('s') || k.has('arrowdown')) pitch -= 1;
    if (k.has('a') || k.has('arrowleft')) roll -= 1;
    if (k.has('d') || k.has('arrowright')) roll += 1;
    if (k.has('shift') || k.has('+') || k.has('=')) throttleDelta += 1;
    if (k.has('control') || k.has('-') || k.has('_')) throttleDelta -= 1;
    if (this.mouse.down) {
      const dx = (this.mouse.x / canvasWidth - 0.5) * 2;
      const dy = (this.mouse.y / canvasHeight - 0.5) * 2;
      if (Math.abs(dx) > 0.08) roll += Math.max(-1, Math.min(1, dx * 1.5));
      if (Math.abs(dy) > 0.08) pitch += Math.max(-1, Math.min(1, -dy * 1.5));
    }
    return {
      pitch: Math.max(-1, Math.min(1, pitch)),
      roll: Math.max(-1, Math.min(1, roll)),
      throttleDelta,
      brake: k.has(' '),
    };
  }
}
