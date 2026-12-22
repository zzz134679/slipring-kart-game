// SLIPRING KART 风环卡丁 — race logic and rendering.
//
// The one idea: every kart trails a glowing wind-ring. Thread your kart
// through the centre of a rival's ring and the slipstream slingshots you
// past them; chain rings without lifting off and the multiplier climbs.
// Around that: drift-boosts, item boxes that favour whoever is losing,
// oil slicks that spin you exactly once, a golden shortcut strip, and
// three tracks of three laps against seven rivals.
//
// Opens straight onto the grid — countdown, then racing. The first rival
// ahead is deliberately slow for the opening seconds so the first ring
// is threaded inside ten seconds, with the prompt on screen.

import { RACERS, ITEMS, TRACKS } from './data.js';
import {
  SEG_LEN, RUMBLE, ROAD_W, CAM_H, CAM_DEPTH, DRAW_DIST, PLAYER_Z,
  MAX_SPEED, buildTrack, findSegment, project, increase, wrapDistance,
} from './road.js';
import {
  drawKart, drawWindRing, drawItemBox, drawCoin, drawOilSlick, drawScenery,
} from './kart-art.js';
import { ensureAudio, setMuted, isMuted, engine, sfx } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const W = canvas.width;
const H = canvas.height;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;

const state = {
  mode: 'countdown',           // countdown | race | finished
  paused: false,
  frozen: false,               // screenshot staging holds the world still
  stageFx: null,
  trackIndex: 0,
  track: null,
  built: null,
  position: 0,                 // camera z along the track (wraps)
  playerX: 0,                  // -1..1 across the road, beyond = offroad
  speed: 0,
  steer: 0,
  progress: 0,                 // total race distance, never wraps
  lap: 1,
  lapArmed: false,
  raceTime: 0,
  lapStart: 0,
  lastLap: null,
  bestLap: null,
  rank: 8,
  prevRank: 8,
  item: null,
  itemRoulette: 0,
  boostUntil: 0,
  shieldUntil: 0,
  starUntil: 0,
  magnetUntil: 0,
  spinUntil: 0,
  inkScreenUntil: 0,
  drifting: false,
  driftDir: 0,
  driftCharge: 0,
  combo: 0,
  comboUntil: 0,
  sliprings: 0,
  coins: 0,
  score: 0,
  maxCombo: 0,
  shortcutInside: false,
  countdownT: 3.4,
  countShown: 4,
  finishAt: 0,
  finalRank: null,
  banner: '',
  bannerUntil: 0,
  prompt: '',
  promptUntil: 0,
  skyOffset: 0,
  hillOffset: 0,
  shake: 0,
  bumpCooldownUntil: 0,
  nearRingSfxAt: 0,
  aiAttackAt: 14,
  racers: [],
  particles: [],
  floaters: [],
  confetti: [],
  time: 0,
};

const keys = {};
let mouseSteer = 0;
let mouseDown = false;

// ---------------------------------------------------------------- setup

function resetRace(trackIndex) {
  state.trackIndex = trackIndex;
  state.track = TRACKS[trackIndex];
  state.built = buildTrack(state.track, 1234 + trackIndex * 777);
  state.mode = 'countdown';
  state.paused = false;
  state.frozen = false;
  state.stageFx = null;
  state.position = 0;
  state.playerX = 0;
  state.speed = 0;
  state.progress = 0;
  state.lap = 1;
  state.lapArmed = false;
  state.raceTime = 0;
  state.lapStart = 0;
  state.lastLap = null;
  state.bestLap = null;
  state.rank = 8;
  state.prevRank = 8;
  state.item = null;
  state.itemRoulette = 0;
  state.boostUntil = state.shieldUntil = state.starUntil = 0;
  state.magnetUntil = state.spinUntil = state.inkScreenUntil = 0;
  state.drifting = false;
  state.driftCharge = 0;
  state.combo = 0;
  state.comboUntil = 0;
  state.sliprings = 0;
  state.coins = 0;
  state.score = 0;
  state.maxCombo = 0;
  state.shortcutInside = false;
  state.countdownT = 3.4;
  state.countShown = 4;
  state.finalRank = null;
  state.banner = '';
  state.prompt = '';
  state.particles.length = 0;
  state.floaters.length = 0;
  state.confetti.length = 0;
  state.aiAttackAt = 16;
  state.bumpCooldownUntil = 0;
  state.oilCooldownUntil = 0;
  state.shake = 0;
  state.steer = 0;
  state.touchSteer = 0;
  state.touchDrift = false;
  state.finishTime = null;
  state.finishOrder = null;

  // Seven rivals on the grid ahead of you: two columns, staggered rows.
  // The nearest one (MOMO) is gentle off the line so your first wind-ring
  // is there to be threaded in the opening seconds.
  state.racers = RACERS.slice(1).map((racer, i) => ({
    racer,
    number: i + 2,
    progress: 3000 + i * 1000,
    offset: i % 2 === 0 ? -0.42 : 0.42,
    targetOffset: i % 2 === 0 ? -0.42 : 0.42,
    skill: 0.865 + (i / 6) * 0.075 + (i === 0 ? -0.02 : 0),
    wobble: Math.random() * Math.PI * 2,
    inkUntil: 0,
    spinUntil: 0,
    ringReadyAt: 0,
    finished: false,
    finishTime: null,
  }));
  updateRank();
}

function playerSegment() {
  return findSegment(state.built.segments, state.position + PLAYER_Z);
}

function speedPercent() {
  return clamp(state.speed / MAX_SPEED, 0, 1.4);
}

function boosting() {
  return state.raceTime < state.boostUntil || state.raceTime < state.starUntil;
}

function updateRank() {
  let rank = 1;
  for (const r of state.racers) if (r.progress > state.progress) rank++;
  state.prevRank = state.rank;
  state.rank = rank;
  return rank;
}

function showBanner(text, seconds = 1.8) {
  state.banner = text;
  state.bannerBorn = state.time;
  state.bannerUntil = state.time + seconds;
}
function showPrompt(text, seconds = 3) {
  state.prompt = text;
  state.promptUntil = state.time + seconds;
}
function addFloater(text, x, y, color = '#ffd93b', size = 34) {
  state.floaters.push({ text, x, y, color, size, born: state.time });
}
function burst(x, y, color, count = 26, power = 260) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = power * (0.35 + Math.random() * 0.85);
    state.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 90,
      life: 0.55 + Math.random() * 0.5, born: state.time, color,
      size: 3 + Math.random() * 6,
    });
  }
}

// ---------------------------------------------------------------- items

function rollItem() {
  // Comeback weighting: the further back you are, the stronger the pull.
  const back = state.rank; // 1..8
  const table = [
    ['boost', 30],
    ['shield', 22],
    ['magnet', 16 + back * 2],
    ['ink', 14 + back * 2],
    ['star', back >= 6 ? 16 : back >= 4 ? 7 : 2],
  ];
  let total = 0;
  for (const [, w] of table) total += w;
  let roll = Math.random() * total;
  for (const [id, w] of table) {
    roll -= w;
    if (roll <= 0) return id;
  }
  return 'boost';
}

function useItem() {
  if (state.mode !== 'race' || !state.item || state.itemRoulette > 0) return;
  const item = state.item;
  state.item = null;
  const now = state.raceTime;
  if (item === 'boost') {
    state.boostUntil = Math.max(state.boostUntil, now + 2.4);
    addFloater('涡轮加速!', W / 2, H * 0.62, '#ff8a1e', 40);
    sfx.boost();
  } else if (item === 'shield') {
    state.shieldUntil = now + 9;
    addFloater('风环护盾!', W / 2, H * 0.62, '#38b6ff', 40);
    sfx.shield();
  } else if (item === 'star') {
    state.starUntil = now + 6;
    state.boostUntil = Math.max(state.boostUntil, now + 6);
    addFloater('无敌星!', W / 2, H * 0.62, '#ffd93b', 44);
    sfx.fanfare();
  } else if (item === 'magnet') {
    state.magnetUntil = now + 11;
    addFloater('风环磁吸!', W / 2, H * 0.62, '#ff5a8a', 40);
    showPrompt('磁吸中：风环判定变宽，金币自动飞来', 3);
    sfx.shield();
  } else if (item === 'ink') {
    const ahead = state.racers
      .filter((r) => r.progress > state.progress)
      .sort((a, b) => a.progress - b.progress)[0];
    if (ahead) {
      ahead.inkUntil = now + 3.2;
      addFloater(`墨水弹命中 ${ahead.racer.name}!`, W / 2, H * 0.40, '#b9a7ff', 36);
      state.score += 150;
    } else {
      addFloater('墨水弹!', W / 2, H * 0.62, '#b9a7ff', 40);
    }
    sfx.inkHit();
  }
}

// ------------------------------------------------------------- slipring

function threadRing(rival) {
  const now = state.raceTime;
  rival.ringReadyAt = now + 5;
  state.combo = now < state.comboUntil ? state.combo + 1 : 1;
  state.comboUntil = now + 7;
  state.maxCombo = Math.max(state.maxCombo, state.combo);
  state.sliprings++;
  const boostSeconds = 1.5 + Math.min(state.combo, 6) * 0.45;
  state.boostUntil = Math.max(state.boostUntil, now + boostSeconds);
  state.speed = Math.min(state.speed * 1.16 + MAX_SPEED * 0.10, MAX_SPEED * 1.38);
  state.score += 300 * state.combo;
  burst(W / 2, H * 0.58, '#ffd93b', 34, 340);
  burst(W / 2, H * 0.58, '#8ce1ff', 20, 240);
  addFloater(
    state.combo > 1 ? `SLIPRING ×${state.combo} 弹射!` : 'SLIPRING 弹射!',
    W / 2, H * 0.34, '#ffd93b', state.combo > 1 ? 52 : 46,
  );
  if (state.sliprings === 1) {
    showPrompt('穿环成功! 连穿下一个风环，倍率更高', 3.5);
  }
  sfx.slipring(state.combo);
}

// ---------------------------------------------------------------- update

function updateRacers(dt) {
  const now = state.raceTime;
  const segments = state.built.segments;
  for (const r of state.racers) {
    if (r.finished) continue;
    const seg = findSegment(segments, r.progress);
    let target = MAX_SPEED * r.skill;
    // Corners cost speed; the leader is not a metronome.
    target *= 1 - Math.min(0.30, Math.abs(seg.curve) * 0.055);
    // Gentle rubber-banding keeps the pack — and its rings — in reach.
    const gap = r.progress - state.progress;
    if (gap > 16000) target *= 0.955;
    else if (gap < -12000) target *= 1.045;
    // The nearest rival dawdles off the line: first ring, first success.
    if (r === state.racers[0] && now < 9) target *= 0.80;
    if (now < r.inkUntil) target *= 0.52;
    if (now < r.spinUntil) target *= 0.30;
    r.speed = r.speed === undefined ? 0 : r.speed;
    const accel = target > r.speed ? MAX_SPEED * 0.16 : MAX_SPEED * 0.55;
    r.speed += clamp(target - r.speed, -accel * dt, accel * dt);
    r.progress += r.speed * dt;
    // Wander between racing lines, easing toward the inside of corners.
    r.wobble += dt * 0.35;
    if (Math.random() < dt * 0.25) {
      r.targetOffset = clamp(-seg.curve * 0.16 + (Math.random() - 0.5) * 0.9, -0.72, 0.72);
    }
    r.offset += clamp(r.targetOffset - r.offset, -dt * 0.55, dt * 0.55);
    if (r.progress >= state.track.laps * state.built.length + 3200) {
      r.finished = true;
      r.finishTime = now;
    }
  }
}

function updatePlayer(dt) {
  const now = state.raceTime;
  const seg = playerSegment();
  const startPosition = state.position;
  const pct = speedPercent();

  const steerInput = clamp(
    (keys.ArrowRight || keys.KeyD ? 1 : 0) - (keys.ArrowLeft || keys.KeyA ? 1 : 0) +
    (mouseDown ? mouseSteer : 0) + (state.touchSteer || 0), -1, 1,
  );
  state.steer = lerp(state.steer, steerInput, Math.min(1, dt * 10));

  const spinning = now < state.spinUntil;
  const driftKey = keys.ShiftLeft || keys.ShiftRight || keys.Space || state.touchDrift;

  // Drift: hold Shift/Space into a steer, charge, release for the boost.
  if (!state.drifting && driftKey && steerInput !== 0 && pct > 0.40 && !spinning) {
    state.drifting = true;
    state.driftDir = Math.sign(steerInput);
    state.driftCharge = 0;
  }
  if (state.drifting) {
    const tierBefore = state.driftCharge > 1.35 ? 2 : state.driftCharge > 0.65 ? 1 : 0;
    state.driftCharge += dt;
    const tierAfter = state.driftCharge > 1.35 ? 2 : state.driftCharge > 0.65 ? 1 : 0;
    if (tierAfter > tierBefore) sfx.driftTier(tierAfter);
    if (!driftKey || pct < 0.25 || spinning) {
      if (state.driftCharge > 1.35) {
        state.boostUntil = Math.max(state.boostUntil, now + 1.7);
        addFloater('金色漂移喷射!', W / 2, H * 0.66, '#ffd93b', 36);
        sfx.boost();
      } else if (state.driftCharge > 0.65) {
        state.boostUntil = Math.max(state.boostUntil, now + 0.95);
        addFloater('漂移喷射!', W / 2, H * 0.66, '#8ce1ff', 32);
        sfx.boost();
      }
      state.drifting = false;
      state.driftCharge = 0;
    }
  }

  // Steering: sharper while drifting, dead while spinning.
  const dx = dt * 2.15 * clamp(pct, 0, 1);
  if (!spinning) {
    state.playerX += state.steer * dx * (state.drifting ? 1.32 : 1);
  }
  // Centrifugal push throws you wide in fast corners.
  state.playerX -= dx * pct * seg.curve * 0.30;
  state.playerX = clamp(state.playerX, -2.6, 2.6);

  // Speed: auto-accelerate, brake on ↓/S, caps by state.
  const onShortcut = seg.shortcut !== 0 && state.playerX > 1.02 && state.playerX < 1.92;
  const offroad = Math.abs(state.playerX) > 1 && !onShortcut;
  let cap = MAX_SPEED;
  if (boosting()) cap = MAX_SPEED * 1.36;
  if (onShortcut) cap = Math.max(cap, MAX_SPEED * 1.20);
  if (offroad && pct > 0.30) cap = Math.min(cap, MAX_SPEED * 0.42);
  if (now < state.inkScreenUntil) cap = Math.min(cap, MAX_SPEED * 0.62);
  if (spinning) cap = MAX_SPEED * 0.22;

  const braking = keys.ArrowDown || keys.KeyS;
  if (braking) {
    state.speed -= MAX_SPEED * 0.85 * dt;
  } else if (state.speed < cap) {
    state.speed += (MAX_SPEED / 4.6) * dt * (boosting() ? 1.7 : 1);
  } else {
    state.speed -= MAX_SPEED * 0.38 * dt;
  }
  if (state.drifting) state.speed -= MAX_SPEED * 0.05 * dt;
  state.speed = clamp(state.speed, 0, MAX_SPEED * 1.42);

  // Shortcut strip: the wind itself carries you.
  if (onShortcut && pct > 0.35) {
    if (!state.shortcutInside) {
      state.shortcutInside = true;
      addFloater('风环捷径!', W / 2, H * 0.40, '#ffd93b', 42);
      showPrompt('捷径上保持不掉下去，风会推着你走', 2.6);
      state.score += 200;
      sfx.boost();
    }
    state.score += Math.round(90 * dt);
    if (Math.random() < 0.6) {
      state.particles.push({
        x: W / 2 + (Math.random() - 0.5) * 240, y: H * 0.86,
        vx: (Math.random() - 0.5) * 80, vy: -160 - Math.random() * 140,
        life: 0.5, born: state.time, color: '#ffd93b', size: 4 + Math.random() * 5,
      });
    }
  } else {
    state.shortcutInside = false;
  }
  if (offroad && pct > 0.3) state.shake = Math.max(state.shake, 3.2);

  // Advance along the track; laps arm after half a lap, count on wrap.
  state.position = increase(state.position, dt * state.speed, state.built.length);
  state.progress += dt * state.speed;
  if (state.position > state.built.length * 0.5) state.lapArmed = true;
  if (state.lapArmed && state.position < startPosition) {
    state.lapArmed = false;
    const lapTime = now - state.lapStart;
    state.lapStart = now;
    if (state.lap >= 1 && lapTime > 8) {
      state.lastLap = lapTime;
      state.bestLap = state.bestLap === null ? lapTime : Math.min(state.bestLap, lapTime);
    }
    state.lap++;
    for (const s of state.built.segments) for (const c of s.coins) c.taken = false;
    if (state.lap > state.track.laps) {
      finishRace();
    } else if (state.lap === state.track.laps) {
      showBanner('FINAL LAP 最后一圈!', 2.2);
      sfx.lap(true);
    } else {
      showBanner(`LAP ${state.lap} / ${state.track.laps}`, 1.8);
      sfx.lap(false);
    }
  }

  // Wind-rings: thread the centre of a rival's ring to slingshot past.
  const catchWidth = now < state.magnetUntil ? 0.78 : 0.46;
  let nearestHot = null;
  for (const r of state.racers) {
    const ringProgress = r.progress - 680;
    const rel = ringProgress - state.progress;
    const aligned = Math.abs(state.playerX - r.offset) < catchWidth;
    if (rel > -140 && rel < state.speed * dt + 90 && aligned &&
        pct > 0.28 && now >= r.ringReadyAt && !spinning) {
      threadRing(r);
    } else if (rel > 0 && rel < 3000 && aligned && now >= r.ringReadyAt) {
      nearestHot = r;
    }
    // Kart-to-kart contact.
    const gap = r.progress - state.progress;
    if (Math.abs(gap) < 300 && Math.abs(state.playerX - r.offset) < 0.44 &&
        now >= state.bumpCooldownUntil) {
      state.bumpCooldownUntil = now + 0.7;
      if (now < state.starUntil) {
        r.spinUntil = now + 1.6;
        addFloater(`撞飞 ${r.racer.name}!`, W / 2, H * 0.44, '#ffd93b', 36);
        state.score += 250;
        burst(W / 2, H * 0.66, '#ffd93b', 22, 280);
        sfx.bump();
      } else {
        state.speed *= 0.80;
        state.playerX += (state.playerX < r.offset ? -1 : 1) * 0.16;
        state.shake = Math.max(state.shake, 5);
        sfx.bump();
      }
    }
  }
  if (nearestHot && state.sliprings === 0) {
    showPrompt('对准金色风环中心，穿过去!', 0.4);
  }
  if (nearestHot && state.time > state.nearRingSfxAt) {
    state.nearRingSfxAt = state.time + 0.55;
    sfx.nearRing();
  }

  // Item boxes, coins, oil on the player's segment and the one just
  // crossed (at boost speed a frame can span more than one segment).
  const segsHere = [seg];
  const prevSeg = state.built.segments[(seg.index - 1 + state.built.segments.length) % state.built.segments.length];
  if (prevSeg !== seg) segsHere.push(prevSeg);
  for (const here of segsHere) {
  for (const box of here.boxes) {
    if (!box.active && now >= box.respawnAt) box.active = true;
    if (box.active && Math.abs(state.playerX - box.offset) < 0.38 && !state.item) {
      box.active = false;
      box.respawnAt = now + 9;
      state.item = rollItem();
      state.itemRoulette = 0.85;
      sfx.itemBox();
    }
  }
  for (const coin of here.coins) {
    const reach = now < state.magnetUntil ? 1.0 : 0.34;
    if (!coin.taken && Math.abs(state.playerX - coin.offset) < reach) {
      coin.taken = true;
      state.coins++;
      state.score += 50;
      sfx.coin();
    }
  }
  if (here.oil && Math.abs(state.playerX - here.oil.offset) < 0.34 &&
      pct > 0.3 && !spinning && now >= (state.oilCooldownUntil || 0)) {
    state.oilCooldownUntil = now + 2.5;
    if (now < state.shieldUntil || now < state.starUntil) {
      state.shieldUntil = 0;
      addFloater('护盾挡下了油渍!', W / 2, H * 0.6, '#38b6ff', 34);
      sfx.shield();
    } else {
      state.spinUntil = now + 1.15;
      state.combo = 0;
      state.shake = Math.max(state.shake, 6);
      addFloater('油渍打滑!', W / 2, H * 0.6, '#b9a7ff', 38);
      sfx.spin();
    }
  }

  }

  // A rival behind may ink you when you run near the front.
  if (now > state.aiAttackAt && state.rank <= 4) {
    state.aiAttackAt = now + 11 + Math.random() * 7;
    const behind = state.racers.some(
      (r) => state.progress - r.progress > 400 && state.progress - r.progress < 4200,
    );
    if (behind && Math.random() < 0.75) {
      if (now < state.shieldUntil || now < state.starUntil) {
        state.shieldUntil = 0;
        addFloater('护盾挡下了墨水弹!', W / 2, H * 0.42, '#38b6ff', 34);
        sfx.shield();
      } else {
        state.inkScreenUntil = now + 2.3;
        addFloater('被墨水弹击中!', W / 2, H * 0.42, '#b9a7ff', 38);
        state.shake = Math.max(state.shake, 5);
        sfx.inkHit();
      }
    }
  }

  if (now >= state.comboUntil) state.combo = 0;
  if (state.itemRoulette > 0) state.itemRoulette -= dt;

  const rankBefore = state.rank;
  updateRank();
  if (state.rank < rankBefore && state.raceTime > 4) sfx.overtake();
}

function finishRace() {
  state.mode = 'finished';
  state.finishAt = state.time;
  state.finishTime = state.raceTime;
  updateRank();
  state.finalRank = state.rank;
  state.finishOrder = [
    { name: 'YOU', body: RACERS[0].body, progress: state.progress, you: true },
    ...state.racers.map((r) => ({ name: r.racer.name, body: r.racer.body, progress: r.progress })),
  ].sort((a, b) => b.progress - a.progress);
  state.score += Math.max(0, (9 - state.finalRank)) * 500;
  showBanner(state.finalRank === 1 ? '🏆 1st — CHAMPION!' : `FINISH — 第 ${state.finalRank} 名`, 4);
  for (let i = 0; i < 130; i++) {
    state.confetti.push({
      x: Math.random() * W, y: -30 - Math.random() * H * 0.5,
      vx: (Math.random() - 0.5) * 90, vy: 130 + Math.random() * 190,
      rot: Math.random() * Math.PI, vr: (Math.random() - 0.5) * 9,
      color: ['#ffd93b', '#ff5a8a', '#38b6ff', '#2fd67a', '#ff7a1a'][i % 5],
      size: 6 + Math.random() * 8,
    });
  }
  sfx.fanfare();
}

function update(dt) {
  state.time += dt;
  // Particles and floaters always live, even while staging a screenshot.
  state.particles = state.particles.filter((p) => state.time - p.born < p.life);
  for (const p of state.particles) {
    p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 520 * dt;
  }
  state.floaters = state.floaters.filter((f) => state.time - f.born < 1.5);
  for (const c of state.confetti) {
    c.x += c.vx * dt; c.y += c.vy * dt; c.rot += c.vr * dt;
    if (c.y > H + 30) { c.y = -30; c.x = Math.random() * W; }
  }
  if (state.stageFx === 'drift' && Math.random() < 0.9) {
    const gold = true;
    state.particles.push({
      x: W / 2 - 130 + Math.random() * 60, y: H - 60,
      vx: -260 - Math.random() * 200, vy: -60 - Math.random() * 130,
      life: 0.45, born: state.time,
      color: gold ? '#ffd93b' : '#8ce1ff', size: 3 + Math.random() * 5,
    });
  }
  if (state.frozen || state.paused) {
    engine(0, false, false);
    return;
  }

  if (state.mode === 'countdown') {
    state.countdownT -= dt;
    const shown = Math.ceil(state.countdownT - 0.4);
    if (shown !== state.countShown && shown >= 0) {
      state.countShown = shown;
      sfx.count(shown === 0);
      if (shown === 0) {
        state.mode = 'race';
        state.raceTime = 0;
        state.lapStart = 0;
        showBanner('GO!', 1.1);
        showPrompt('穿过对手尾后的金色风环 = 弹射超车!', 4.5);
      }
    }
    engine(0.12, false, true);
    return;
  }

  if (state.mode === 'race' || state.mode === 'finished') {
    state.raceTime += dt;
    updateRacers(dt);
    if (state.mode === 'race') updatePlayer(dt);
    else {
      // Victory cruise: keep rolling under the confetti.
      state.speed = Math.max(state.speed - MAX_SPEED * 0.10 * dt, MAX_SPEED * 0.45);
      state.position = increase(state.position, dt * state.speed, state.built.length);
      state.progress += dt * state.speed;
    }
    const seg = playerSegment();
    state.skyOffset += seg.curve * speedPercent() * dt * 0.55;
    state.hillOffset += seg.curve * speedPercent() * dt * 1.5;
    state.shake = Math.max(0, state.shake - dt * 26);
    engine(speedPercent(), boosting(), true);
  }
}

// ---------------------------------------------------------------- render

function polygon(x1, y1, x2, y2, x3, y3, x4, y4, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3); ctx.lineTo(x4, y4);
  ctx.closePath(); ctx.fill();
}

function drawSky() {
  const pal = state.track.palette;
  const grad = ctx.createLinearGradient(0, 0, 0, H * 0.72);
  grad.addColorStop(0, pal.skyTop);
  grad.addColorStop(0.55, pal.skyMid);
  grad.addColorStop(1, pal.skyLow);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // Sun / moon with a soft halo.
  const sunX = W * 0.78 - (state.skyOffset * 12 % 60);
  const sunY = H * 0.16;
  const halo = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 150);
  halo.addColorStop(0, 'rgba(255,246,200,0.95)');
  halo.addColorStop(0.35, 'rgba(255,240,180,0.45)');
  halo.addColorStop(1, 'rgba(255,240,180,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(sunX - 160, sunY - 160, 320, 320);
  ctx.fillStyle = pal.sun;
  ctx.beginPath(); ctx.arc(sunX, sunY, 40, 0, Math.PI * 2); ctx.fill();

  // Clouds drifting with the corners (two parallax layers).
  ctx.fillStyle = 'rgba(255,255,255,0.88)';
  for (let layer = 0; layer < 2; layer++) {
    const off = (state.skyOffset * (layer ? 46 : 22)) % (W + 420);
    for (let i = 0; i < 6; i++) {
      const cx = ((i * 317 + layer * 170 - off) % (W + 420) + W + 420) % (W + 420) - 210;
      const cy = 52 + layer * 74 + (i % 3) * 30;
      const s = layer ? 1.25 : 0.8;
      ctx.globalAlpha = layer ? 0.92 : 0.6;
      for (const [dx, dy, r] of [[0, 0, 34], [-38, 8, 24], [40, 9, 26], [4, -14, 26]]) {
        ctx.beginPath();
        ctx.ellipse(cx + dx * s, cy + dy * s, r * 1.7 * s, r * 0.62 * s, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  ctx.globalAlpha = 1;

  // Far and near silhouette ranges, sliding against the steering.
  for (const [color, base, amp, speed, seed] of [
    [pal.far, H * 0.56, 120, 30, 7],
    [pal.near, H * 0.63, 88, 62, 13],
  ]) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, H);
    const off = (state.hillOffset * speed) % 360;
    for (let x = -360; x <= W + 360; x += 90) {
      const px = x - off;
      const peak = base - amp * (0.45 + 0.55 * Math.abs(Math.sin((x / 90 + seed) * 1.7)));
      ctx.lineTo(px + 45, peak);
      ctx.lineTo(px + 90, base - amp * 0.18);
    }
    ctx.lineTo(W, H);
    ctx.closePath(); ctx.fill();
  }
  // Cloud sea / ground wash below the horizon.
  ctx.fillStyle = pal.groundB;
  ctx.fillRect(0, H * 0.62, W, H * 0.38);
}

function renderSegment(seg, x1, y1, w1, x2, y2, w2) {
  const pal = state.track.palette;
  const band = Math.floor(seg.index / RUMBLE) % 2 === 0;
  // Ground band.
  ctx.fillStyle = band ? pal.groundA : pal.groundB;
  ctx.fillRect(0, y2, W, y1 - y2);
  // Golden shortcut strip hugging the right verge.
  if (seg.shortcut) {
    const sx1 = x1 + w1 * 1.04, sx2 = x2 + w2 * 1.04;
    const sw1 = w1 * 0.92, sw2 = w2 * 0.92;
    polygon(sx1, y1, sx1 + sw1, y1, sx2 + sw2, y2, sx2, y2,
      band ? '#ffb52e' : '#f59a1d');
    polygon(sx1 + sw1 * 0.42, y1, sx1 + sw1 * 0.58, y1,
      sx2 + sw2 * 0.58, y2, sx2 + sw2 * 0.42, y2, 'rgba(255,255,255,0.75)');
  }
  // Rumble strips and road.
  const r1 = w1 * 1.14, r2 = w2 * 1.14;
  polygon(x1 - r1, y1, x1 + r1, y1, x2 + r2, y2, x2 - r2, y2,
    band ? pal.rumbleA : pal.rumbleB);
  polygon(x1 - w1, y1, x1 + w1, y1, x2 + w2, y2, x2 - w2, y2,
    band ? pal.roadA : pal.roadB);
  // Start/finish chequer band.
  if (seg.finish) {
    const cols = 8;
    for (let c = 0; c < cols; c++) {
      const a = -1 + (c / cols) * 2;
      const b = -1 + ((c + 1) / cols) * 2;
      polygon(x1 + w1 * a, y1, x1 + w1 * b, y1, x2 + w2 * b, y2, x2 + w2 * a, y2,
        c % 2 ? '#141926' : '#ffffff');
    }
  } else if (band) {
    // Lane dashes.
    for (const laneX of [-0.34, 0.34]) {
      const lw1 = w1 * 0.028, lw2 = w2 * 0.028;
      polygon(x1 + w1 * laneX - lw1, y1, x1 + w1 * laneX + lw1, y1,
        x2 + w2 * laneX + lw2, y2, x2 + w2 * laneX - lw2, y2, pal.lane);
    }
  }
  // Fog melts the far end into the sky.
  if (seg.fog > 0.02) {
    ctx.globalAlpha = seg.fog;
    ctx.fillStyle = pal.fog;
    ctx.fillRect(0, y2, W, y1 - y2);
    ctx.globalAlpha = 1;
  }
}

function segScreenPos(seg, offset) {
  // Screen point on a segment at a lateral offset (-1..1 = road edges).
  const p = seg.p1;
  return {
    x: p.screen.x + p.screenScale * offset * ROAD_W * W / 2,
    y: p.screen.y,
    scale: p.screenScale,
    roadHalfW: p.screen.w,
  };
}

function renderWorld() {
  const segments = state.built.segments;
  const base = findSegment(segments, state.position);
  const basePercent = (state.position % SEG_LEN) / SEG_LEN;
  const playerSeg = playerSegment();
  const playerPercent = ((state.position + PLAYER_Z) % SEG_LEN) / SEG_LEN;
  const playerY = lerp(playerSeg.p1.y, playerSeg.p2.y, playerPercent);
  let maxY = H;
  let x = 0;
  let dx = -(base.curve * basePercent);

  for (let n = 0; n < DRAW_DIST; n++) {
    const seg = segments[(base.index + n) % segments.length];
    seg.looped = seg.index < base.index;
    seg.fog = Math.pow(n / DRAW_DIST, 2.1) * 0.92;
    seg.clip = maxY;
    const camZ = state.position - (seg.looped ? state.built.length : 0);
    project(seg.p1, state.playerX * ROAD_W - x, CAM_H + playerY, camZ, W, H);
    project(seg.p2, state.playerX * ROAD_W - x - dx, CAM_H + playerY, camZ, W, H);
    x += dx;
    dx += seg.curve;
    seg.rendered = false;
    if (seg.p1.camera.z <= CAM_DEPTH ||
        seg.p2.screen.y >= seg.p1.screen.y ||
        seg.p2.screen.y >= maxY) {
      continue;
    }
    renderSegment(seg, seg.p1.screen.x, seg.p1.screen.y, seg.p1.screen.w,
      seg.p2.screen.x, seg.p2.screen.y, seg.p2.screen.w);
    seg.rendered = true;
    maxY = seg.p1.screen.y;
  }

  // Sprites, pickups, rings and rival karts, far to near.
  const now = state.raceTime;
  for (let n = DRAW_DIST - 1; n >= 0; n--) {
    const seg = segments[(base.index + n) % segments.length];
    if (!seg.rendered) continue;
    const clipH = seg.clip;

    const drawClipped = (fn) => {
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, W, clipH);
      ctx.clip();
      fn();
      ctx.restore();
    };

    for (const sprite of seg.sprites) {
      const pos = segScreenPos(seg, sprite.offset);
      const w = Math.min(248, pos.roadHalfW * 0.55 * sprite.scale);
      if (w < 4 || pos.x < -w * 2 || pos.x > W + w * 2) continue;
      drawClipped(() => drawScenery(ctx, sprite.kind, pos.x, pos.y, w, state.time));
    }
    if (seg.oil) {
      const pos = segScreenPos(seg, seg.oil.offset);
      drawClipped(() => drawOilSlick(ctx, pos.x, pos.y, pos.roadHalfW * 0.50));
    }
    for (const coin of seg.coins) {
      if (coin.taken) continue;
      const pos = segScreenPos(seg, coin.offset);
      const w = pos.roadHalfW * 0.13;
      if (w > 3) drawClipped(() => drawCoin(ctx, pos.x, pos.y - w * 1.5, w, state.time));
    }
    for (const box of seg.boxes) {
      if (!box.active) continue;
      const pos = segScreenPos(seg, box.offset);
      const w = pos.roadHalfW * 0.23;
      if (w > 5) drawClipped(() => drawItemBox(ctx, pos.x, pos.y - w * 1.15, w, state.time));
    }

    // Wind-rings first (they sit behind their kart, nearer the camera),
    // then the karts themselves.
    for (const r of state.racers) {
      const ringRel = (r.progress - 680) - state.progress;
      if (ringRel < -400 || ringRel > DRAW_DIST * SEG_LEN) continue;
      const ringSeg = findSegment(segments, r.progress - 680);
      if (ringSeg !== seg || now < r.ringReadyAt) continue;
      const pos = segScreenPos(seg, r.offset);
      const w = pos.roadHalfW * 0.37;
      if (w < 8) continue;
      const rel = (r.progress - 680) - state.progress;
      const hot = rel > 0 && rel < 3200 &&
        Math.abs(state.playerX - r.offset) < (now < state.magnetUntil ? 0.78 : 0.46);
      drawClipped(() => drawWindRing(ctx, pos.x, pos.y - w * 0.52, w, hot, state.time));
    }
    for (const r of state.racers) {
      const kartRel = r.progress - state.progress;
      if (kartRel < -600 || kartRel > DRAW_DIST * SEG_LEN) continue;
      const kartSeg = findSegment(segments, r.progress);
      if (kartSeg !== seg) continue;
      const pos = segScreenPos(seg, r.offset);
      const w = pos.roadHalfW * 0.37;
      if (w < 6 || pos.x < -w || pos.x > W + w) continue;
      const bounce = Math.sin(state.time * 17 + r.wobble * 9) * speedPercent();
      drawClipped(() => drawKart(ctx, pos.x, pos.y, w, r.racer, {
        number: r.number,
        name: r.racer.name,
        bounce,
        ink: now < r.inkUntil ? 1 : 0,
        spin: now < r.spinUntil ? (r.spinUntil - now) * 9 : 0,
        boost: false,
      }));
    }
  }
}

function renderPlayer() {
  const now = state.raceTime;
  const pct = speedPercent();
  const bounce = Math.sin(state.time * 21) * pct * (Math.abs(state.playerX) > 1 ? 2.2 : 1);
  const w = 322 - pct * 26;
  const x = W / 2 + state.steer * 26;
  const y = H - 6 + bounce * 3;
  // Drift smoke and sparks at the rear wheels.
  if (state.drifting) {
    const tier = state.driftCharge > 1.35 ? '#ffd93b' : state.driftCharge > 0.65 ? '#8ce1ff' : '#ffffff';
    for (let i = 0; i < 3; i++) {
      state.particles.push({
        x: x - state.driftDir * 120 + (Math.random() - 0.5) * 70,
        y: y - 18 + Math.random() * 16,
        vx: -state.driftDir * (160 + Math.random() * 220),
        vy: -40 - Math.random() * 120,
        life: 0.4, born: state.time, color: tier, size: 3 + Math.random() * 5,
      });
    }
  }
  drawKart(ctx, x, y, w, RACERS[0], {
    number: 1,
    lean: state.steer,
    drift: state.drifting ? state.driftDir : state.steer * 0.35,
    bounce,
    boost: boosting(),
    shield: now < state.shieldUntil,
    star: now < state.starUntil,
    ink: now < state.inkScreenUntil ? 0.7 : 0,
    spin: now < state.spinUntil ? (state.spinUntil - now) * 10 : 0,
  });
  // Speed lines while the slingshot throws you forward.
  if (boosting() && pct > 0.7) {
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2 + state.time * 2.4;
      const r1 = 300 + (i % 3) * 90;
      const r2 = r1 + 70 + pct * 90;
      ctx.beginPath();
      ctx.moveTo(W / 2 + Math.cos(a) * r1 * 1.35, H * 0.52 + Math.sin(a) * r1 * 0.72);
      ctx.lineTo(W / 2 + Math.cos(a) * r2 * 1.35, H * 0.52 + Math.sin(a) * r2 * 0.72);
      ctx.stroke();
    }
  }
  // Ink on the visor: blotches that slide away.
  if (now < state.inkScreenUntil) {
    const fade = clamp((state.inkScreenUntil - now) / 2.3, 0, 1);
    ctx.fillStyle = `rgba(22,14,46,${0.82 * fade})`;
    for (const [bx, by, br] of [[0.30, 0.30, 120], [0.68, 0.24, 95], [0.52, 0.55, 80], [0.16, 0.62, 70], [0.84, 0.58, 88]]) {
      ctx.beginPath();
      ctx.ellipse(W * bx, H * by + (1 - fade) * 90, br, br * 0.72, 0.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function pill(x, y, w, h, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, h / 2);
  ctx.fill();
}

function fmtTime(t) {
  if (t === null || t === undefined) return '--:--.-';
  const total = Math.round(t * 10) / 10;
  const m = Math.floor(total / 60);
  const s = total - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}

function renderHUD() {
  const now = state.raceTime;
  ctx.textBaseline = 'middle';

  // Lap counter + race clock, top left.
  pill(18, 16, 236, 58, 'rgba(10,16,40,0.66)');
  ctx.fillStyle = '#ffd93b';
  ctx.font = '900 30px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`LAP ${Math.min(state.lap, state.track.laps)}/${state.track.laps}`, 36, 46);
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = '700 17px system-ui, sans-serif';
  ctx.fillText(fmtTime(state.mode === 'finished' && state.finishTime !== null ? state.finishTime : now), 176, 46);

  // Position, top right — big enough to read at thumbnail size.
  pill(W - 196, 16, 178, 58, 'rgba(10,16,40,0.66)');
  ctx.textAlign = 'center';
  ctx.fillStyle = state.rank === 1 ? '#ffd93b' : '#ffffff';
  ctx.font = '900 36px system-ui, sans-serif';
  const ord = ['1st', '2nd', '3rd'][state.rank - 1] || `${state.rank}th`;
  ctx.fillText(ord, W - 128, 47);
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = '700 16px system-ui, sans-serif';
  ctx.fillText('/ 8', W - 62, 50);

  // Combo meter under the top centre.
  if (state.combo > 0 && now < state.comboUntil) {
    const remain = clamp((state.comboUntil - now) / 7, 0, 1);
    pill(W / 2 - 130, 16, 260, 44, 'rgba(90,52,0,0.72)');
    ctx.fillStyle = '#ffd93b';
    ctx.font = '900 25px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`风环连穿 ×${state.combo}`, W / 2, 34);
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.fillRect(W / 2 - 110, 52, 220, 5);
    ctx.fillStyle = '#ffd93b';
    ctx.fillRect(W / 2 - 110, 52, 220 * remain, 5);
  }

  // Item slot, bottom right, with the key that fires it.
  const ix = W - 148, iy = H - 148;
  ctx.fillStyle = 'rgba(10,16,40,0.66)';
  ctx.beginPath(); ctx.roundRect(ix, iy, 128, 128, 20); ctx.fill();
  ctx.strokeStyle = state.item ? ITEMS[state.item].color : 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.roundRect(ix, iy, 128, 128, 20); ctx.stroke();
  ctx.textAlign = 'center';
  if (state.item && state.itemRoulette > 0) {
    const ids = Object.keys(ITEMS);
    const shown = ITEMS[ids[Math.floor(state.time * 14) % ids.length]];
    ctx.fillStyle = shown.color;
    ctx.font = '900 26px system-ui, sans-serif';
    ctx.fillText(shown.label, ix + 64, iy + 56);
    ctx.fillStyle = '#fff';
    ctx.font = '700 17px system-ui, sans-serif';
    ctx.fillText('抽取中…', ix + 64, iy + 92);
  } else if (state.item) {
    const item = ITEMS[state.item];
    ctx.fillStyle = item.color;
    ctx.font = '900 27px system-ui, sans-serif';
    ctx.fillText(item.label, ix + 64, iy + 48);
    ctx.fillStyle = '#fff';
    ctx.font = '800 21px system-ui, sans-serif';
    ctx.fillText(item.cn, ix + 64, iy + 82);
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.font = '700 15px system-ui, sans-serif';
    ctx.fillText('按 E 使用', ix + 64, iy + 108);
  } else {
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.font = '900 34px system-ui, sans-serif';
    ctx.fillText('?', ix + 64, iy + 52);
    ctx.font = '700 16px system-ui, sans-serif';
    ctx.fillText('吃道具箱', ix + 64, iy + 92);
  }

  // Speedometer above the item slot.
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 44px system-ui, sans-serif';
  ctx.shadowColor = 'rgba(10,16,40,0.8)'; ctx.shadowBlur = 8;
  ctx.fillText(String(Math.round(speedPercent() * 168)), W - 92, H - 178);
  ctx.font = '800 18px system-ui, sans-serif';
  ctx.fillText('km/h', W - 24, H - 170);
  ctx.shadowBlur = 0;

  // Race progress rail, bottom left: every kart a dot, flag at the end.
  const railX = 26, railY = H - 44, railW = 330;
  pill(railX - 8, railY - 20, railW + 52, 42, 'rgba(10,16,40,0.55)');
  ctx.strokeStyle = 'rgba(255,255,255,0.65)';
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(railX, railY); ctx.lineTo(railX + railW, railY); ctx.stroke();
  const totalDist = state.track.laps * state.built.length + 3200;
  const dot = (progress, color, r, ring) => {
    const px = railX + clamp(progress / totalDist, 0, 1) * railW;
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(px, railY, r, 0, Math.PI * 2); ctx.fill();
    if (ring) {
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(px, railY, r + 2.5, 0, Math.PI * 2); ctx.stroke();
    }
  };
  for (const r of state.racers) dot(r.progress, r.racer.body, 6, false);
  dot(state.progress, RACERS[0].body, 8, true);
  ctx.font = '20px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('🏁', railX + railW + 8, railY + 1);
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.font = '800 16px system-ui, sans-serif';
  ctx.fillText(`🪙 ${state.coins}   分数 ${state.score}`, railX, railY - 34);

  // Contextual prompt pill.
  if (state.prompt && state.time < state.promptUntil && state.mode === 'race') {
    ctx.font = '800 24px system-ui, sans-serif';
    const tw = ctx.measureText(state.prompt).width + 52;
    pill(W / 2 - tw / 2, 76, tw, 46, 'rgba(10,16,40,0.72)');
    ctx.fillStyle = '#ffe9a8';
    ctx.textAlign = 'center';
    ctx.fillText(state.prompt, W / 2, 100);
  }

  // Controls line while it is still news.
  if (state.mode === 'countdown' || now < 11) {
    const line = '←→ / A D 转向 · Shift 漂移蓄力 · E 用道具 · 穿过金色风环弹射超车';
    ctx.font = '800 21px system-ui, sans-serif';
    const tw = ctx.measureText(line).width + 48;
    pill(W / 2 - tw / 2, H - 52, tw, 40, 'rgba(10,16,40,0.62)');
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.fillText(line, W / 2, H - 31);
  }
}

function renderOverlays() {
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  if (state.mode === 'countdown') {
    // Title block over the grid: name, track, the one mechanic.
    ctx.fillStyle = 'rgba(10,16,40,0.45)';
    ctx.beginPath(); ctx.roundRect(W / 2 - 430, 54, 860, 158, 24); ctx.fill();
    ctx.fillStyle = '#ffd93b';
    ctx.font = '900 58px system-ui, sans-serif';
    ctx.fillText('SLIPRING KART 风环卡丁', W / 2, 104);
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 27px system-ui, sans-serif';
    ctx.fillText(`${state.track.name} · ${state.track.cn} · ${state.track.laps} 圈`, W / 2, 150);
    ctx.fillStyle = '#ffe9a8';
    ctx.font = '800 24px system-ui, sans-serif';
    ctx.fillText('穿过对手尾后的金色风环 = 弹射超车 · 连穿倍率翻倍', W / 2, 188);
    const n = Math.ceil(state.countdownT - 0.4);
    if (n >= 1 && n <= 3) {
      ctx.font = '900 150px system-ui, sans-serif';
      ctx.fillStyle = '#ffffff';
      ctx.shadowColor = 'rgba(255,150,30,0.9)'; ctx.shadowBlur = 34;
      ctx.fillText(String(n), W / 2, H * 0.52);
      ctx.shadowBlur = 0;
    }
  }

  if (state.banner && state.time < state.bannerUntil) {
    const age = clamp((state.time - (state.bannerBorn || 0)) / 0.5, 0, 1);
    const scale = 1 + Math.max(0, 0.25 - age) * 1.4;
    ctx.save();
    ctx.translate(W / 2, H * 0.30);
    ctx.scale(scale, scale);
    ctx.font = '900 64px system-ui, sans-serif';
    ctx.lineWidth = 10;
    ctx.strokeStyle = 'rgba(10,16,40,0.85)';
    ctx.strokeText(state.banner, 0, 0);
    ctx.fillStyle = '#ffd93b';
    ctx.fillText(state.banner, 0, 0);
    ctx.restore();
  }

  for (const f of state.floaters) {
    const age = state.time - f.born;
    ctx.globalAlpha = clamp(1.5 - age, 0, 1);
    ctx.font = `900 ${f.size}px system-ui, sans-serif`;
    ctx.lineWidth = 7;
    ctx.strokeStyle = 'rgba(10,16,40,0.85)';
    const y = f.y - age * 56;
    ctx.strokeText(f.text, f.x, y);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, y);
  }
  ctx.globalAlpha = 1;

  for (const p of state.particles) {
    ctx.globalAlpha = clamp(1 - (state.time - p.born) / p.life, 0, 1);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;

  for (const c of state.confetti) {
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(c.rot);
    ctx.fillStyle = c.color;
    ctx.fillRect(-c.size / 2, -c.size / 4, c.size, c.size / 2);
    ctx.restore();
  }

  if (state.paused) {
    ctx.fillStyle = 'rgba(8,12,32,0.55)';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#fff';
    ctx.font = '900 54px system-ui, sans-serif';
    ctx.fillText('暂停 PAUSED', W / 2, H * 0.42);
    ctx.font = '800 24px system-ui, sans-serif';
    ctx.fillText('P 继续 · R 重开本局 · 1/2/3 换赛道 · M 静音', W / 2, H * 0.52);
  }

  // Settlement card slides in shortly after crossing the line.
  if (state.mode === 'finished' && state.time - state.finishAt > 1.7) {
    const order = state.finishOrder || [
      { name: 'YOU', body: RACERS[0].body, progress: state.progress, you: true },
      ...state.racers.map((r) => ({ name: r.racer.name, body: r.racer.body, progress: r.progress })),
    ].sort((a, b) => b.progress - a.progress);
    const rating = state.finalRank === 1 ? 'S' : state.finalRank <= 3 ? 'A' : state.finalRank <= 5 ? 'B' : 'C';
    ctx.fillStyle = 'rgba(10,16,40,0.82)';
    ctx.beginPath(); ctx.roundRect(W / 2 - 330, 92, 660, 520, 26); ctx.fill();
    ctx.strokeStyle = '#ffd93b'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.roundRect(W / 2 - 330, 92, 660, 520, 26); ctx.stroke();
    ctx.fillStyle = '#ffd93b';
    ctx.font = '900 46px system-ui, sans-serif';
    ctx.fillText(state.finalRank === 1 ? '🏆 冠军 CHAMPION' : `第 ${state.finalRank} 名 FINISH`, W / 2, 142);
    ctx.fillStyle = '#fff';
    ctx.font = '800 23px system-ui, sans-serif';
    ctx.fillText(
      `总时间 ${fmtTime(state.finishTime ?? state.raceTime)} · 最快圈 ${fmtTime(state.bestLap)} · 穿环 ${state.sliprings} 次 · 最高连穿 ×${Math.max(1, state.maxCombo)}`,
      W / 2, 188,
    );
    ctx.fillText(`金币 ${state.coins} · 分数 ${state.score} · 评级 ${rating}`, W / 2, 224);
    order.forEach((entry, i) => {
      const y = 272 + i * 38;
      ctx.fillStyle = entry.you ? 'rgba(255,217,59,0.25)' : 'rgba(255,255,255,0.06)';
      ctx.beginPath(); ctx.roundRect(W / 2 - 250, y - 17, 500, 34, 10); ctx.fill();
      ctx.fillStyle = entry.body;
      ctx.beginPath(); ctx.arc(W / 2 - 212, y, 11, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.font = '800 22px system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(`${i + 1}.  ${entry.name}${entry.you ? '  ← 你' : ''}`, W / 2 - 188, y);
      ctx.textAlign = 'center';
    });
    ctx.fillStyle = '#ffe9a8';
    ctx.font = '800 24px system-ui, sans-serif';
    ctx.fillText('Enter 下一赛道 · R 再来一局 · 1/2/3 选赛道', W / 2, 588);
  }
}

function render() {
  ctx.save();
  if (state.shake > 0.2) {
    ctx.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
  }
  drawSky();
  renderWorld();
  renderPlayer();
  ctx.restore();
  renderHUD();
  renderOverlays();
}

// ----------------------------------------------------------------- input

window.addEventListener('keydown', (e) => {
  if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) {
    e.preventDefault();
  }
  ensureAudio();
  keys[e.code] = true;
  if (e.code === 'KeyE' || e.code === 'Enter' && state.mode === 'race') useItem();
  if (e.code === 'KeyM') setMuted(!isMuted());
  if (e.code === 'KeyP' || e.code === 'Escape') {
    if (state.mode === 'race' || state.mode === 'countdown') state.paused = !state.paused;
  }
  if (e.code === 'KeyR') resetRace(state.trackIndex);
  if (e.code === 'Digit1') resetRace(0);
  if (e.code === 'Digit2') resetRace(1);
  if (e.code === 'Digit3') resetRace(2);
  if (e.code === 'Enter' && state.mode === 'finished') {
    resetRace((state.trackIndex + 1) % TRACKS.length);
  }
});
window.addEventListener('keyup', (e) => { keys[e.code] = false; });
window.addEventListener('blur', () => {
  for (const code of Object.keys(keys)) keys[code] = false;
  mouseDown = false; mouseSteer = 0;
  state.touchSteer = 0; state.touchDrift = false;
});

function canvasPoint(e) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (e.clientX - rect.left) / rect.width * W,
    y: (e.clientY - rect.top) / rect.height * H,
  };
}
canvas.addEventListener('pointerdown', (e) => {
  ensureAudio();
  const p = canvasPoint(e);
  // Clicking the item slot fires the item; holding elsewhere steers.
  if (p.x > W - 160 && p.y > H - 160) { useItem(); return; }
  mouseDown = true;
  mouseSteer = clamp((p.x - W / 2) / (W * 0.32), -1, 1);
});
canvas.addEventListener('pointermove', (e) => {
  if (!mouseDown) return;
  const p = canvasPoint(e);
  mouseSteer = clamp((p.x - W / 2) / (W * 0.32), -1, 1);
});
window.addEventListener('pointerup', () => { mouseDown = false; mouseSteer = 0; });

function bindTouch(id, down, up) {
  const el = document.getElementById(id);
  if (!el) return;
  el.addEventListener('pointerdown', (e) => { e.preventDefault(); ensureAudio(); down(); });
  el.addEventListener('pointerup', (e) => { e.preventDefault(); up && up(); });
  el.addEventListener('pointerleave', () => up && up());
}
bindTouch('t-left', () => { state.touchSteer = -1; }, () => { state.touchSteer = 0; });
bindTouch('t-right', () => { state.touchSteer = 1; }, () => { state.touchSteer = 0; });
bindTouch('t-drift', () => { state.touchDrift = true; }, () => { state.touchDrift = false; });
bindTouch('t-item', () => useItem());

// ------------------------------------------------- screenshot staging
// Deterministic scenes for the official screenshots: real renders of the
// game's own code, posed at the moments that explain it best.

function placeRacers(list) {
  list.forEach(([progress, offset], i) => {
    if (!state.racers[i]) return;
    state.racers[i].progress = progress;
    state.racers[i].offset = offset;
    state.racers[i].targetOffset = offset;
  });
}

const stages = {
  // Cover: mid-slingshot through a golden ring, pack ahead, boxes in view.
  cover() {
    resetRace(0);
    state.mode = 'race';
    state.raceTime = 26;
    state.lap = 1;
    state.position = state.built.length * 0.085;
    state.progress = state.position;
    state.playerX = -0.42;
    state.steer = 0.25;
    state.speed = MAX_SPEED * 1.22;
    state.combo = 3;
    state.comboUntil = state.raceTime + 6;
    state.maxCombo = 3;
    state.sliprings = 3;
    state.coins = 9;
    state.score = 2850;
    state.item = 'boost';
    state.boostUntil = state.raceTime + 3;
    const p = state.progress;
    placeRacers([
      [p + 3500, -0.42], [p + 5800, 0.40], [p + 7600, -0.15],
      [p + 9800, 0.55], [p + 12200, -0.55], [p - 3200, 0.45], [p - 6000, -0.3],
    ]);
    updateRank();
    state.prompt = '穿过金色风环，弹射超车!';
    state.promptUntil = state.time + 60;
    addFloater('SLIPRING ×3 弹射!', W / 2, H * 0.34, '#ffd93b', 52);
    burst(W / 2, H * 0.58, '#ffd93b', 30, 320);
    state.frozen = true;
  },
  // The grid: eight karts, title, countdown.
  grid() {
    resetRace(0);
    state.countdownT = 2.4;
    state.countShown = 2;
    state.frozen = true;
  },
  // Neon port: gold drift sparks, shortcut sign, item in hand.
  drift() {
    resetRace(1);
    state.mode = 'race';
    state.raceTime = 74;
    state.lap = 2;
    state.position = state.built.length * 0.505;
    state.progress = state.built.length + state.position;
    state.playerX = 0.55;
    state.steer = 1;
    state.speed = MAX_SPEED * 0.94;
    state.drifting = true;
    state.driftDir = 1;
    state.driftCharge = 1.6;
    state.item = 'ink';
    state.coins = 17;
    state.score = 4120;
    state.sliprings = 5;
    const p = state.progress;
    placeRacers([
      [p + 5200, -0.5], [p + 7600, 0.2], [p - 2600, -0.45],
      [p + 10400, 0.6], [p - 5200, 0.35], [p + 13200, -0.3], [p - 8200, 0.1],
    ]);
    updateRank();
    state.prompt = '漂移蓄力，松开喷射 · 右侧金色带是捷径';
    state.promptUntil = state.time + 60;
    addFloater('金色漂移蓄力!', W / 2, H * 0.30, '#ffd93b', 44);
    state.stageFx = 'drift';
    state.frozen = true;
  },
  // Crossing the line first on the final lap, confetti falling.
  finish() {
    resetRace(0);
    state.mode = 'race';
    state.raceTime = 148;
    state.lap = 3;
    state.position = state.built.length - 1500;
    state.progress = state.built.length * 2 + state.position;
    state.playerX = 0.05;
    state.speed = MAX_SPEED * 1.18;
    state.boostUntil = state.raceTime + 3;
    state.item = 'star';
    state.coins = 24;
    state.score = 8960;
    state.sliprings = 11;
    state.maxCombo = 5;
    const p = state.progress;
    placeRacers([
      [p - 780, -0.95], [p - 2600, 0.55], [p - 5200, -0.2],
      [p - 7600, 0.6], [p - 9800, -0.55], [p - 12400, 0.25], [p - 15200, -0.35],
    ]);
    updateRank();
    showBanner('🏆 1st — FINISH!', 60);
    for (let i = 0; i < 110; i++) {
      state.confetti.push({
        x: Math.random() * W, y: Math.random() * H * 0.7,
        vx: (Math.random() - 0.5) * 70, vy: 120 + Math.random() * 170,
        rot: Math.random() * Math.PI, vr: (Math.random() - 0.5) * 9,
        color: ['#ffd93b', '#ff5a8a', '#38b6ff', '#2fd67a', '#ff7a1a'][i % 5],
        size: 6 + Math.random() * 8,
      });
    }
    state.frozen = true;
  },
};

window.__slipring = {
  state,
  stage(name) { if (stages[name]) stages[name](); },
  start(trackIndex = 0) { resetRace(trackIndex); },
};

// ------------------------------------------------------------------ loop

resetRace(0);
let last = performance.now();
function frame(nowMs) {
  const dt = clamp((nowMs - last) / 1000, 0, 1 / 20);
  last = nowMs;
  update(dt);
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
