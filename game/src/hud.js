// hud.js — lit instruments over the chase view: speed and altitude tapes, heading
// compass, fuel/damage/throttle gauges, a glider variometer that sings in thermals,
// objective banner, warnings and the mission board / debrief screens. Big type first:
// every number must survive being shrunk into a contact sheet.

import { MISSIONS, TIMES_OF_DAY, WEATHERS, medalFor } from './missions.js';
import { objectiveState, PLANE, clamp, angleDiff } from './flight-model.js';
import { groundHeight, LANDMARKS } from './terrain.js';

const INK = '#f4f9ff';
const PANEL = 'rgba(10,22,36,0.62)';
const GOLD = '#ffd34d';
const CYAN = '#6fe3ff';
const RED = '#ff5a4d';
const GREEN = '#7be495';

function panel(ctx, x, y, w, h, r = 12) {
  ctx.fillStyle = PANEL;
  ctx.strokeStyle = 'rgba(160,210,240,0.35)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill(); ctx.stroke();
}

function text(ctx, str, x, y, size, color = INK, align = 'left', weight = 700) {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px system-ui, 'Segoe UI', sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

export function drawHud(ctx, w, h, flight, mission, time) {
  drawTopBar(ctx, w, flight, mission);
  drawCompass(ctx, w, flight, mission);
  drawSpeedTape(ctx, h, flight);
  drawAltitudeTape(ctx, w, h, flight, mission);
  drawGauges(ctx, h, flight);
  drawVariometer(ctx, w, h, flight, time);
  drawObjectiveArrow(ctx, w, h, flight, mission, time);
  drawWarnings(ctx, w, h, flight, time);
}

function drawTopBar(ctx, w, flight, mission) {
  panel(ctx, 18, 16, 428, 64);
  text(ctx, `SORTIE ${mission.id} · ${mission.name.toUpperCase()}`, 36, 36, 21, GOLD);
  const obj = objectiveState(flight, mission);
  text(ctx, obj.headline, 36, 62, 17, INK);
  // Progress pips for rings, or a climb bar for thermal sorties (second row, right).
  if (mission.gates) {
    const startX = 430 - (mission.gates.length - 1) * 15;
    mission.gates.forEach((g, i) => {
      ctx.fillStyle = i < flight.gateIndex ? GREEN : i === flight.gateIndex ? GOLD : 'rgba(200,225,245,0.35)';
      ctx.beginPath(); ctx.arc(startX + i * 15, 62, 5.5, 0, Math.PI * 2); ctx.fill();
    });
  } else {
    ctx.fillStyle = 'rgba(200,225,245,0.3)';
    ctx.fillRect(318, 56, 112, 11);
    ctx.fillStyle = GOLD;
    ctx.fillRect(318, 56, 112 * obj.progress, 11);
  }
  // Clock and medal pace.
  panel(ctx, w - 208, 16, 190, 64);
  const mm = String(Math.floor(flight.time / 60)).padStart(2, '0');
  const ss = String(Math.floor(flight.time % 60)).padStart(2, '0');
  text(ctx, `${mm}:${ss}`, w - 188, 38, 27, INK);
  const pace = flight.time <= mission.par ? 'GOLD PACE'
    : flight.time <= mission.par * 1.5 ? 'SILVER PACE' : 'BRONZE PACE';
  text(ctx, pace, w - 188, 64, 14, flight.time <= mission.par ? GOLD : CYAN);
}

function drawCompass(ctx, w, flight, mission) {
  const cx = w / 2, y = 34, width = 316;
  panel(ctx, cx - width / 2, 14, width, 46);
  const headingDeg = ((flight.heading * 180 / Math.PI) % 360 + 360) % 360;
  const names = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' };
  for (let d = -60; d <= 60; d += 15) {
    const deg = ((Math.round(headingDeg / 15) * 15 + d) % 360 + 360) % 360;
    const x = cx + (deg - headingDeg > 180 ? deg - headingDeg - 360
      : deg - headingDeg < -180 ? deg - headingDeg + 360 : deg - headingDeg) * 2.7;
    if (x < cx - width / 2 + 14 || x > cx + width / 2 - 14) continue;
    if (names[deg]) text(ctx, names[deg], x, y, 17, deg === 0 ? GOLD : INK, 'center');
    else {
      ctx.fillStyle = 'rgba(200,225,245,0.7)';
      ctx.fillRect(x - 1, y - 7, 2, 14);
    }
  }
  // Next objective marker on the compass.
  const target = nextTarget(flight, mission);
  if (target) {
    const bearing = Math.atan2(target.x - flight.x, target.z - flight.z);
    const rel = angleDiff(bearing, flight.heading) * 180 / Math.PI;
    if (Math.abs(rel) < 62) {
      const x = cx + rel * 2.7;
      ctx.fillStyle = GOLD;
      ctx.beginPath();
      ctx.moveTo(x, y + 15); ctx.lineTo(x - 7, y + 25); ctx.lineTo(x + 7, y + 25);
      ctx.closePath(); ctx.fill();
    }
  }
  text(ctx, `${String(Math.round(headingDeg)).padStart(3, '0')}°`, cx, y + 34, 19, GOLD, 'center');
}

export function nextTarget(flight, mission) {
  if (mission.gates && flight.gateIndex < mission.gates.length) {
    return mission.gates[flight.gateIndex];
  }
  return { x: -2600, y: 20, z: -1500 }; // Ridge Field runway
}

function drawSpeedTape(ctx, h, flight) {
  const x = 18, y = h * 0.3, tapeH = h * 0.4;
  panel(ctx, x, y, 104, tapeH);
  text(ctx, 'SPD', x + 52, y + 20, 15, CYAN, 'center');
  const knots = flight.speed * 1.944;
  const stallKt = PLANE.stallSpeed * 1.944;
  // Red stall band at the bottom of the tape.
  const scale = tapeH / 190;
  const stallY = y + tapeH / 2 + (knots - stallKt) * scale;
  ctx.fillStyle = 'rgba(255,90,77,0.4)';
  ctx.fillRect(x + 8, clamp(stallY, y + 34, y + tapeH - 8), 88, y + tapeH - 8 - clamp(stallY, y + 34, y + tapeH - 8));
  for (let kt = 0; kt <= 180; kt += 20) {
    const ty = y + tapeH / 2 + (knots - kt) * scale;
    if (ty < y + 38 || ty > y + tapeH - 12) continue;
    ctx.fillStyle = 'rgba(220,240,255,0.75)';
    ctx.fillRect(x + 12, ty - 1, 16, 2);
    text(ctx, String(kt), x + 62, ty, 15, INK, 'center', 600);
  }
  // Current speed readout, flashing in the stall.
  const danger = flight.stalled;
  ctx.fillStyle = danger ? RED : '#12344d';
  ctx.beginPath(); ctx.roundRect(x + 6, y + tapeH / 2 - 24, 92, 48, 8); ctx.fill();
  text(ctx, String(Math.round(knots)), x + 52, y + tapeH / 2 - 4, 34, '#fff', 'center', 800);
  text(ctx, 'KNOTS', x + 52, y + tapeH / 2 + 17, 11, CYAN, 'center');
}

function drawAltitudeTape(ctx, w, h, flight, mission) {
  const x = w - 122, y = h * 0.3, tapeH = h * 0.4;
  panel(ctx, x, y, 104, tapeH);
  text(ctx, 'ALT', x + 52, y + 20, 15, CYAN, 'center');
  const feet = flight.y * 3.281;
  const scale = tapeH / 4200;
  for (let ft = 0; ft <= 7000; ft += 500) {
    const ty = y + tapeH / 2 + (feet - ft) * scale;
    if (ty < y + 38 || ty > y + tapeH - 12) continue;
    ctx.fillStyle = 'rgba(220,240,255,0.75)';
    ctx.fillRect(x + 76, ty - 1, 16, 2);
    text(ctx, String(ft), x + 42, ty, 14, INK, 'center', 600);
  }
  if (mission.targetAltitude) {
    const ty = y + tapeH / 2 + (feet - mission.targetAltitude * 3.281) * scale;
    if (ty > y + 34 && ty < y + tapeH - 8) {
      ctx.fillStyle = GOLD;
      ctx.fillRect(x + 6, ty - 2, 92, 4);
      text(ctx, 'TARGET', x + 52, ty - 13, 11, GOLD, 'center');
    }
  }
  ctx.fillStyle = '#12344d';
  ctx.beginPath(); ctx.roundRect(x + 6, y + tapeH / 2 - 24, 92, 48, 8); ctx.fill();
  text(ctx, String(Math.round(feet)), x + 52, y + tapeH / 2 - 4, 31, '#fff', 'center', 800);
  text(ctx, 'FEET', x + 52, y + tapeH / 2 + 17, 11, CYAN, 'center');
  // Height above ground, the number that matters in the canyon.
  const agl = Math.max(0, Math.round((flight.y - Math.max(groundHeight(flight.x, flight.z), 0)) * 3.281));
  text(ctx, `${agl} FT AGL`, x + 52, y + tapeH + 20, 15, agl < 220 ? RED : INK, 'center');
}

function drawGauges(ctx, h, flight) {
  const x = 18, y = h - 148;
  panel(ctx, x, y, 252, 130);
  const rows = [
    { label: 'FUEL', frac: flight.fuel / flight.fuelMax, color: flight.fuel / flight.fuelMax < 0.22 ? RED : GOLD,
      value: flight.fuel <= 0 ? 'EMPTY' : `${Math.round(flight.fuel)} L` },
    { label: 'DAMAGE', frac: flight.damage / 100, color: flight.damage > 55 ? RED : '#e8a04c',
      value: `${Math.round(flight.damage)}%` },
    { label: 'THROTTLE', frac: flight.throttle, color: CYAN,
      value: flight.fuel <= 0 ? 'DEAD' : `${Math.round(flight.throttle * 100)}%` },
  ];
  rows.forEach((row, i) => {
    const ry = y + 26 + i * 38;
    text(ctx, row.label, x + 16, ry, 14, CYAN);
    ctx.fillStyle = 'rgba(200,225,245,0.22)';
    ctx.beginPath(); ctx.roundRect(x + 16, ry + 10, 150, 12, 6); ctx.fill();
    ctx.fillStyle = row.color;
    ctx.beginPath(); ctx.roundRect(x + 16, ry + 10, Math.max(4, 150 * clamp(row.frac, 0, 1)), 12, 6); ctx.fill();
    text(ctx, row.value, x + 238, ry + 4, 17, row.color, 'right');
  });
}

// The variometer: vertical speed needle plus the thermal lift readout. In a thermal
// the whole panel glows gold — the signature system, impossible to miss.
function drawVariometer(ctx, w, h, flight, time) {
  const x = w - 286, y = h - 148;
  const inThermal = flight.inThermal;
  if (inThermal) {
    ctx.fillStyle = `rgba(255,196,64,${0.24 + 0.1 * Math.sin(time * 6)})`;
    ctx.beginPath(); ctx.roundRect(x - 5, y - 5, 278, 140, 16); ctx.fill();
  }
  panel(ctx, x, y, 268, 130);
  text(ctx, 'VARIOMETER', x + 16, y + 22, 14, CYAN);
  const vs = flight.verticalSpeed;
  text(ctx, `${vs >= 0 ? '+' : ''}${vs.toFixed(1)} m/s`, x + 252, y + 24, 24,
    vs > 0.4 ? GREEN : vs < -3 ? RED : INK, 'right', 800);
  // Needle bar from -10 to +10 m/s.
  const barY = y + 52;
  ctx.fillStyle = 'rgba(200,225,245,0.22)';
  ctx.fillRect(x + 16, barY, 236, 12);
  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  ctx.fillRect(x + 16 + 118 - 1, barY - 3, 2, 18);
  const frac = clamp(vs / 10, -1, 1);
  ctx.fillStyle = vs >= 0 ? GREEN : RED;
  if (frac >= 0) ctx.fillRect(x + 134, barY, 118 * frac, 12);
  else ctx.fillRect(x + 134 + 118 * frac, barY, -118 * frac, 12);
  if (inThermal) {
    text(ctx, `♨ THERMAL +${flight.thermalLift.toFixed(1)} m/s`, x + 134, y + 88, 22, GOLD, 'center', 800);
    text(ctx, `${flight.thermalName} — CIRCLE TO CLIMB FREE`, x + 134, y + 113, 13.5, INK, 'center', 600);
  } else {
    const nearest = nearestLandmark(flight);
    text(ctx, `NEAREST: ${nearest.name.toUpperCase()}`, x + 134, y + 88, 15, INK, 'center', 600);
    text(ctx, 'FIND A GOLD SPIRAL TO CLIMB FREE', x + 134, y + 113, 13.5, CYAN, 'center', 600);
  }
}

function nearestLandmark(flight) {
  let best = LANDMARKS[0], bestD = Infinity;
  for (const l of LANDMARKS) {
    const d = Math.hypot(l.x - flight.x, l.z - flight.z);
    if (d < bestD) { bestD = d; best = l; }
  }
  return best;
}

function drawObjectiveArrow(ctx, w, h, flight, mission, time) {
  const target = nextTarget(flight, mission);
  const bearing = Math.atan2(target.x - flight.x, target.z - flight.z);
  const rel = angleDiff(bearing, flight.heading);
  const dist = Math.hypot(target.x - flight.x, target.z - flight.z);
  const cx = w / 2, cy = h * 0.56;
  // Arrow orbiting the aircraft points toward the objective; distance under it.
  const ax = cx + Math.sin(rel) * 250;
  const ay = cy - Math.cos(rel) * 150 + Math.sin(time * 3) * 4;
  ctx.save();
  ctx.translate(ax, ay);
  ctx.rotate(rel);
  ctx.fillStyle = GOLD;
  ctx.beginPath();
  ctx.moveTo(0, -20); ctx.lineTo(13, 12); ctx.lineTo(0, 4); ctx.lineTo(-13, 12);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  const label = mission.gates && flight.gateIndex < mission.gates.length
    ? `RING ${flight.gateIndex + 1} · ${(dist / 1000).toFixed(1)} km`
    : `RIDGE FIELD · ${(dist / 1000).toFixed(1)} km`;
  text(ctx, label, ax, ay + 34, 16, GOLD, 'center', 800);
}

function drawWarnings(ctx, w, h, flight, time) {
  const cx = w / 2;
  let y = h * 0.24;
  const flash = Math.sin(time * 9) > -0.2;
  if (flight.stalled && flash) {
    banner(ctx, cx, y, '⚠ STALL — NOSE DOWN, GAIN SPEED', RED);
    y += 56;
  } else if (flight.fuel <= 0) {
    banner(ctx, cx, y, 'ENGINE DEAD — YOU ARE A GLIDER NOW', '#e8a04c');
    y += 56;
  } else if (flight.fuel / flight.fuelMax < 0.2 && flash) {
    banner(ctx, cx, y, '⚠ LOW FUEL — RIDE A THERMAL, SAVE THE ENGINE', '#e8a04c');
    y += 56;
  }
  if (flight.messageTime > 0 && flight.message) {
    banner(ctx, cx, y, flight.message, GREEN);
  }
}

function banner(ctx, cx, y, str, color) {
  ctx.font = "800 25px system-ui, sans-serif";
  const width = ctx.measureText(str).width + 44;
  ctx.fillStyle = 'rgba(10,22,36,0.72)';
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(cx - width / 2, y - 24, width, 48, 12); ctx.fill(); ctx.stroke();
  text(ctx, str, cx, y + 1, 25, color, 'center', 800);
}

// ---- Mission board: all 14 sorties with time, weather and medals earned. ----
export function drawMissionBoard(ctx, w, h, selected, medals) {
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#173a5e');
  grad.addColorStop(0.6, '#2c6b8f');
  grad.addColorStop(1, '#e8a06a');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
  drawBoardRidge(ctx, w, h);
  text(ctx, 'THERMAL RIDGE', w / 2, 58, 54, '#fff', 'center', 800);
  text(ctx, 'Ride canyon updrafts to climb engineless · 14 sorties · fuel + stall discipline',
    w / 2, 98, 19, '#ffe9bd', 'center', 600);
  const cols = 4, cardW = 288, cardH = 118, gap = 14;
  const startX = (w - cols * cardW - (cols - 1) * gap) / 2;
  const startY = 128;
  MISSIONS.forEach((m, i) => {
    const col = i % cols, row = Math.floor(i / cols);
    const x = startX + col * (cardW + gap), y = startY + row * (cardH + gap);
    const isSel = i === selected;
    ctx.fillStyle = isSel ? 'rgba(255,211,77,0.92)' : 'rgba(10,26,42,0.72)';
    ctx.strokeStyle = isSel ? '#fff' : 'rgba(160,210,240,0.4)';
    ctx.lineWidth = isSel ? 3 : 1.4;
    ctx.beginPath(); ctx.roundRect(x, y, cardW, cardH, 12); ctx.fill(); ctx.stroke();
    const ink = isSel ? '#20303e' : INK;
    const sub = isSel ? '#4a5a68' : '#b9d6ea';
    text(ctx, `${m.id}. ${m.name}`, x + 16, y + 24, 20, ink);
    const t = TIMES_OF_DAY[m.time], wth = WEATHERS[m.weather];
    text(ctx, `${t.icon} ${t.label}   ${wth.icon} ${wth.label}`, x + 16, y + 50, 15, sub, 'left', 600);
    const goal = m.kind === 'thermal' ? `♨ climb to ${m.targetAltitude} m`
      : m.kind === 'landing' ? '🛬 dead-stick landing'
      : m.kind === 'storm' ? `⛈ ${m.gates.length} rings + storm landing`
      : `◎ ${m.gates.length} rings`;
    text(ctx, goal, x + 16, y + 74, 15.5, ink, 'left', 600);
    text(ctx, `fuel ${m.fuel} L · par ${Math.floor(m.par / 60)}:${String(m.par % 60).padStart(2, '0')}`,
      x + 16, y + 97, 14, sub, 'left', 600);
    const medal = medals[m.id];
    if (medal) {
      text(ctx, medal === 'GOLD' ? '★' : medal === 'SILVER' ? '☆' : '·',
        x + cardW - 26, y + 26, 26, medal === 'GOLD' ? '#e8a400' : '#c8d6e2', 'center', 800);
    }
  });
  const sel = MISSIONS[selected];
  panel(ctx, startX, startY + 4 * (cardH + gap) + 2, cols * cardW + (cols - 1) * gap, 62);
  text(ctx, sel.brief, w / 2, startY + 4 * (cardH + gap) + 24, 18, INK, 'center', 600);
  text(ctx, '←→↑↓ choose · ENTER fly · WASD / mouse steer · SHIFT/CTRL throttle · SPACE brake',
    w / 2, startY + 4 * (cardH + gap) + 48, 15, CYAN, 'center', 600);
}

function drawBoardRidge(ctx, w, h) {
  // Layered ridge silhouettes and a thermal spiral behind the board.
  const layers = [
    { base: 0.86, amp: 90, color: 'rgba(38,74,92,0.55)', seed: 3 },
    { base: 0.93, amp: 70, color: 'rgba(24,52,70,0.75)', seed: 7 },
    { base: 1.0, amp: 46, color: 'rgba(14,34,50,0.92)', seed: 11 },
  ];
  for (const layer of layers) {
    ctx.fillStyle = layer.color;
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (let x = 0; x <= w; x += 32) {
      const y = h * layer.base - Math.abs(Math.sin(x / 210 + layer.seed)) * layer.amp
        - Math.sin(x / 67 + layer.seed * 2) * 14;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(w, h);
    ctx.closePath(); ctx.fill();
  }
  ctx.strokeStyle = 'rgba(255,226,150,0.5)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let i = 0; i <= 60; i++) {
    const f = i / 60;
    const x = w * 0.84 + Math.cos(f * Math.PI * 6) * (16 + f * 42);
    const y = h * 0.92 - f * h * 0.62;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.stroke();
}

// ---- Debrief after touchdown or a crash. ----
export function drawDebrief(ctx, w, h, flight, mission) {
  ctx.fillStyle = 'rgba(6,14,24,0.55)';
  ctx.fillRect(0, 0, w, h);
  const obj = objectiveState(flight, mission);
  const success = obj.done;
  const pw = 560, ph = 380, x = (w - pw) / 2, y = (h - ph) / 2;
  panel(ctx, x, y, pw, ph, 18);
  const title = flight.crashed ? 'SORTIE LOST' : success ? 'SORTIE COMPLETE' : 'DOWN SAFE';
  text(ctx, title, w / 2, y + 52, 42, flight.crashed ? RED : success ? GOLD : INK, 'center', 800);
  text(ctx, flight.message || mission.name, w / 2, y + 94, 18, CYAN, 'center', 600);
  const medal = medalFor(mission, flight.time, success);
  if (medal) text(ctx, `★ ${medal} MEDAL`, w / 2, y + 138, 30, medal === 'GOLD' ? GOLD : '#d7e5f0', 'center', 800);
  const rows = [
    ['Time', `${Math.floor(flight.time / 60)}:${String(Math.floor(flight.time % 60)).padStart(2, '0')}  (par ${Math.floor(mission.par / 60)}:${String(mission.par % 60).padStart(2, '0')})`],
    ['Rings', mission.gates ? `${flight.gatesHit} / ${mission.gates.length}` : '—'],
    ['Best altitude', `${Math.round(flight.bestAltitude)} m`],
    ['Fuel left', `${Math.round(flight.fuel)} L of ${flight.fuelMax}`],
    ['Damage', `${Math.round(flight.damage)}%`],
  ];
  rows.forEach(([label, value], i) => {
    const ry = y + 186 + i * 34;
    text(ctx, label, x + 70, ry, 18, '#b9d6ea');
    text(ctx, value, x + pw - 70, ry, 18, INK, 'right');
  });
  text(ctx, 'ENTER next sortie · R refly · M mission board', w / 2, y + ph - 30, 16, CYAN, 'center', 600);
}
