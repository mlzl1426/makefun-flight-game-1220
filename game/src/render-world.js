// render-world.js — chase-camera 3D on a 2D canvas: projected heightfield island,
// sea, sky, gate rings, thermal spirals with circling birds, runway and weather.
// Painter's algorithm with near-plane clipping; flat-shaded low-poly style throughout.

import { groundHeight, surfaceColor, THERMALS, WORLD } from './terrain.js';
import { clamp } from './flight-model.js';

const FOV = 1.05; // radians, vertical-ish; focal length derives from canvas height

export function makeCamera(flight, time) {
  const back = 34, up = 10.5;
  const camPitch = flight.pitch * 0.55 - 0.1;
  const fx = Math.sin(flight.heading) * Math.cos(camPitch);
  const fy = Math.sin(camPitch);
  const fz = Math.cos(flight.heading) * Math.cos(camPitch);
  const shakeX = flight.shake > 0 ? Math.sin(time * 31) * flight.shake * 0.7 : 0;
  const shakeY = flight.shake > 0 ? Math.cos(time * 27) * flight.shake * 0.55 : 0;
  const pos = {
    x: flight.x - fx * back + shakeX,
    y: Math.max(flight.y - fy * back + up, groundHeight(flight.x, flight.z) + 7) + shakeY,
    z: flight.z - fz * back,
  };
  // Right and up from forward, rolled a little with the aircraft so banks feel real.
  let rx = fz, rz = -fx;
  const rl = Math.hypot(rx, rz) || 1; rx /= rl; rz /= rl;
  const roll = flight.roll * 0.42;
  const right = { x: rx * Math.cos(roll), y: Math.sin(roll), z: rz * Math.cos(roll) };
  const upv = { // up = forward × right
    x: fy * right.z - fz * right.y,
    y: fz * right.x - fx * right.z,
    z: fx * right.y - fy * right.x,
  };
  const ul = Math.hypot(upv.x, upv.y, upv.z) || 1;
  return {
    pos, forward: { x: fx, y: fy, z: fz }, right,
    up: { x: upv.x / ul, y: upv.y / ul, z: upv.z / ul },
  };
}

// Project a world point; returns screen x/y and depth, or null behind the camera.
export function project(cam, w, h, x, y, z) {
  const dx = x - cam.pos.x, dy = y - cam.pos.y, dz = z - cam.pos.z;
  const depth = dx * cam.forward.x + dy * cam.forward.y + dz * cam.forward.z;
  if (depth < 6) return null;
  const focal = (h * 0.5) / Math.tan(FOV / 2);
  const sx = w / 2 + ((dx * cam.right.x + dy * cam.right.y + dz * cam.right.z) * focal) / depth;
  const sy = h / 2 - ((dx * cam.up.x + dy * cam.up.y + dz * cam.up.z) * focal) / depth;
  return { x: sx, y: sy, depth };
}

function toCameraSpace(cam, x, y, z) {
  const dx = x - cam.pos.x, dy = y - cam.pos.y, dz = z - cam.pos.z;
  return {
    r: dx * cam.right.x + dy * cam.right.y + dz * cam.right.z,
    u: dx * cam.up.x + dy * cam.up.y + dz * cam.up.z,
    d: dx * cam.forward.x + dy * cam.forward.y + dz * cam.forward.z,
  };
}

// Clip a camera-space polygon against the near plane, then draw it filled.
function fillPolygon(ctx, cam, w, h, points, color) {
  const focal = (h * 0.5) / Math.tan(FOV / 2);
  let poly = points.map((p) => toCameraSpace(cam, p.x, p.y, p.z));
  const clipped = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length];
    if (a.d >= 7) clipped.push(a);
    if ((a.d >= 7) !== (b.d >= 7)) {
      const t = (7 - a.d) / (b.d - a.d);
      clipped.push({ r: a.r + (b.r - a.r) * t, u: a.u + (b.u - a.u) * t, d: 7 });
    }
  }
  if (clipped.length < 3) return;
  ctx.fillStyle = color;
  ctx.beginPath();
  clipped.forEach((p, i) => {
    const sx = w / 2 + (p.r * focal) / p.d;
    const sy = h / 2 - (p.u * focal) / p.d;
    if (i === 0) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy);
  });
  ctx.closePath();
  ctx.fill();
}

function shade(hex, factor, fogColor, fogAmount) {
  const n = parseInt(hex.slice(1), 16);
  let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  r = clamp(r * factor, 0, 255); g = clamp(g * factor, 0, 255); b = clamp(b * factor, 0, 255);
  if (fogAmount > 0) {
    const f = clamp(fogAmount, 0, 0.88);
    r += (fogColor[0] - r) * f; g += (fogColor[1] - g) * f; b += (fogColor[2] - b) * f;
  }
  return `rgb(${r | 0},${g | 0},${b | 0})`;
}

function fogRgb(palette) {
  const m = palette.fog.match(/(\d+),(\d+),(\d+)/);
  return [Number(m[1]), Number(m[2]), Number(m[3])];
}

export function drawSky(ctx, w, h, palette, cam, time) {
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, palette.skyTop);
  grad.addColorStop(0.52, palette.skyMid);
  grad.addColorStop(0.78, palette.skyLow);
  grad.addColorStop(1, palette.skyLow);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
  // Sun disc with halo, placed by projecting a far point in the sun direction.
  const sunDir = { x: -0.55, y: palette.label === 'MIDDAY' ? 0.62 : 0.2, z: 0.45 };
  const sp = project(cam, w, h,
    cam.pos.x + sunDir.x * 8000, cam.pos.y + sunDir.y * 8000, cam.pos.z + sunDir.z * 8000);
  if (sp) {
    const halo = ctx.createRadialGradient(sp.x, sp.y, 4, sp.x, sp.y, 190);
    halo.addColorStop(0, palette.sun);
    halo.addColorStop(0.16, 'rgba(255,244,200,0.55)');
    halo.addColorStop(1, 'rgba(255,244,200,0)');
    ctx.fillStyle = halo;
    ctx.fillRect(sp.x - 190, sp.y - 190, 380, 380);
    ctx.fillStyle = palette.sun;
    ctx.beginPath(); ctx.arc(sp.x, sp.y, 30, 0, Math.PI * 2); ctx.fill();
  }
  drawClouds(ctx, w, h, palette, cam, time);
}

const CLOUDS = [];
for (let i = 0; i < 30; i++) {
  const a = i * 2.39996; // golden-angle scatter, deterministic
  CLOUDS.push({
    x: Math.cos(a) * (900 + (i * 173) % 3400),
    z: Math.sin(a) * (900 + (i * 271) % 3400),
    y: 1320 + (i * 97) % 650,
    s: 190 + (i * 61) % 260,
  });
}

function drawClouds(ctx, w, h, palette, cam, time) {
  const dark = palette.label === 'STORM';
  for (const c of CLOUDS) {
    const drift = (time * 6) % 8000;
    const p = project(cam, w, h, c.x + drift * 0.12, c.y, c.z);
    if (!p || p.depth > 7000) continue;
    const scale = Math.min(118, (c.s * 300) / p.depth);
    if (scale < 8) continue;
    ctx.fillStyle = dark ? 'rgba(52,64,78,0.8)' : `rgba(255,255,255,${0.2 + 0.26 * palette.light})`;
    for (const [ox, oy, r] of [[0, 0, 1], [-0.62, 0.14, 0.66], [0.6, 0.1, 0.72], [0.12, -0.3, 0.6]]) {
      ctx.beginPath();
      ctx.ellipse(p.x + ox * scale, p.y + oy * scale * 0.42, scale * r, scale * r * 0.34, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

// The island mesh plus sea skirt, gates, thermals and runway, far to near.
export function drawWorld(ctx, w, h, flight, mission, palette, time) {
  const cam = makeCamera(flight, time);
  drawSky(ctx, w, h, palette, cam, time);
  const fog = fogRgb(palette);

  // Sea skirt: a wide flat disc so the horizon is water, not sky.
  const seaRing = [];
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * Math.PI * 2;
    seaRing.push({ x: cam.pos.x + Math.cos(a) * 9500, y: -1.5, z: cam.pos.z + Math.sin(a) * 9500 });
  }
  fillPolygon(ctx, cam, w, h, seaRing, shade(palette.sea, palette.light, fog, 0.35));

  // Terrain grid snapped to world cells around the aircraft.
  const cell = 165, half = 23;
  const cx = Math.round(flight.x / cell), cz = Math.round(flight.z / cell);
  const heights = [];
  for (let iz = 0; iz <= half * 2; iz++) {
    heights.push([]);
    for (let ix = 0; ix <= half * 2; ix++) {
      heights[iz].push(groundHeight((cx - half + ix) * cell, (cz - half + iz) * cell));
    }
  }
  const quads = [];
  for (let iz = 0; iz < half * 2; iz++) {
    for (let ix = 0; ix < half * 2; ix++) {
      const x0 = (cx - half + ix) * cell, z0 = (cz - half + iz) * cell;
      const h00 = heights[iz][ix], h10 = heights[iz][ix + 1];
      const h01 = heights[iz + 1][ix], h11 = heights[iz + 1][ix + 1];
      const midH = (h00 + h10 + h01 + h11) / 4;
      const slope = Math.max(Math.abs(h10 - h00), Math.abs(h01 - h00)) / cell;
      const dxm = x0 + cell / 2 - cam.pos.x, dzm = z0 + cell / 2 - cam.pos.z;
      const dist = Math.hypot(dxm, dzm);
      if (dist > 6400) continue;
      const base = midH < 1.5 ? palette.sea : surfaceColor(midH, slope, palette);
      // Sun shading from the east-west height gradient plus a checker jitter.
      const sunFace = clamp(0.9 + ((h00 - h10) / cell) * 0.42, 0.68, 1.12);
      const jitter = ((ix * 7 + iz * 13) % 5) * 0.008;
      const fogAmt = clamp((dist - 1500) / 5200, 0, 0.85);
      quads.push({
        dist,
        color: shade(base, palette.light * sunFace + jitter, fog, fogAmt),
        points: [
          { x: x0, y: Math.max(h00, -1), z: z0 },
          { x: x0 + cell, y: Math.max(h10, -1), z: z0 },
          { x: x0 + cell, y: Math.max(h11, -1), z: z0 + cell },
          { x: x0, y: Math.max(h01, -1), z: z0 + cell },
        ],
      });
    }
  }
  quads.sort((a, b) => b.dist - a.dist);
  for (const q of quads) fillPolygon(ctx, cam, w, h, q.points, q.color);

  drawRunway(ctx, cam, w, h, palette, time);
  drawThermals(ctx, cam, w, h, flight, palette, time);
  if (mission.gates) drawGates(ctx, cam, w, h, flight, mission, time);
  return cam;
}

function drawRunway(ctx, cam, w, h, palette, time) {
  const r = WORLD.runway;
  const sin = Math.sin(r.heading), cos = Math.cos(r.heading);
  const corner = (along, across, y = 15.5) => ({
    x: r.x + along * sin + across * cos, y, z: r.z + along * cos - across * sin,
  });
  const L = r.length / 2, W = r.width / 2;
  // Pale apron border so the strip reads from a kilometre out, even in murk.
  fillPolygon(ctx, cam, w, h,
    [corner(-L - 26, -W - 20, 15), corner(L + 26, -W - 20, 15),
     corner(L + 26, W + 20, 15), corner(-L - 26, W + 20, 15)], '#cfd4cd');
  fillPolygon(ctx, cam, w, h,
    [corner(-L, -W), corner(L, -W), corner(L, W), corner(-L, W)], '#343a42');
  // Centreline dashes and threshold bars.
  for (let a = -L + 60; a < L - 40; a += 90) {
    fillPolygon(ctx, cam, w, h,
      [corner(a, -2.2, 16), corner(a + 42, -2.2, 16), corner(a + 42, 2.2, 16), corner(a, 2.2, 16)],
      '#f4f6f2');
  }
  for (const end of [-L + 18, L - 18]) {
    for (let s = -3; s <= 3; s++) {
      if (s === 0) continue;
      fillPolygon(ctx, cam, w, h,
        [corner(end - 16, s * 6 - 2, 16), corner(end + 16, s * 6 - 2, 16),
         corner(end + 16, s * 6 + 2, 16), corner(end - 16, s * 6 + 2, 16)], '#f4f6f2');
    }
  }
  // Edge lights: lit dots, brighter as the light fails.
  const lit = palette.label === 'MIDDAY' ? 0.35 : 1;
  for (let a = -L; a <= L; a += 75) {
    for (const side of [-W - 4, W + 4]) {
      const p3 = corner(a, side, 17.5);
      const p = project(cam, w, h, p3.x, p3.y, p3.z);
      if (!p) continue;
      const size = clamp(1500 / p.depth, 1.6, 6.5);
      ctx.fillStyle = `rgba(255,214,120,${lit})`;
      ctx.beginPath(); ctx.arc(p.x, p.y, size, 0, Math.PI * 2); ctx.fill();
    }
  }
  // Lead-in approach lights marching out from the near threshold.
  for (let a = -L - 70; a >= -L - 520; a -= 75) {
    const p3 = corner(a, 0, 18);
    const p = project(cam, w, h, p3.x, p3.y, p3.z);
    if (!p) continue;
    ctx.fillStyle = 'rgba(255,240,200,0.95)';
    ctx.beginPath(); ctx.arc(p.x, p.y, clamp(1700 / p.depth, 1.8, 7), 0, Math.PI * 2); ctx.fill();
  }
  // Approach beacon pulsing at the near threshold.
  const bp = corner(-L - 90, 0, 26);
  const b = project(cam, w, h, bp.x, bp.y, bp.z);
  if (b) {
    const pulse = 0.55 + 0.45 * Math.sin(time * 4);
    ctx.fillStyle = `rgba(120,255,170,${0.75 * pulse})`;
    ctx.beginPath(); ctx.arc(b.x, b.y, clamp(1400 / b.depth, 2, 8), 0, Math.PI * 2); ctx.fill();
  }
}

// Thermal columns: three rising spiral strands, drifting motes and birds circling
// the core — the signature system must read at a glance, even shrunk to a thumbnail.
function drawThermals(ctx, cam, w, h, flight, palette, time) {
  for (const t of THERMALS) {
    const dist = Math.hypot(t.x - flight.x, t.z - flight.z);
    if (dist > 3800) continue;
    const baseY = Math.max(groundHeight(t.x, t.z), 4);
    const near = clamp(1 - dist / 5200, 0.12, 1);
    for (let strand = 0; strand < 3; strand++) {
      ctx.strokeStyle = `rgba(255,205,90,${0.72 * near})`;
      ctx.lineWidth = clamp(3400 / Math.max(dist, 200), 1.4, 5.5);
      ctx.beginPath();
      let started = false;
      for (let i = 0; i <= 44; i++) {
        const f = i / 44;
        const y = baseY + f * (t.top - baseY);
        const ang = f * Math.PI * 5.2 + strand * (Math.PI * 2 / 3) + time * 0.85;
        const rad = t.radius * (0.26 + 0.24 * f);
        const p = project(cam, w, h, t.x + Math.cos(ang) * rad, y, t.z + Math.sin(ang) * rad);
        if (!p) { started = false; continue; }
        if (!started) { ctx.moveTo(p.x, p.y); started = true; } else ctx.lineTo(p.x, p.y);
      }
      ctx.stroke();
    }
    // Rising motes inside the column.
    ctx.fillStyle = `rgba(255,240,190,${0.75 * near})`;
    for (let i = 0; i < 16; i++) {
      const f = ((time * 0.09 + i / 16) % 1);
      const ang = i * 2.4 + time * 1.5;
      const rad = t.radius * 0.42 * (0.4 + 0.6 * f);
      const p = project(cam, w, h,
        t.x + Math.cos(ang) * rad, baseY + f * (t.top - baseY), t.z + Math.sin(ang) * rad);
      if (!p) continue;
      ctx.beginPath(); ctx.arc(p.x, p.y, clamp(700 / p.depth, 0.8, 3.4), 0, Math.PI * 2); ctx.fill();
    }
    // Birds riding the lift in the upper half of the column.
    if (dist < 3200) drawThermalBirds(ctx, cam, w, h, t, time);
  }
}

function drawThermalBirds(ctx, cam, w, h, t, time) {
  ctx.strokeStyle = 'rgba(30,34,44,0.9)';
  for (let i = 0; i < 5; i++) {
    const ang = time * 0.55 + i * (Math.PI * 2 / 5);
    const rad = t.radius * 0.5;
    const bx = t.x + Math.cos(ang) * rad;
    const bz = t.z + Math.sin(ang) * rad;
    const by = t.top * (0.46 + 0.065 * i) + Math.sin(time * 1.3 + i) * 9;
    const p = project(cam, w, h, bx, by, bz);
    if (!p) continue;
    const wing = clamp(9800 / p.depth, 3, 27);
    const flap = Math.sin(time * 6 + i * 1.7) * wing * 0.38;
    ctx.lineWidth = clamp(wing * 0.16, 1, 2.6);
    ctx.beginPath();
    ctx.moveTo(p.x - wing, p.y - flap);
    ctx.quadraticCurveTo(p.x - wing * 0.4, p.y + wing * 0.22, p.x, p.y);
    ctx.quadraticCurveTo(p.x + wing * 0.4, p.y + wing * 0.22, p.x + wing, p.y - flap);
    ctx.stroke();
  }
}

// Gate rings: next ring gold and pulsing with a light pillar, upcoming cyan, done green.
function drawGates(ctx, cam, w, h, flight, mission, time) {
  const gates = mission.gates;
  const order = gates.map((g, i) => ({ g, i, d: Math.hypot(g.x - flight.x, g.z - flight.z) }))
    .sort((a, b) => b.d - a.d);
  for (const { g, i } of order) {
    const prev = i === 0 ? mission.start : gates[i - 1];
    let nx = g.x - prev.x, nz = g.z - prev.z;
    const nl = Math.hypot(nx, nz) || 1; nx /= nl; nz /= nl;
    const isNext = i === flight.gateIndex;
    const done = i < flight.gateIndex;
    const color = done ? 'rgba(110,230,140,0.5)'
      : isNext ? `rgba(255,196,64,${0.85 + 0.15 * Math.sin(time * 5)})`
      : 'rgba(96,220,255,0.75)';
    const ringPoints = [];
    for (let s = 0; s <= 36; s++) {
      const a = (s / 36) * Math.PI * 2;
      // Ring plane: horizontal axis perpendicular to travel, vertical axis up.
      ringPoints.push({
        x: g.x + Math.cos(a) * g.radius * nz,
        y: g.y + Math.sin(a) * g.radius,
        z: g.z - Math.cos(a) * g.radius * nx,
      });
    }
    const centre = project(cam, w, h, g.x, g.y, g.z);
    ctx.strokeStyle = color;
    ctx.lineWidth = centre ? clamp(5200 / centre.depth, 2, 13) : 3;
    ctx.beginPath();
    let started = false;
    for (const p3 of ringPoints) {
      const p = project(cam, w, h, p3.x, p3.y, p3.z);
      if (!p) { started = false; continue; }
      if (!started) { ctx.moveTo(p.x, p.y); started = true; } else ctx.lineTo(p.x, p.y);
    }
    ctx.stroke();
    if (isNext && centre) {
      // Light pillar so the next ring is findable across the island.
      const top = project(cam, w, h, g.x, g.y + 620, g.z);
      if (top) {
        ctx.strokeStyle = 'rgba(255,196,64,0.35)';
        ctx.lineWidth = clamp(2400 / centre.depth, 1.5, 7);
        ctx.beginPath(); ctx.moveTo(centre.x, centre.y); ctx.lineTo(top.x, top.y); ctx.stroke();
      }
      ctx.fillStyle = '#ffd34d';
      ctx.font = `700 ${clamp(15000 / centre.depth, 13, 30)}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText(String(i + 1), centre.x, centre.y - g.radius * 620 / centre.depth - 8);
    }
  }
}

// Rain streaks for storm weather, in screen space.
export function drawRain(ctx, w, h, time, intensity) {
  if (intensity <= 0) return;
  ctx.strokeStyle = 'rgba(210,228,240,0.5)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  for (let i = 0; i < 190 * intensity; i++) {
    const seed = i * 127.1;
    const x = ((seed * 37) % w + time * 260) % w;
    const y = ((seed * 91) % h + time * 980) % h;
    ctx.moveTo(x, y);
    ctx.lineTo(x - 7, y + 26);
  }
  ctx.stroke();
}
