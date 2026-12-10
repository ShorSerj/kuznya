// Hiring: three people ask for work at a time, each with his own level, stats, traits, wage and
// price to sign on. A slot that was hired from stands empty until the next day or «Обновить»
// (paid), which brings a new three.

import { seatCount } from './workday';
import { HIRE_REFRESH_COST, HIRE_SLOTS, MAX_WORKERS } from '../data';
import { freeTile } from '../movement';
import { log } from './inventory';
import { makeWorker } from './newgame';
import { fairWage } from './mood';
import { TRAITS, TRAIT_IDS, type TraitId } from './traits';
import type { Candidate, GameState, Rng } from './types';

const NAMES = [
  'Евсей', 'Фрол', 'Демид', 'Гордей', 'Лука', 'Савва', 'Мирон', 'Ермолай', 'Кузьма', 'Добрыня',
  'Остап', 'Захар', 'Тимофей', 'Ярополк', 'Прохор', 'Никифор', 'Игнат', 'Ефим',
];

const pick = <T>(list: T[], rng: Rng) => list[Math.floor(rng() * list.length)];

/** A new person asking for work; his name differs from everyone's here and in the other slots. */
export function rollCandidate(s: GameState, rng: Rng): Candidate {
  const taken = new Set([...s.workers.map((w) => w.name), ...(s.candidates ?? []).map((c) => c?.name)]);
  const names = NAMES.filter((n) => !taken.has(n));
  const name = pick(names.length ? names : NAMES, rng);
  const stat = () => 1 + Math.floor(rng() * 3);
  const stats = { speed: stat(), smithing: stat(), carpentry: stat() };
  const level = rng() < 0.25 ? 2 : 1;
  const traits: TraitId[] = [];
  const n = rng() < 0.5 ? 1 : 2;
  while (traits.length < n) {
    const free = TRAIT_IDS.filter((t) => !traits.includes(t) && !traits.some((x) => TRAITS[x].not === t));
    traits.push(pick(free, rng));
  }
  // better stats and a higher level ask for more; traits move the price a little
  const value = stats.speed + stats.smithing + stats.carpentry - 6 + (level - 1) * 2;
  const wage = fairWage({ stats, level, traits });
  const mood = traits.reduce((a, t) => a + (TRAITS[t].good ? 10 : -10), 0);
  const price = Math.max(50, 80 + 20 * value + mood);
  return { name, level, stats, traits, wage, price };
}

/** Fill every empty slot (a new day). */
export function fillCandidates(s: GameState, rng: Rng) {
  s.candidates ??= [];
  for (let i = 0; i < HIRE_SLOTS; i++) if (!s.candidates[i]) s.candidates[i] = rollCandidate(s, rng);
}

/** «Обновить»: three new people for coins. */
export function refreshCandidates(s: GameState, rng: Rng = Math.random) {
  if (s.coins < HIRE_REFRESH_COST) return false;
  s.coins -= HIRE_REFRESH_COST;
  s.candidates = [];
  fillCandidates(s, rng);
  return true;
}

/** Why a candidate cannot be hired now, or null. */
export function hireBlocker(s: GameState, slot: number) {
  const c = s.candidates[slot];
  if (!c) return 'Здесь никого нет.';
  if (s.workers.length >= MAX_WORKERS) return `В кузне уже ${MAX_WORKERS} работника: больше места нет.`;
  if (noSeatForHire(s)) return NO_SEAT_TEXT;
  if (s.coins < c.price) return `Не хватает ${c.price - s.coins} мон.`;
  return null;
}

/** Ser: nobody is hired without a seat waiting for him on the benches. */
export const NO_SEAT_TEXT = 'У вас нет свободного места для нового работника. Купите скамьи.';
export const noSeatForHire = (s: GameState) => seatCount(s) <= s.workers.length;

export function hireCandidate(s: GameState, slot: number) {
  const c = s.candidates[slot];
  if (!c || hireBlocker(s, slot)) return false;
  s.coins -= c.price;
  const w = makeWorker(s.nextId++, c.name, false, s.stations, c.stats, c.wage, c.traits);
  w.level = c.level;
  Object.assign(w, freeTile(s, w));
  s.workers.push(w);
  s.candidates[slot] = null;
  log(s, `${c.name} теперь работает в кузне.`);
  return true;
}
