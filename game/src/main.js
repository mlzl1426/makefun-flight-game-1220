// main.js — THERMAL RIDGE: ride canyon updrafts to climb engineless. State machine
// (mission board → flying → debrief), fixed-step flight loop, and the render stack:
// world, aircraft, rain, HUD. 14 sorties, fuel + stall discipline, dusk storm landings.

import { MISSIONS, TIMES_OF_DAY, WEATHERS, missionById, medalFor } from './missions.js';
import { newFlight, stepFlight, objectiveState } from './flight-model.js';
import { drawWorld, drawRain } from './render-world.js';
import { drawAircraft } from './render-plane.js';
import { drawHud, drawMissionBoard, drawDebrief } from './hud.js';
import { Input } from './input.js';
import { FlightAudio } from './audio.js';
import { shotFromUrl } from './shots.js';

const canvas = document.getElementById('sky');
const ctx = canvas.getContext('2d');
const input = new Input(canvas);
const audio = new FlightAudio();

const game = {
  screen: 'board',          // 'board' | 'flying' | 'debrief'
  selected: 0,
  mission: MISSIONS[0],
  flight: null,
  controls: { pitch: 0, roll: 0, throttleDelta: 0, brake: false },
  medals: loadMedals(),
  time: 0,
  frozen: false,            // screenshot poses freeze physics, not animation
  endTimer: 0,
  lastGateIndex: 0,
};

function loadMedals() {
  try { return JSON.parse(localStorage.getItem('thermal-ridge-medals') || '{}'); }
  catch { return {}; }
}

function saveMedal(missionId, medal) {
  if (!medal) return;
  const rank = { BRONZE: 1, SILVER: 2, GOLD: 3 };
  if (rank[medal] > (rank[game.medals[missionId]] || 0)) {
    game.medals[missionId] = medal;
    try { localStorage.setItem('thermal-ridge-medals', JSON.stringify(game.medals)); } catch { /* private mode */ }
  }
}

function startSortie(mission) {
  game.mission = mission;
  game.flight = newFlight(mission);
  game.screen = 'flying';
  game.endTimer = 0;
  game.lastGateIndex = 0;
}

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(window.innerWidth * dpr);
  canvas.height = Math.round(window.innerHeight * dpr);
}
window.addEventListener('resize', resize);
resize();

// Screenshot pose: jump straight into a frozen, reproducible game state.
const shot = shotFromUrl();
if (shot) {
  const pose = shot.pose;
  game.mission = missionById(pose.missionId);
  game.selected = pose.selected ?? (pose.missionId - 1);
  if (pose.medals) game.medals = pose.medals;
  game.screen = pose.screen;
  game.frozen = true;
  if (pose.flight) {
    game.flight = Object.assign(newFlight(game.mission), pose.flight);
    game.controls = pose.controls;
  }
}

function handleEvents() {
  for (const ev of input.takeEvents()) {
    audio.ensureStarted();
    if (game.frozen) continue;
    if (game.screen === 'board') {
      if (ev === 'arrowright' || ev === 'd') game.selected = (game.selected + 1) % MISSIONS.length;
      if (ev === 'arrowleft' || ev === 'a') game.selected = (game.selected + MISSIONS.length - 1) % MISSIONS.length;
      if (ev === 'arrowdown' || ev === 's') game.selected = Math.min(MISSIONS.length - 1, game.selected + 4);
      if (ev === 'arrowup' || ev === 'w') game.selected = Math.max(0, game.selected - 4);
      if (ev === 'enter') startSortie(MISSIONS[game.selected]);
      if (ev && ev.click) {
        const picked = boardCardAt(ev.x, ev.y);
        if (picked !== null) {
          if (picked === game.selected) startSortie(MISSIONS[picked]);
          else game.selected = picked;
        }
      }
    } else if (game.screen === 'flying') {
      if (ev === 'r') startSortie(game.mission);
      if (ev === 'm' || ev === 'escape') game.screen = 'board';
    } else if (game.screen === 'debrief') {
      if (ev === 'enter') {
        game.selected = Math.min(MISSIONS.length - 1, game.mission.id);
        startSortie(MISSIONS[game.selected]);
      }
      if (ev === 'r') startSortie(game.mission);
      if (ev === 'm' || ev === 'escape') game.screen = 'board';
    }
  }
}

// Board card geometry must match hud.js drawMissionBoard.
function boardCardAt(clientX, clientY) {
  const w = canvas.width, h = canvas.height;
  const scaleX = w / window.innerWidth, scaleY = h / window.innerHeight;
  const x = clientX * scaleX, y = clientY * scaleY;
  const cols = 4, cardW = 288, cardH = 118, gap = 14;
  const startX = (w - cols * cardW - (cols - 1) * gap) / 2;
  const startY = 128;
  for (let i = 0; i < MISSIONS.length; i++) {
    const cx = startX + (i % cols) * (cardW + gap);
    const cy = startY + Math.floor(i / cols) * (cardH + gap);
    if (x >= cx && x <= cx + cardW && y >= cy && y <= cy + cardH) return i;
  }
  return null;
}

let lastTimestamp = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - lastTimestamp) / 1000);
  lastTimestamp = now;
  game.time += dt;
  handleEvents();

  const w = canvas.width, h = canvas.height;
  if (game.screen === 'board') {
    drawMissionBoard(ctx, w, h, game.selected, game.medals);
    return;
  }

  const mission = game.mission;
  const palette = TIMES_OF_DAY[mission.time];
  const weather = WEATHERS[mission.weather];

  if (game.screen === 'flying' && !game.frozen) {
    game.controls = input.flightControls(window.innerWidth, window.innerHeight);
    if (game.controls.brake) game.flight.speed = Math.max(10, game.flight.speed - dt * 16);
    // Two physics substeps keep the stall and ground checks stable at low frame rates.
    stepFlight(game.flight, game.controls, mission, weather, dt / 2);
    stepFlight(game.flight, game.controls, mission, weather, dt / 2);
    if (game.flight.gateIndex > game.lastGateIndex) {
      game.lastGateIndex = game.flight.gateIndex;
      audio.ringChime();
    }
    audio.update(game.flight, dt);
    if (game.flight.crashed || game.flight.landed) {
      game.endTimer += dt;
      if (game.endTimer > 1.6) {
        game.screen = 'debrief';
        const success = objectiveState(game.flight, mission).done;
        saveMedal(mission.id, medalFor(mission, game.flight.time, success));
        if (game.flight.crashed) audio.crash(); else audio.touchdown();
      }
    }
  }

  drawWorld(ctx, w, h, game.flight, mission, palette, game.time);
  drawAircraft(ctx, w, h, game.flight, game.controls, game.time);
  drawRain(ctx, w, h, game.time, weather.rain);
  drawHud(ctx, w, h, game.flight, mission, game.time);
  if (game.screen === 'debrief') drawDebrief(ctx, w, h, game.flight, mission);
}
requestAnimationFrame(frame);
