// terrain.js — the island: a heightfield with a canyon, a coast, snow peaks and one runway.
// One analytic height function drives both the rendered mesh and collision, so what you
// see is exactly what you can hit. World units are metres; x east, z north, y up.

export const WORLD = {
  size: 9000,            // island spans -4500..4500 in x and z
  seaLevel: 0,
  runway: { x: -2600, z: -1500, heading: 0.35, length: 900, width: 46 },
};

// Small deterministic hash noise so the island is the same on every load.
function hashNoise(ix, iz) {
  let h = (ix * 374761393 + iz * 668265263) | 0;
  h = (h ^ (h >> 13)) | 0;
  h = Math.imul(h, 1274126177);
  return ((h ^ (h >> 16)) >>> 0) / 4294967295;
}

function smoothNoise(x, z, scale) {
  const gx = x / scale, gz = z / scale;
  const ix = Math.floor(gx), iz = Math.floor(gz);
  const fx = gx - ix, fz = gz - iz;
  const sx = fx * fx * (3 - 2 * fx), sz = fz * fz * (3 - 2 * fz);
  const a = hashNoise(ix, iz), b = hashNoise(ix + 1, iz);
  const c = hashNoise(ix, iz + 1), d = hashNoise(ix + 1, iz + 1);
  return a + (b - a) * sx + (c - a) * sz + (a - b - c + d) * sx * sz;
}

function ridge(x, z, scale) {
  const n = smoothNoise(x, z, scale);
  return 1 - Math.abs(2 * n - 1); // sharp crests for mountain ranges
}

// The canyon: a winding carved channel running south-west to north-east.
export function canyonCenterX(z) {
  return 900 * Math.sin(z / 2100) + 500 * Math.sin(z / 760 + 1.7) + 300;
}

// Height of the ground at (x, z) in metres. Sea floor sits below 0.
export function groundHeight(x, z) {
  const distFromCenter = Math.hypot(x, z * 0.92);
  const islandFalloff = Math.max(0, 1 - Math.pow(distFromCenter / 4400, 2.4));
  let h = -60 + islandFalloff * 260;
  // Eastern snow range and a western hill country.
  const eastRange = Math.max(0, (x - 400) / 2600);
  h += Math.pow(eastRange, 1.6) * 1150 * (0.45 + 0.75 * ridge(x, z, 1500));
  h += Math.max(0, (-x - 1400) / 2400) * 300 * (0.4 + 0.8 * smoothNoise(x, z, 1100)) * islandFalloff;
  h += 190 * smoothNoise(x, z, 640) * islandFalloff;
  h += 46 * smoothNoise(x + 9000, z - 4000, 210) * islandFalloff;
  // Carve the canyon through the middle of the island.
  const canyonDist = Math.abs(x - canyonCenterX(z));
  const canyonDepth = 520 * Math.exp(-Math.pow(canyonDist / 330, 2));
  const canyonMask = Math.max(0, 1 - Math.abs(z) / 4300);
  h -= canyonDepth * canyonMask * Math.min(1, islandFalloff * 2.2);
  // Flatten a shelf for the airfield on the south-west coast.
  const r = WORLD.runway;
  const dx = x - r.x, dz = z - r.z;
  const along = dx * Math.sin(r.heading) + dz * Math.cos(r.heading);
  const across = dx * Math.cos(r.heading) - dz * Math.sin(r.heading);
  const shelf = Math.exp(-Math.pow(across / 560, 2)) * Math.exp(-Math.pow(along / 1500, 2));
  h = h * (1 - shelf * 0.96) + 14 * shelf * 0.96;
  return h;
}

// Surface colour by height and slope, tinted per time-of-day palette.
export function surfaceColor(height, slope, palette) {
  if (height < 3) return palette.sand;
  if (height < 150) return palette.grassLow;
  if (height < 430) return slope > 0.85 ? palette.rock : palette.grassHigh;
  if (height < 760) return slope > 0.7 ? palette.rock : palette.pine;
  if (height < 1020) return slope > 0.45 ? palette.rockHigh : palette.pine;
  return palette.snow;
}

// Thermal columns: sun-warmed air rising off rock faces and the canyon floor.
// Each has a centre, radius, top and peak lift in m/s. This is the signature system:
// fuel is scarce, so climbing for free in a thermal is how sorties are won.
export const THERMALS = [
  { x: 350, z: -600, radius: 260, top: 1500, lift: 5.2, name: 'Canyon Mouth' },
  { x: 1150, z: 500, radius: 300, top: 1750, lift: 6.1, name: 'Redwall' },
  { x: 2100, z: 1400, radius: 340, top: 2100, lift: 6.8, name: 'Snowline' },
  { x: -300, z: 1500, radius: 280, top: 1600, lift: 5.6, name: 'Pine Shelf' },
  { x: -1700, z: 300, radius: 300, top: 1450, lift: 4.9, name: 'Harbour Lift' },
  { x: -900, z: -2300, radius: 260, top: 1300, lift: 4.6, name: 'South Beach' },
  { x: 600, z: 2700, radius: 320, top: 1900, lift: 6.4, name: 'North Gate' },
  { x: 2600, z: -900, radius: 300, top: 1850, lift: 5.9, name: 'East Face' },
];

// Lift (m/s) the air gives the aircraft at a point, 0 outside every column.
// Strongest at the core, fading with height toward the column top.
export function thermalLiftAt(x, y, z) {
  let best = 0, bestThermal = null;
  for (const t of THERMALS) {
    if (y > t.top) continue;
    const d = Math.hypot(x - t.x, z - t.z);
    if (d > t.radius) continue;
    const core = Math.cos((d / t.radius) * Math.PI * 0.5);
    const heightFade = 1 - Math.max(0, (y - t.top * 0.55) / (t.top * 0.45)) * 0.75;
    const lift = t.lift * core * core * heightFade;
    if (lift > best) { best = lift; bestThermal = t; }
  }
  return { lift: best, thermal: bestThermal };
}

// Named landmarks the HUD and mission briefings refer to.
export const LANDMARKS = [
  { name: 'Ridge Field', x: -2600, z: -1500 },
  { name: 'Canyon Mouth', x: 350, z: -600 },
  { name: 'Redwall', x: 1150, z: 500 },
  { name: 'Snowline Peak', x: 2400, z: 1500 },
  { name: 'Harbour Town', x: -2100, z: 700 },
  { name: 'North Gate', x: 600, z: 2700 },
];
