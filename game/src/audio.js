// audio.js — procedural sound, no files: engine hum tied to throttle, wind tied to
// speed, and a glider variometer that beeps faster and higher the stronger the thermal
// lift. Starts on first input (browser autoplay rules), silent before that.

export class FlightAudio {
  constructor() {
    this.ctx = null;
    this.beepTimer = 0;
  }

  ensureStarted() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    const ctx = this.ctx;
    this.master = ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(ctx.destination);

    // Engine: two detuned saws through a lowpass, pitch follows throttle.
    this.engineOsc = ctx.createOscillator();
    this.engineOsc.type = 'sawtooth';
    this.engineOsc2 = ctx.createOscillator();
    this.engineOsc2.type = 'square';
    this.engineFilter = ctx.createBiquadFilter();
    this.engineFilter.type = 'lowpass';
    this.engineFilter.frequency.value = 420;
    this.engineGain = ctx.createGain();
    this.engineGain.gain.value = 0;
    this.engineOsc.connect(this.engineFilter);
    this.engineOsc2.connect(this.engineFilter);
    this.engineFilter.connect(this.engineGain);
    this.engineGain.connect(this.master);
    this.engineOsc.start();
    this.engineOsc2.start();

    // Wind: filtered noise, gain follows airspeed.
    const noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    this.windSource = ctx.createBufferSource();
    this.windSource.buffer = noise;
    this.windSource.loop = true;
    this.windFilter = ctx.createBiquadFilter();
    this.windFilter.type = 'bandpass';
    this.windFilter.frequency.value = 700;
    this.windGain = ctx.createGain();
    this.windGain.gain.value = 0;
    this.windSource.connect(this.windFilter);
    this.windFilter.connect(this.windGain);
    this.windGain.connect(this.master);
    this.windSource.start();
  }

  // Called every frame with the flight state; dt in seconds.
  update(flight, dt) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const engineOn = flight.fuel > 0 && !flight.crashed && !flight.landed;
    const rpm = engineOn ? 55 + flight.throttle * 95 : 0;
    this.engineOsc.frequency.setTargetAtTime(Math.max(rpm, 1), t, 0.08);
    this.engineOsc2.frequency.setTargetAtTime(Math.max(rpm * 1.5, 1), t, 0.08);
    this.engineGain.gain.setTargetAtTime(engineOn ? 0.05 + flight.throttle * 0.075 : 0, t, 0.1);
    this.windGain.gain.setTargetAtTime(Math.min(0.16, flight.speed / 620), t, 0.15);
    this.windFilter.frequency.setTargetAtTime(420 + flight.speed * 9, t, 0.2);

    // Variometer: classic glider audio. Lift beeps, sink groans low and slow.
    this.beepTimer -= dt;
    if (flight.inThermal && this.beepTimer <= 0) {
      const lift = flight.thermalLift;
      this.tone(620 + lift * 130, 0.09, 0.16);
      this.beepTimer = Math.max(0.14, 0.62 - lift * 0.075);
    } else if (flight.stalled && this.beepTimer <= 0) {
      this.tone(233, 0.16, 0.2);
      this.beepTimer = 0.34;
    }
  }

  tone(freq, seconds, volume) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(volume, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + seconds);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start();
    osc.stop(ctx.currentTime + seconds + 0.02);
  }

  ringChime() { this.tone(880, 0.14, 0.2); setTimeout(() => this.tone(1318, 0.2, 0.18), 90); }
  touchdown() { this.tone(98, 0.3, 0.3); }
  crash() { this.tone(64, 0.7, 0.4); this.tone(47, 0.9, 0.35); }
}
