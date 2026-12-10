// All game sounds, synthesized with the Web Audio API: no audio files to load
// or license. Browsers start audio only after a user gesture, so the context
// is created lazily and resumed on the first click or key press.

import type { GameEvent } from '../game/events';

type StrikeQuality = 'perfect' | 'good' | 'miss' | 'crack';

const MUTE_KEY = 'kuznya-muted';

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let noiseBuf: AudioBuffer | null = null;
let forgeGain: GainNode | null = null;
let muted = localStorage.getItem(MUTE_KEY) === '1';
const muteListeners = new Set<() => void>();

function audio() {
  if (!ctx) {
    ctx = new AudioContext();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.6;
    // gentle limiter so overlapping clangs do not clip
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -12;
    comp.ratio.value = 6;
    master.connect(comp).connect(ctx.destination);
    noiseBuf = makeNoise(ctx);
    startForgeAmbience(ctx);
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

/** Call once at startup: audio unlocks on the first user gesture. */
export function initSound() {
  const unlock = () => {
    audio();
    window.removeEventListener('pointerdown', unlock);
    window.removeEventListener('keydown', unlock);
  };
  window.addEventListener('pointerdown', unlock);
  window.addEventListener('keydown', unlock);
}

export function isMuted() {
  return muted;
}

export function setMuted(m: boolean) {
  muted = m;
  localStorage.setItem(MUTE_KEY, m ? '1' : '0');
  if (ctx && master) master.gain.setTargetAtTime(m ? 0 : 0.6, ctx.currentTime, 0.03);
  muteListeners.forEach((l) => l());
}

export function onMuteChange(fn: () => void) {
  muteListeners.add(fn);
  return () => {
    muteListeners.delete(fn);
  };
}

/** Plays only once the context exists; never creates it outside a gesture. */
function ready() {
  return ctx && master && noiseBuf && ctx.state === 'running' ? ctx : null;
}

function makeNoise(c: AudioContext) {
  const buf = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return buf;
}

function noise(c: AudioContext, t: number, dur: number, filter: BiquadFilterNode, gain: GainNode) {
  const src = c.createBufferSource();
  src.buffer = noiseBuf;
  src.loop = true;
  src.connect(filter).connect(gain);
  src.start(t, Math.random());
  src.stop(t + dur);
}

function env(c: AudioContext, t: number, peak: number, attack: number, decay: number) {
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
  g.connect(master!);
  return g;
}

// ---------- hammer on anvil ----------

// Inharmonic partials of a struck steel block; ratios roughly from a bar mode series.
const PARTIALS = [1, 2.76, 5.4, 8.93];

/**
 * Hammer strike. `volume` scales it (apprentices in the background are quieter),
 * `quality` colours it: a clean hit rings, a miss is dull, a crack crunches.
 */
export function playStrike(quality: StrikeQuality = 'good', volume = 1) {
  const c = ready();
  if (!c) return;
  const t = c.currentTime + 0.005;
  const base = 520 * (0.97 + Math.random() * 0.06);

  // impact click
  const hp = c.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.value = quality === 'miss' ? 800 : 2500;
  noise(c, t, 0.05, hp, env(c, t, 0.5 * volume, 0.001, 0.04));

  if (quality === 'crack') {
    // brittle crunch: band-passed noise with a few crackles, little ring
    for (let i = 0; i < 4; i++) {
      const bp = c.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 900 + Math.random() * 2500;
      bp.Q.value = 3;
      const ti = t + i * 0.025 + Math.random() * 0.02;
      noise(c, ti, 0.12, bp, env(c, ti, 0.45 * volume, 0.002, 0.09));
    }
    tone(c, t, base * 0.5, 0.12 * volume, 0.15, 'triangle');
    return;
  }

  const ring = quality === 'perfect' ? 1.1 : quality === 'good' ? 0.7 : 0.25;
  const loud = quality === 'miss' ? 0.18 : 0.28;
  PARTIALS.forEach((ratio, i) => {
    tone(c, t, base * ratio, (loud * volume) / (i + 1), ring / (1 + i * 0.6));
  });
  // low body thud
  tone(c, t, 110, 0.35 * volume, 0.12, 'sine');
}

function tone(
  c: AudioContext,
  t: number,
  freq: number,
  peak: number,
  decay: number,
  type: OscillatorType = 'sine',
) {
  const o = c.createOscillator();
  o.type = type;
  o.frequency.value = freq;
  o.connect(env(c, t, Math.max(0.0002, peak), 0.002, decay));
  o.start(t);
  o.stop(t + decay + 0.05);
}

// ---------- forge ----------

/** Constant low roar and crackle of the forge; level follows how busy it is. */
function startForgeAmbience(c: AudioContext) {
  forgeGain = c.createGain();
  forgeGain.gain.value = 0;
  forgeGain.connect(master!);

  const roar = c.createBufferSource();
  roar.buffer = noiseBuf;
  roar.loop = true;
  const lp = c.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 320;
  const roarGain = c.createGain();
  roarGain.gain.value = 0.35;
  roar.connect(lp).connect(roarGain).connect(forgeGain);
  roar.start();

  // random coal crackles
  const crackle = () => {
    if (!ctx || !forgeGain) return;
    if (ctx.state === 'running' && forgeGain.gain.value > 0.01) {
      const t = ctx.currentTime;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1500 + Math.random() * 3000;
      bp.Q.value = 6;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.15 + Math.random() * 0.25, t + 0.002);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.03);
      g.connect(forgeGain);
      noise(ctx, t, 0.04, bp, g);
    }
    setTimeout(crackle, 60 + Math.random() * 400);
  };
  crackle();
}

/** 0 = forge idle (embers), 1 = forge working. Called every frame by the scene. */
export function setForgeLevel(level: number) {
  const c = ready();
  if (!c || !forgeGain) return;
  forgeGain.gain.setTargetAtTime(0.08 + 0.22 * level, c.currentTime, 0.4);
}

/** Bellows whoosh when the blank goes back into the forge. */
export function playReheat() {
  const c = ready();
  if (!c) return;
  const t = c.currentTime;
  const bp = c.createBiquadFilter();
  bp.type = 'bandpass';
  bp.Q.value = 0.8;
  bp.frequency.setValueAtTime(300, t);
  bp.frequency.exponentialRampToValueAtTime(1400, t + 0.35);
  bp.frequency.exponentialRampToValueAtTime(400, t + 1.0);
  noise(c, t, 1.1, bp, env(c, t, 0.5, 0.3, 0.75));
}

/** Molten metal poured / ingot done: a hot hiss with a few bubbles. */
export function playSmelt() {
  const c = ready();
  if (!c) return;
  const t = c.currentTime;
  const hp = c.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.value = 3000;
  noise(c, t, 0.9, hp, env(c, t, 0.22, 0.05, 0.8));
  for (let i = 0; i < 5; i++) {
    const ti = t + 0.05 + Math.random() * 0.5;
    const o = c.createOscillator();
    o.type = 'sine';
    const f = 180 + Math.random() * 220;
    o.frequency.setValueAtTime(f, ti);
    o.frequency.exponentialRampToValueAtTime(f * 2.2, ti + 0.06);
    o.connect(env(c, ti, 0.12, 0.005, 0.06));
    o.start(ti);
    o.stop(ti + 0.1);
  }
}

/** Quench in the water barrel: a sharp sizzle. */
export function playQuench() {
  const c = ready();
  if (!c) return;
  const t = c.currentTime;
  const bp = c.createBiquadFilter();
  bp.type = 'bandpass';
  bp.Q.value = 1.2;
  bp.frequency.setValueAtTime(6000, t);
  bp.frequency.exponentialRampToValueAtTime(2500, t + 0.8);
  noise(c, t, 0.9, bp, env(c, t, 0.4, 0.01, 0.85));
}

/** Grindstone: a short rasp of steel on stone. */
export function playGrind() {
  const c = ready();
  if (!c) return;
  const t = c.currentTime;
  const bp = c.createBiquadFilter();
  bp.type = 'bandpass';
  bp.Q.value = 2;
  bp.frequency.setValueAtTime(3500, t);
  bp.frequency.linearRampToValueAtTime(5000, t + 0.5);
  noise(c, t, 0.6, bp, env(c, t, 0.25, 0.05, 0.5));
}

// ---------- UI ----------

export function playCoins() {
  const c = ready();
  if (!c) return;
  const t = c.currentTime;
  for (let i = 0; i < 3; i++) {
    const ti = t + i * 0.07 + Math.random() * 0.02;
    const f = 2200 + Math.random() * 900;
    tone(c, ti, f, 0.12, 0.18, 'triangle');
    tone(c, ti, f * 1.5, 0.05, 0.12, 'sine');
  }
}

export function playLevelUp() {
  const c = ready();
  if (!c) return;
  const t = c.currentTime;
  [392, 523.25, 659.25].forEach((f, i) => {
    tone(c, t + i * 0.12, f, 0.18, 0.6, 'triangle');
    tone(c, t + i * 0.12, f * 2.76, 0.04, 0.4, 'sine');
  });
}

export function playUnlock() {
  const c = ready();
  if (!c) return;
  const t = c.currentTime;
  // paper rustle + low knock
  const bp = c.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = 2500;
  bp.Q.value = 0.7;
  noise(c, t, 0.25, bp, env(c, t, 0.2, 0.02, 0.2));
  tone(c, t + 0.15, 196, 0.2, 0.3, 'triangle');
}

export function playBell() {
  const c = ready();
  if (!c) return;
  const t = c.currentTime;
  tone(c, t, 1318, 0.1, 0.9, 'sine');
  tone(c, t, 1318 * 2.4, 0.03, 0.5, 'sine');
}

/** 19:00: a low bell strikes twice, the day's work is done. */
export function playDayEnd() {
  const c = ready();
  if (!c) return;
  const t = c.currentTime;
  for (const d of [0, 0.7]) {
    tone(c, t + d, 523, 0.12, 1.6, 'sine');
    tone(c, t + d, 523 * 2.7, 0.03, 0.8, 'sine');
  }
}

export function playFail() {
  const c = ready();
  if (!c) return;
  const t = c.currentTime;
  const o = c.createOscillator();
  o.type = 'triangle';
  o.frequency.setValueAtTime(220, t);
  o.frequency.exponentialRampToValueAtTime(110, t + 0.4);
  o.connect(env(c, t, 0.15, 0.01, 0.4));
  o.start(t);
  o.stop(t + 0.5);
}

/** Map game events to sounds. */
export function playEvent(e: GameEvent) {
  switch (e.type) {
    case 'jobDone':
      if (e.spoiled) playFail();
      else if (e.station === 'forge' || e.station === 'smelter') playSmelt();
      else if (e.station === 'grindstone') playGrind();
      else playQuench();
      break;
    case 'quench':
      playQuench();
      break;
    case 'crack':
      playFail();
      break;
    case 'coins':
      playCoins();
      break;
    case 'levelUp':
      playLevelUp();
      break;
    case 'unlock':
      playUnlock();
      break;
    case 'order':
      playBell();
      break;
    case 'orderLost':
      playFail();
      break;
    case 'dayEnd':
      playDayEnd();
      break;
  }
}
