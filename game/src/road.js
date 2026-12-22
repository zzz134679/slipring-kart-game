// SLIPRING KART — road building and projection: a classic segmented
// pseudo-3D track baked from the recipes in data.js, with item-box rows,
// coin lines, oil slicks, a golden shortcut strip and trackside scenery
// placed deterministically so every lap plays the same.

export const SEG_LEN = 200;          // world units per segment
export const RUMBLE = 3;             // segments per colour band
export const ROAD_W = 2100;          // road half-width in world units
export const CAM_H = 1180;           // camera height
export const CAM_DEPTH = 0.84;       // 1 / tan(fov/2)
export const DRAW_DIST = 150;        // segments drawn ahead
export const PLAYER_Z = CAM_H * CAM_DEPTH;
export const MAX_SPEED = SEG_LEN * 60; // world units per second

function easeInOut(a, b, t) { return a + (b - a) * (-Math.cos(t * Math.PI) / 2 + 0.5); }
function overlap(x1, w1, x2, w2, pct = 1) {
  const half = pct / 2;
  return !(x1 + w1 * half < x2 - w2 * half || x1 - w1 * half > x2 + w2 * half);
}
export { overlap };

function lastY(segments) {
  return segments.length === 0 ? 0 : segments[segments.length - 1].p2.y;
}

function addSegment(segments, curve, y) {
  const n = segments.length;
  segments.push({
    index: n,
    curve,
    p1: { x: 0, y: lastY(segments), z: n * SEG_LEN },
    p2: { x: 0, y, z: (n + 1) * SEG_LEN },
    sprites: [],   // {kind, offset, scale}
    boxes: [],     // {offset, active, respawnAt}
    coins: [],     // {offset, taken}
    oil: null,     // {offset}
    shortcut: 0,   // -1 left strip, +1 right strip, 0 none
    start: false, finish: false,
    fog: 0, clip: 0, looped: false,
    screen: null,
  });
}

function addRoad(segments, enter, hold, leave, curve, hill) {
  const startY = lastY(segments);
  const endY = startY + hill * SEG_LEN;
  const total = enter + hold + leave;
  for (let n = 0; n < enter; n++) {
    addSegment(segments, curve * (n / enter), easeInOut(startY, endY, n / total));
  }
  for (let n = 0; n < hold; n++) {
    addSegment(segments, curve, easeInOut(startY, endY, (enter + n) / total));
  }
  for (let n = 0; n < leave; n++) {
    addSegment(segments, curve * (1 - n / leave), easeInOut(startY, endY, (enter + hold + n) / total));
  }
}

// Small deterministic PRNG so scenery placement is stable per track.
function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const SCENERY = {
  islands: ['tree', 'lamp', 'island', 'tree', 'balloon', 'sign'],
  port: ['neonlamp', 'building', 'neonlamp', 'sign', 'building'],
  snow: ['pine', 'lamp', 'snowman', 'pine', 'sign'],
};

export function buildTrack(track, seed) {
  const segments = [];
  for (const [enter, hold, leave, curve, hill] of track.pieces) {
    addRoad(segments, enter, hold, leave, curve, hill);
  }
  // Flatten the run back to the start line so the loop joins cleanly.
  const flatStart = segments.length - 30;
  const y0 = segments[flatStart].p1.y;
  for (let i = flatStart; i < segments.length; i++) {
    const t = (i - flatStart) / 30;
    segments[i].p1.y = easeInOut(y0, 0, t);
    segments[i].p2.y = easeInOut(y0, 0, Math.min(1, t + 1 / 30));
    segments[i].curve *= 1 - t;
  }
  segments[0].p1.y = 0;

  const rand = seeded(seed);
  const kinds = SCENERY[track.scenery] || SCENERY.islands;
  const total = segments.length;

  // Trackside scenery on both verges.
  for (let i = 16; i < total; i += 4) {
    const seg = segments[i];
    if (rand() < 0.82) {
      seg.sprites.push({
        kind: kinds[Math.floor(rand() * kinds.length)],
        offset: (2.2 + rand() * 2.6) * (rand() < 0.5 ? -1 : 1),
        scale: 1.5 + rand() * 1.3,
      });
    }
    if (rand() < 0.45) {
      seg.sprites.push({
        kind: kinds[Math.floor(rand() * kinds.length)],
        offset: (3.2 + rand() * 3.4) * (rand() < 0.5 ? -1 : 1),
        scale: 2.4 + rand() * 1.8,
      });
    }
  }

  // Item-box rows: three across the road, the comeback engine of the race.
  const boxRows = [0.10, 0.30, 0.50, 0.70, 0.88];
  for (const frac of boxRows) {
    const i = Math.floor(total * frac);
    for (const offset of [-0.62, 0, 0.62]) {
      segments[i].boxes.push({ offset, active: true, respawnAt: 0 });
    }
  }

  // Coin lines arcing through corners reward the racing line.
  for (let arc = 0; arc < 7; arc++) {
    const start = Math.floor(total * (0.06 + arc * 0.135));
    const base = -0.55 + rand() * 1.1;
    for (let k = 0; k < 6; k++) {
      const seg = segments[(start + k * 3) % total];
      seg.coins.push({ offset: base + Math.sin(k / 5 * Math.PI) * 0.45, taken: false });
    }
  }

  // Oil slicks: hit one and you spin exactly once (shield/star save you).
  for (const frac of [0.22, 0.44, 0.63, 0.80]) {
    const i = Math.floor(total * frac);
    segments[i].oil = { offset: -0.45 + rand() * 0.9 };
  }

  // The golden shortcut: a glowing strip outside one long corner.
  // Ride it and the wind itself boosts you; a sign marks the entry.
  const shortStart = Math.floor(total * 0.545);
  const shortLen = Math.floor(total * 0.075);
  for (let i = shortStart; i < shortStart + shortLen; i++) {
    segments[i].shortcut = 1;
  }
  segments[shortStart - 6].sprites.push({ kind: 'shortcut-sign', offset: 1.55, scale: 1.15 });
  segments[shortStart - 14].sprites.push({ kind: 'shortcut-sign', offset: 1.55, scale: 1.15 });

  // Start/finish straight dressing.
  for (let i = 0; i < 6; i++) segments[i].start = i < 3;
  segments[2].finish = true;
  segments[2].sprites.push({ kind: 'arch', offset: -1.28, scale: 1.0 });
  segments[2].sprites.push({ kind: 'arch', offset: 1.28, scale: 1.0 });

  return {
    segments,
    length: total * SEG_LEN,
    count: total,
  };
}

export function findSegment(segments, z) {
  return segments[Math.floor(z / SEG_LEN) % segments.length];
}

// Project a world point into screen space (mutates and returns p.screen).
export function project(p, cameraX, cameraY, cameraZ, width, height) {
  const dz = p.z - cameraZ;
  p.camera = { x: (p.x || 0) - cameraX, y: p.y - cameraY, z: dz };
  p.screenScale = CAM_DEPTH / Math.max(1, dz);
  p.screen = {
    x: Math.round(width / 2 + p.screenScale * p.camera.x * width / 2),
    y: Math.round(height / 2 - p.screenScale * p.camera.y * height / 2),
    w: Math.round(p.screenScale * ROAD_W * width / 2),
  };
  return p.screen;
}

export function increase(start, increment, max) {
  let result = start + increment;
  while (result >= max) result -= max;
  while (result < 0) result += max;
  return result;
}

export function wrapDistance(ahead, behind, trackLength) {
  let d = ahead - behind;
  if (d < -trackLength / 2) d += trackLength;
  if (d > trackLength / 2) d -= trackLength;
  return d;
}
