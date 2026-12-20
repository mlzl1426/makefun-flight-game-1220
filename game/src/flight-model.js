// flight-model.js — a light prop plane with energy discipline: throttle burns scarce
// fuel, pitch trades speed for height, slow flight stalls, and thermals are free climb.
// Pure state + step function, no rendering, so the handling can be reasoned about alone.

import { groundHeight, thermalLiftAt, WORLD } from './terrain.js';

export const PLANE = {
  stallSpeed: 24,        // m/s indicated: below this the wing lets go
  maxSpeed: 92,
  cruiseThrottle: 0.62,
  fuelBurnPerSecond: 0.55, // at full throttle; thermals exist because this hurts
  maxRoll: 1.15,         // radians of bank
  maxPitch: 0.52,
};

export function newFlight(mission) {
  const s = mission.start;
  return {
    x: s.x, y: s.y, z: s.z,
    heading: s.heading, pitch: 0, roll: 0,
    speed: s.speed, throttle: PLANE.cruiseThrottle,
    fuel: mission.fuel, fuelMax: mission.fuel,
    damage: 0, verticalSpeed: 0,
    thermalLift: 0, thermalName: null, inThermal: false,
    stalled: false, onGround: false, crashed: false, landed: false,
    gateIndex: 0, gatesHit: 0, time: 0, bestAltitude: s.y,
    message: '', messageTime: 0, shake: 0,
  };
}

// controls: { pitch: -1..1 (pull up positive), roll: -1..1, throttleDelta, brake }
export function stepFlight(f, controls, mission, weather, dt) {
  if (f.crashed || f.landed) return f;
  f.time += dt;
  f.messageTime = Math.max(0, f.messageTime - dt);

  // Throttle and fuel: an empty tank means a glider, not a game over.
  f.throttle = clamp(f.throttle + controls.throttleDelta * dt * 0.55, 0, 1);
  const engineOn = f.fuel > 0;
  if (engineOn) f.fuel = Math.max(0, f.fuel - PLANE.fuelBurnPerSecond * f.throttle * dt);
  const thrust = engineOn ? f.throttle * 19 : 0;

  // Attitude: controls lose authority as speed bleeds off, which is the stall lesson.
  const authority = clamp(f.speed / 46, 0.25, 1.15);
  f.roll += (controls.roll * PLANE.maxRoll - f.roll) * Math.min(1, dt * 3.2 * authority);
  f.pitch += (controls.pitch * PLANE.maxPitch - f.pitch) * Math.min(1, dt * 2.6 * authority);
  if (f.stalled) f.pitch += (-0.38 - f.pitch) * Math.min(1, dt * 1.8); // nose drops

  // Turn rate from bank, tighter when slow and steep.
  f.heading += Math.tan(f.roll) * 9.81 / Math.max(18, f.speed) * dt;

  // Energy: thrust and gravity along the flight path fight drag.
  const drag = 0.0052 * f.speed * f.speed + Math.abs(f.roll) * 3.2;
  const gravityAlongPath = -Math.sin(f.pitch) * 9.81;
  f.speed = clamp(f.speed + (thrust - drag + gravityAlongPath) * dt, 8, PLANE.maxSpeed);
  f.stalled = f.speed < PLANE.stallSpeed && !f.onGround;

  // Vertical motion: climb from pitch, sink from the wing, lift from the thermal.
  const air = thermalLiftAt(f.x, f.y, f.z);
  f.thermalLift = air.lift;
  f.thermalName = air.thermal ? air.thermal.name : null;
  f.inThermal = air.lift > 0.7;
  const wingSink = f.stalled ? 9.5 : 1.15 + Math.abs(f.roll) * 1.6;
  const climb = Math.sin(f.pitch) * f.speed * (f.stalled ? 0.25 : 1);
  f.verticalSpeed = climb - wingSink + air.lift;

  // Wind pushes the airframe; turbulence shakes it in storm weather.
  const windX = weather.wind * 0.7, windZ = -weather.wind * 0.45;
  const turb = weather.turbulence;
  f.shake = turb > 0 ? Math.min(1, f.shake + dt * turb) : Math.max(0, f.shake - dt * 2);
  const gust = turb > 0 ? Math.sin(f.time * 7.3) * turb * 1.7 : 0;

  f.x += (Math.sin(f.heading) * Math.cos(f.pitch) * f.speed + windX) * dt;
  f.z += (Math.cos(f.heading) * Math.cos(f.pitch) * f.speed + windZ) * dt;
  f.y += (f.verticalSpeed + gust) * dt;
  f.bestAltitude = Math.max(f.bestAltitude, f.y);
  f.onGround = false;

  checkGates(f, mission);
  checkGround(f, dt);
  return f;
}

function checkGates(f, mission) {
  if (!mission.gates || f.gateIndex >= mission.gates.length) return;
  const g = mission.gates[f.gateIndex];
  const d = Math.hypot(f.x - g.x, f.y - g.y, f.z - g.z);
  if (d < g.radius) {
    f.gateIndex += 1;
    f.gatesHit += 1;
    f.message = f.gateIndex >= mission.gates.length
      ? 'ALL RINGS — LAND AT RIDGE FIELD'
      : `RING ${f.gatesHit}/${mission.gates.length} ✓`;
    f.messageTime = 2.6;
  }
}

// Ground contact reads as what it was: a landing on the strip, a rough arrival on
// flat ground, or a crash into slope, water or speed.
function checkGround(f, dt) {
  const ground = Math.max(groundHeight(f.x, f.z), 0);
  if (f.y > ground + 2.2) return;
  const r = WORLD.runway;
  const dx = f.x - r.x, dz = f.z - r.z;
  const along = dx * Math.sin(r.heading) + dz * Math.cos(r.heading);
  const across = dx * Math.cos(r.heading) - dz * Math.sin(r.heading);
  const onStrip = Math.abs(along) < r.length / 2 && Math.abs(across) < r.width / 2 + 14;
  const headingError = Math.abs(angleDiff(f.heading, r.heading));
  const gentle = f.verticalSpeed > -4.2 && Math.abs(f.roll) < 0.32;

  if (onStrip && gentle && headingError < 0.5 && f.speed < 58) {
    f.y = ground + 2.2;
    f.onGround = true;
    f.speed = Math.max(0, f.speed - dt * 14); // brakes and rolling drag
    f.pitch *= 0.8;
    if (f.speed < 3) {
      f.landed = true;
      f.message = 'TOUCHDOWN — ROLLED TO A STOP ✓';
      f.messageTime = 6;
    }
    return;
  }
  if (!onStrip && gentle && f.speed < 34 && ground > 2) {
    f.y = ground + 2.2;
    f.onGround = true;
    f.damage = Math.min(100, f.damage + dt * 9); // rough field tears at the gear
    f.speed = Math.max(0, f.speed - dt * 20);
    if (f.speed < 3) {
      f.landed = true;
      f.message = 'ROUGH-FIELD ARRIVAL — WALKED AWAY';
      f.messageTime = 6;
    }
    return;
  }
  f.crashed = true;
  f.damage = 100;
  f.y = ground + 1.5;
  f.message = ground <= 2 ? 'DITCHED IN THE SEA' : 'CRASHED INTO THE HILLSIDE';
  f.messageTime = 6;
}

// Objective state for the HUD and the debrief: what is done, what is next.
export function objectiveState(f, mission) {
  if (mission.kind === 'thermal') {
    const done = f.bestAltitude >= mission.targetAltitude;
    return {
      done: done && f.landed,
      headline: done ? 'ALTITUDE MADE — LAND AT RIDGE FIELD'
        : `RIDE A THERMAL TO ${mission.targetAltitude} m`,
      progress: Math.min(1, f.bestAltitude / mission.targetAltitude),
    };
  }
  const ringsDone = !mission.gates || f.gateIndex >= mission.gates.length;
  return {
    done: ringsDone && f.landed,
    headline: ringsDone ? 'LAND AT RIDGE FIELD'
      : `RING ${f.gateIndex + 1} OF ${mission.gates.length}`,
    progress: mission.gates ? f.gateIndex / mission.gates.length : 0,
  };
}

export function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

export function angleDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}
