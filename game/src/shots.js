// shots.js — deterministic screenshot poses (?shot=cover|dawn|storm|board). Each pose
// is a real game state rendered by the normal pipeline, frozen mid-action so the
// maker's screenshots are reproducible: cover = thermal + ring + canyon at midday,
// dawn = stalling over the harbour coast, storm = rainy final approach to the strip,
// board = the 14-sortie mission board.

export const SHOT_POSES = {
  cover: {
    screen: 'flying', missionId: 14,
    flight: {
      x: 1780, y: 1105, z: 900, heading: 0.55, pitch: 0.13, roll: 0.48,
      speed: 44, throttle: 0.3, fuel: 16, damage: 6, verticalSpeed: 4.2,
      thermalLift: 5.1, thermalName: 'Snowline', inThermal: true, stalled: false,
      gateIndex: 5, gatesHit: 5, time: 342, bestAltitude: 1240,
      message: 'RING 5/12 ✓', messageTime: 2.4,
    },
    controls: { pitch: 0.4, roll: 0.7, throttleDelta: 0, brake: false },
  },
  dawn: {
    screen: 'flying', missionId: 3,
    flight: {
      x: -3480, y: 505, z: -320, heading: 0.45, pitch: 0.34, roll: -0.42,
      speed: 23.4, throttle: 0.88, fuel: 9, damage: 0, verticalSpeed: -6.4,
      thermalLift: 0, thermalName: null, inThermal: false, stalled: true,
      gateIndex: 1, gatesHit: 1, time: 96, bestAltitude: 520,
      message: '', messageTime: 0,
    },
    controls: { pitch: 0.8, roll: -0.6, throttleDelta: 0, brake: false },
  },
  storm: {
    screen: 'flying', missionId: 11,
    flight: {
      x: -2841, y: 302, z: -2741, heading: 0.27, pitch: -0.1, roll: 0.14,
      speed: 34, throttle: 0.38, fuel: 14, damage: 22, verticalSpeed: -2.6,
      thermalLift: 0, thermalName: null, inThermal: false, stalled: false,
      gateIndex: 4, gatesHit: 4, time: 264, bestAltitude: 810,
      message: 'ALL RINGS — LAND AT RIDGE FIELD', messageTime: 3,
    },
    controls: { pitch: -0.15, roll: 0.2, throttleDelta: 0, brake: false },
  },
  board: {
    screen: 'board', missionId: 14, selected: 13,
    medals: { 1: 'GOLD', 2: 'GOLD', 3: 'SILVER', 5: 'BRONZE', 6: 'SILVER' },
  },
};

export function shotFromUrl() {
  const params = new URLSearchParams(window.location.search);
  const name = params.get('shot');
  return name && SHOT_POSES[name] ? { name, pose: SHOT_POSES[name] } : null;
}
