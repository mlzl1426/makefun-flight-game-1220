// missions.js — 14 sorties over the island. Four objective kinds (gate chain,
// thermal climb, precision landing, storm run), four times of day and three weathers,
// so no two sorties ask for the same flying. Fuel is deliberately tight: most sorties
// only close if the pilot rides thermals instead of burning petrol to climb.

export const TIMES_OF_DAY = {
  dawn: {
    label: 'DAWN', icon: '◐',
    skyTop: '#3a5a8c', skyMid: '#e8a06a', skyLow: '#ffd9a0', sun: '#fff3c4',
    fog: 'rgba(240,190,140,', light: 0.82,
    sand: '#e6c491', grassLow: '#7fa653', grassHigh: '#5d8a44', pine: '#3d6b3a',
    rock: '#9a6a4e', rockHigh: '#8a7a72', snow: '#fdf3e3', sea: '#2e6b8a', seaFoam: '#bfe3ee',
  },
  midday: {
    label: 'MIDDAY', icon: '☀',
    skyTop: '#2f7fd0', skyMid: '#7ec3ee', skyLow: '#dff3fb', sun: '#fffbe8',
    fog: 'rgba(200,230,245,', light: 1,
    sand: '#eed9a4', grassLow: '#86b856', grassHigh: '#5f9c46', pine: '#35683a',
    rock: '#a9744f', rockHigh: '#93837a', snow: '#ffffff', sea: '#1f7fa8', seaFoam: '#d8f4fb',
  },
  dusk: {
    label: 'DUSK', icon: '◑',
    skyTop: '#2c3560', skyMid: '#b85a6e', skyLow: '#ff9e5e', sun: '#ffd9a8',
    fog: 'rgba(220,150,130,', light: 0.66,
    sand: '#c99a72', grassLow: '#5f7f46', grassHigh: '#47663a', pine: '#2c4f33',
    rock: '#7d5240', rockHigh: '#6d5c58', snow: '#f2d8c8', sea: '#274d73', seaFoam: '#a8c8dd',
  },
  storm: {
    label: 'STORM', icon: '⛈',
    skyTop: '#232c38', skyMid: '#46586a', skyLow: '#7d93a5', sun: '#cfd8de',
    fog: 'rgba(130,150,165,', light: 0.64,
    sand: '#a89377', grassLow: '#64824a', grassHigh: '#4c6a3e', pine: '#315236',
    rock: '#6b5040', rockHigh: '#5d514c', snow: '#dde5ea', sea: '#1d4258', seaFoam: '#9fc4d4',
  },
};

export const WEATHERS = {
  calm: { label: 'CALM', icon: '○', wind: 0, turbulence: 0, rain: 0 },
  breeze: { label: 'BREEZE', icon: '≋', wind: 6, turbulence: 0.35, rain: 0 },
  storm: { label: 'STORM', icon: '⛈', wind: 16, turbulence: 1.4, rain: 1 },
};

// Gate chains are placed by hand along the canyon, coast and ridge lines.
function gate(x, y, z, radius = 55) { return { x, y, z, radius }; }

export const MISSIONS = [
  {
    id: 1, name: 'First Lift', kind: 'thermal', time: 'midday', weather: 'calm',
    brief: 'Find the Canyon Mouth thermal and ride it to 900 m. Engine optional.',
    start: { x: -200, y: 420, z: -1500, heading: 0.5, speed: 42 },
    targetAltitude: 900, fuel: 42, par: 150,
  },
  {
    id: 2, name: 'Canyon Chain', kind: 'gates', time: 'midday', weather: 'calm',
    brief: 'Thread six rings up the canyon. Stay off the walls.',
    start: { x: 100, y: 380, z: -2100, heading: 0.15, speed: 48 },
    gates: [gate(350, 420, -1200), gate(700, 470, -500), gate(950, 520, 200),
            gate(800, 560, 900), gate(450, 610, 1600), gate(600, 700, 2300)],
    fuel: 55, par: 210,
  },
  {
    id: 3, name: 'Harbour Circuit', kind: 'gates', time: 'dawn', weather: 'breeze',
    brief: 'Dawn patrol over Harbour Town: five rings, sea breeze on the nose.',
    start: { x: -2600, y: 300, z: -700, heading: 0.1, speed: 46 },
    gates: [gate(-2300, 340, 100), gate(-1950, 400, 800), gate(-1500, 460, 1300),
            gate(-1000, 520, 900), gate(-1400, 560, 200)],
    fuel: 50, par: 200,
  },
  {
    id: 4, name: 'Redwall Climb', kind: 'thermal', time: 'midday', weather: 'breeze',
    brief: 'Climb the Redwall thermal to 1,400 m on half a tank.',
    start: { x: 500, y: 500, z: -300, heading: 0.9, speed: 44 },
    targetAltitude: 1400, fuel: 30, par: 240,
  },
  {
    id: 5, name: 'Ridge Runner', kind: 'gates', time: 'midday', weather: 'breeze',
    brief: 'Seven rings along the eastern ridge. Thin air, honest stalls.',
    start: { x: 900, y: 900, z: -1600, heading: 0.25, speed: 52 },
    gates: [gate(1300, 980, -1000), gate(1700, 1080, -350), gate(2000, 1180, 350),
            gate(2250, 1280, 1000), gate(2100, 1220, 1650), gate(1700, 1100, 2150),
            gate(1200, 950, 2500)],
    fuel: 62, par: 300,
  },
  {
    id: 6, name: 'Dead-Stick Dawn', kind: 'landing', time: 'dawn', weather: 'calm',
    brief: 'Engine coughing, dawn breaking: glide home to Ridge Field and stop on the strip.',
    start: { x: -900, y: 750, z: 300, heading: -2.2, speed: 40 },
    fuel: 8, par: 240,
  },
  {
    id: 7, name: 'Snowline', kind: 'thermal', time: 'midday', weather: 'calm',
    brief: 'Ride Snowline to 1,900 m, above the white caps.',
    start: { x: 1400, y: 950, z: 700, heading: 0.8, speed: 46 },
    targetAltitude: 1900, fuel: 34, par: 300,
  },
  {
    id: 8, name: 'Coast Hopper', kind: 'gates', time: 'dusk', weather: 'breeze',
    brief: 'Eight dusk rings down the west coast. Watch the fuel gauge, not the sunset.',
    start: { x: -1900, y: 420, z: 2400, heading: 3.0, speed: 50 },
    gates: [gate(-2150, 400, 1750), gate(-2400, 380, 1100), gate(-2250, 360, 450),
            gate(-2450, 340, -200), gate(-2300, 330, -850), gate(-2550, 320, -1400),
            gate(-2100, 340, -1950), gate(-1700, 380, -2400)],
    fuel: 58, par: 320,
  },
  {
    id: 9, name: 'The Long Glide', kind: 'thermal', time: 'dusk', weather: 'calm',
    brief: 'From North Gate at dusk: climb to 1,600 m, then glide the island home.',
    start: { x: 0, y: 800, z: 2100, heading: 0.4, speed: 44 },
    targetAltitude: 1600, fuel: 22, par: 360,
  },
  {
    id: 10, name: 'Canyon Slalom', kind: 'gates', time: 'midday', weather: 'breeze',
    brief: 'Nine low rings, alternating walls. Bank hard, climb in the lifts between.',
    start: { x: -100, y: 350, z: -2400, heading: 0.2, speed: 54 },
    gates: [gate(250, 380, -1700), gate(600, 420, -1050), gate(380, 460, -400),
            gate(850, 500, 250), gate(600, 540, 900), gate(950, 580, 1500),
            gate(650, 640, 2050), gate(900, 700, 2550), gate(600, 780, 3050)],
    fuel: 66, par: 330,
  },
  {
    id: 11, name: 'Storm Warning', kind: 'storm', time: 'storm', weather: 'storm',
    brief: 'Front rolling in: four rings through the murk, then land before it hits.',
    start: { x: -1500, y: 600, z: -400, heading: 0.7, speed: 52 },
    gates: [gate(-800, 620, 200), gate(-100, 660, 800), gate(500, 700, 300),
            gate(-300, 640, -600)],
    fuel: 70, par: 330,
  },
  {
    id: 12, name: 'Night Mail', kind: 'gates', time: 'dusk', weather: 'calm',
    brief: 'Last light mail run: six lit rings, land by the strip lights.',
    start: { x: -2600, y: 260, z: -1900, heading: 0.35, speed: 48 },
    gates: [gate(-2000, 420, -1200), gate(-1400, 520, -500), gate(-700, 600, 200),
            gate(100, 660, 700), gate(-500, 600, 1300), gate(-1400, 480, 900)],
    fuel: 64, par: 360,
  },
  {
    id: 13, name: 'Peak Bagger', kind: 'gates', time: 'dawn', weather: 'breeze',
    brief: 'Dawn over the snowline: five high rings, stall country.',
    start: { x: 1200, y: 1250, z: -500, heading: 0.5, speed: 50 },
    gates: [gate(1800, 1400, 100), gate(2300, 1520, 800), gate(2550, 1580, 1500),
            gate(2200, 1480, 2150), gate(1650, 1320, 2600)],
    fuel: 60, par: 330,
  },
  {
    id: 14, name: 'The Grand Tour', kind: 'gates', time: 'midday', weather: 'breeze',
    brief: 'Twelve rings: canyon, ridge, coast, home. The whole island, one tank, every thermal.',
    start: { x: -2600, y: 300, z: -2100, heading: 0.5, speed: 50 },
    gates: [gate(-1700, 450, -1500), gate(-700, 550, -1100), gate(350, 500, -700),
            gate(950, 580, 100), gate(1500, 850, 700), gate(2150, 1250, 1300),
            gate(1900, 1150, 2100), gate(1100, 900, 2550), gate(200, 750, 2300),
            gate(-700, 650, 1600), gate(-1600, 520, 700), gate(-2250, 380, -300)],
    fuel: 88, par: 600,
  },
];

export function missionById(id) {
  return MISSIONS.find((m) => m.id === id) || MISSIONS[0];
}

// Medal thresholds from par time: gold under par, silver under 1.5x, bronze to finish.
export function medalFor(mission, seconds, finished) {
  if (!finished) return null;
  if (seconds <= mission.par) return 'GOLD';
  if (seconds <= mission.par * 1.5) return 'SILVER';
  return 'BRONZE';
}
