// render-plane.js — the aircraft, drawn large in chase view: a cream-and-red bush
// plane with a spinning prop disc, deflecting control surfaces, wingtip vortices in
// hard turns and smoke when damaged. It banks and pitches with the flight model.

import { clamp } from './flight-model.js';

export function drawAircraft(ctx, w, h, flight, controls, time) {
  const cx = w / 2;
  const cy = h * 0.56 + Math.sin(time * 2.1) * 2.5 - flight.pitch * 26;
  const scale = Math.min(w, h) / 800 * 1.06;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(flight.roll * 0.92);
  ctx.scale(scale, scale * (1 - Math.abs(flight.pitch) * 0.22));

  drawVortices(ctx, flight, time);
  drawTail(ctx, controls);
  drawFuselage(ctx, flight);
  drawWing(ctx, controls, flight);
  drawCanopy(ctx, flight);
  drawPropeller(ctx, flight, time);
  if (flight.damage > 35) drawSmoke(ctx, flight, time);
  ctx.restore();
}

function drawVortices(ctx, flight, time) {
  const strength = clamp(Math.abs(flight.roll) - 0.35, 0, 0.8);
  if (strength <= 0 && !flight.inThermal) return;
  ctx.strokeStyle = `rgba(255,255,255,${0.16 + strength * 0.4})`;
  ctx.lineWidth = 3;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    for (let i = 0; i <= 14; i++) {
      const f = i / 14;
      const x = side * (196 - f * 34) + Math.sin(time * 9 + f * 7 + side) * 5 * f;
      const y = 6 + f * 118;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
}

function drawTail(ctx, controls) {
  // Horizontal stabiliser with deflecting elevator, red tips.
  const elev = controls.pitch * 13;
  ctx.fillStyle = '#f2e7cf';
  ctx.beginPath();
  ctx.moveTo(-96, 44); ctx.lineTo(-30, 34); ctx.lineTo(30, 34); ctx.lineTo(96, 44);
  ctx.lineTo(90, 58 + elev); ctx.lineTo(-90, 58 + elev);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#c33d2e';
  ctx.fillRect(-96, 43, 20, 15 + elev * 0.4);
  ctx.fillRect(76, 43, 20, 15 + elev * 0.4);
  // Vertical fin with rudder deflection from roll input.
  const rud = controls.roll * 10;
  ctx.fillStyle = '#c33d2e';
  ctx.beginPath();
  ctx.moveTo(-7, 40); ctx.lineTo(-4, -34); ctx.quadraticCurveTo(2, -46, 10, -38);
  ctx.lineTo(14 + rud, 42); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#f7f1de';
  ctx.font = '700 17px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('TR', 4, 6);
}

function drawFuselage(ctx, flight) {
  // Tapered body from tail (near camera, lower) to nose (far, upper centre).
  const body = ctx.createLinearGradient(-34, 0, 34, 0);
  body.addColorStop(0, '#d9c9a4');
  body.addColorStop(0.38, '#f7efda');
  body.addColorStop(0.62, '#fbf6e8');
  body.addColorStop(1, '#c9b48c');
  ctx.fillStyle = '#f3ead2';
  ctx.beginPath();
  ctx.moveTo(-17, 66);
  ctx.quadraticCurveTo(-30, 8, -27, -44);
  ctx.quadraticCurveTo(-24, -88, -11, -104);
  ctx.lineTo(11, -104);
  ctx.quadraticCurveTo(24, -88, 27, -44);
  ctx.quadraticCurveTo(30, 8, 17, 66);
  ctx.quadraticCurveTo(0, 76, -17, 66);
  ctx.closePath();
  ctx.fillStyle = body;
  ctx.fill();
  // Teal cheatline and red cowling.
  ctx.fillStyle = '#177e89';
  ctx.beginPath();
  ctx.moveTo(-28, -18); ctx.lineTo(28, -18); ctx.lineTo(29, -4); ctx.lineTo(-29, -4);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#c33d2e';
  ctx.beginPath();
  ctx.moveTo(-20, -104); ctx.lineTo(20, -104); ctx.lineTo(25, -76); ctx.lineTo(-25, -76);
  ctx.closePath(); ctx.fill();
  // Exhaust stub and a soot streak that grows with damage.
  ctx.fillStyle = '#4a4238';
  ctx.fillRect(17, -70, 7, 16);
  if (flight.damage > 8) {
    ctx.fillStyle = `rgba(40,36,32,${clamp(flight.damage / 130, 0, 0.65)})`;
    ctx.beginPath();
    ctx.ellipse(20, -38, 6, 30, 0.08, 0, Math.PI * 2);
    ctx.fill();
  }
  // Fixed gear legs and spats peeking below the wing line.
  ctx.strokeStyle = '#5a5148';
  ctx.lineWidth = 5;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 16, 6); ctx.lineTo(side * 44, 44); ctx.stroke();
    ctx.fillStyle = '#c33d2e';
    ctx.beginPath();
    ctx.ellipse(side * 47, 50, 10, 15, side * 0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2c2c30';
    ctx.beginPath();
    ctx.ellipse(side * 47, 60, 8, 9, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawWing(ctx, controls, flight) {
  // High wing, slight dihedral, red tips, ailerons deflecting against each other.
  const ail = controls.roll * 11;
  for (const side of [-1, 1]) {
    const tipY = -34;
    const rootY = -16;
    ctx.fillStyle = side < 0 ? '#efe3c6' : '#f7efda';
    ctx.beginPath();
    ctx.moveTo(side * 12, rootY - 17);
    ctx.lineTo(side * 198, tipY - 11);
    ctx.quadraticCurveTo(side * 208, tipY, side * 198, tipY + 9);
    ctx.lineTo(side * 120, rootY + 13 + (side < 0 ? -ail : ail));
    ctx.lineTo(side * 12, rootY + 15);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(120,96,60,0.45)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    // Red tip cap and a roundel.
    ctx.fillStyle = '#c33d2e';
    ctx.beginPath();
    ctx.moveTo(side * 168, tipY - 13); ctx.lineTo(side * 198, tipY - 11);
    ctx.quadraticCurveTo(side * 208, tipY, side * 198, tipY + 9);
    ctx.lineTo(side * 168, tipY + 11);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#177e89';
    ctx.beginPath(); ctx.arc(side * 128, tipY + 1, 13, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f7efda';
    ctx.beginPath(); ctx.arc(side * 128, tipY + 1, 6.5, 0, Math.PI * 2); ctx.fill();
    // Wing struts down to the fuselage.
    ctx.strokeStyle = '#8a7a5c';
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.moveTo(side * 108, tipY + 10); ctx.lineTo(side * 15, 30); ctx.stroke();
    // Navigation light: red left, green right, blinking strobe at the tip.
    const blink = (flight.time * 1.4) % 1 < 0.12;
    ctx.fillStyle = blink ? '#ffffff' : (side < 0 ? '#ff4438' : '#38e07a');
    ctx.beginPath(); ctx.arc(side * 203, tipY, blink ? 5 : 3.6, 0, Math.PI * 2); ctx.fill();
  }
}

function drawCanopy(ctx, flight) {
  // Glasshouse with the pilot's helmet and lit instrument glow inside.
  const glass = ctx.createLinearGradient(0, -78, 0, -30);
  glass.addColorStop(0, '#bfe6f2');
  glass.addColorStop(0.55, '#5d93ad');
  glass.addColorStop(1, '#2e5468');
  ctx.fillStyle = glass;
  ctx.beginPath();
  ctx.moveTo(-19, -26);
  ctx.quadraticCurveTo(-21, -66, -8, -80);
  ctx.lineTo(8, -80);
  ctx.quadraticCurveTo(21, -66, 19, -26);
  ctx.quadraticCurveTo(0, -19, -19, -26);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#6d5c40';
  ctx.lineWidth = 2.4;
  ctx.stroke();
  // Pilot helmet and shoulders.
  ctx.fillStyle = '#e8e2d2';
  ctx.beginPath(); ctx.arc(0, -52, 10.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#c33d2e';
  ctx.beginPath(); ctx.arc(0, -54, 10.5, Math.PI * 1.05, Math.PI * 1.95); ctx.fill();
  ctx.fillStyle = '#37505e';
  ctx.beginPath();
  ctx.ellipse(0, -33, 13, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  // Instrument glow: two lit dials either side of the pilot.
  for (const side of [-1, 1]) {
    ctx.fillStyle = flight.fuel > 0 ? '#ffd98a' : '#7a6a4a';
    ctx.beginPath(); ctx.arc(side * 14.5, -40, 3.4, 0, Math.PI * 2); ctx.fill();
  }
  // Canopy frame bars and a sun glint.
  ctx.strokeStyle = 'rgba(70,58,40,0.8)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(0, -80); ctx.lineTo(0, -24); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(-13, -72); ctx.lineTo(-6, -44); ctx.stroke();
}

function drawPropeller(ctx, flight, time) {
  const spinning = flight.fuel > 0 && flight.throttle > 0.04 && !flight.landed;
  if (spinning) {
    // Translucent prop disc with two blade ghosts.
    ctx.fillStyle = 'rgba(40,38,36,0.16)';
    ctx.beginPath(); ctx.ellipse(0, -112, 62, 15, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(40,38,36,0.4)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(0, -112, 62, 15, 0, 0, Math.PI * 2); ctx.stroke();
    const a = time * (14 + flight.throttle * 40);
    ctx.strokeStyle = 'rgba(30,28,26,0.55)';
    ctx.lineWidth = 6;
    for (const off of [0, Math.PI]) {
      ctx.beginPath();
      ctx.moveTo(Math.cos(a + off) * 8, -112 + Math.sin(a + off) * 2.4);
      ctx.lineTo(Math.cos(a + off) * 60, -112 + Math.sin(a + off) * 14);
      ctx.stroke();
    }
  } else {
    // Windmilling / stopped blades, readable as a dead engine.
    ctx.strokeStyle = '#33302c';
    ctx.lineWidth = 7;
    ctx.beginPath(); ctx.moveTo(-52, -122); ctx.lineTo(52, -102); ctx.stroke();
  }
  ctx.fillStyle = '#c33d2e';
  ctx.beginPath(); ctx.ellipse(0, -112, 9, 7, 0, 0, Math.PI * 2); ctx.fill();
}

function drawSmoke(ctx, flight, time) {
  for (let i = 0; i < 9; i++) {
    const f = ((time * 0.55 + i / 9) % 1);
    const x = 20 + Math.sin(i * 2.7 + time * 3) * 9 * f + f * 26;
    const y = -58 + f * 150;
    ctx.fillStyle = `rgba(52,50,48,${0.4 * (1 - f)})`;
    ctx.beginPath();
    ctx.arc(x, y, 6 + f * 24, 0, Math.PI * 2);
    ctx.fill();
  }
}
