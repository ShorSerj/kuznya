// Hiring: three people ask for work at a time, each with his own level, stats, traits, wage and
// price to sign on. A slot that was hired from stands empty until the next day or «Обновить»
// (paid), which brings a new three.

import { seatCount } from './workday';
import { HIRE_REFRESH_COST, HIRE_SLOTS, HIRE_SLOTS_II, MAX_ENGINEERS, MAX_HELPERS, MAX_LUMBERJACKS, MAX_MINERS, MAX_WORKERS } from '../data';
import { freeTile } from '../movement';
import { log } from './inventory';
import { makeWorker } from './newgame';
import { fairWage, statValue } from './mood';
import { engineers, forgeCrew, helpers, lumberjacks, miners, smiths } from './workers';
import { TRAITS, rollTraits } from './traits';
import type { Candidate, GameState, Rng, Role } from './types';

const NAMES = [
  'Евсей', 'Фрол', 'Демид', 'Гордей', 'Лука', 'Савва', 'Мирон', 'Ермолай', 'Кузьма', 'Добрыня',
  'Остап', 'Захар', 'Тимофей', 'Ярополк', 'Прохор', 'Никифор', 'Игнат', 'Ефим',
];

const pick = <T>(list: T[], rng: Rng) => list[Math.floor(rng() * list.length)];

/** A new person asking for work; his name differs from everyone's here and in the other slots. */
export function rollCandidate(s: GameState, rng: Rng, role: Role = 'smith'): Candidate {
  const taken = new Set([...s.workers, ...(s.candidates ?? []), ...(s.helperCandidates ?? []), ...(s.engineerCandidates ?? []), ...(s.lumberCandidates ?? []), ...(s.minerCandidates ?? [])].map((w) => w?.name));
  const names = NAMES.filter((n) => !taken.has(n));
  const name = pick(names.length ? names : NAMES, rng);
  const stat = () => 1 + Math.floor(rng() * 3);
  const helper = role === 'helper';
  const engineer = role === 'engineer';
  const lumber = role === 'lumberjack';
  const miner = role === 'miner';
  const stats = miner
    ? { speed: stat(), smithing: 0, carpentry: 0, dig: stat(), crush: stat(), stamina: stat() }
    : lumber
    ? { speed: stat(), smithing: 0, carpentry: 0, chop: stat(), saw: stat(), stamina: stat() }
    : helper
    ? { speed: stat(), smithing: 0, carpentry: 0, bag: stat() }
    : engineer
      ? { speed: stat(), smithing: 0, carpentry: 0, research: stat(), coop: stat() }
      : { speed: stat(), smithing: stat(), carpentry: stat() };
  const level = rng() < 0.25 ? 2 : 1;
  const traits = rollTraits(role, rng);
  // better stats and a higher level ask for more; traits move the price a little
  const value = statValue({ stats, role }) + (level - 1) * 2;
  const wage = fairWage({ stats, level, traits, role });
  const mood = traits.reduce((a, t) => a + (TRAITS[t].good ? 10 : -10), 0);
  const price = miner ? Math.max(50, 80 + 15 * value + mood) : lumber ? Math.max(40, 70 + 15 * value + mood) : helper ? Math.max(30, 50 + 15 * value + mood) : engineer ? Math.max(60, 90 + 20 * value + mood) : Math.max(50, 80 + 20 * value + mood);
  return helper || engineer || lumber || miner ? { name, role, level, stats, traits, wage, price } : { name, level, stats, traits, wage, price };
}

/** Helpers and engineers can be hired once their tree node is learned; smiths always. */
export const roleOpen = (s: GameState, role: Role) =>
  role === 'smith' || s.upgrades.includes(role === 'helper' ? 'helpers' : role === 'lumberjack' ? 'lumber' : role === 'miner' ? 'mining' : 'engineers');

/** How many people ask for work at a time: three, four after «Найм II». */
export const hireSlots = (s: GameState) => (s.upgrades.includes('hiring2') ? HIRE_SLOTS_II : HIRE_SLOTS);

/** The slots of a role. */
export function candidatesOf(s: GameState, role: Role = 'smith') {
  if (role === 'helper') return (s.helperCandidates ??= []);
  if (role === 'engineer') return (s.engineerCandidates ??= []);
  if (role === 'lumberjack') return (s.lumberCandidates ??= []);
  if (role === 'miner') return (s.minerCandidates ??= []);
  return (s.candidates ??= []);
}

/** Fill every empty slot (a new day); helpers ask only once «Помощники» is learned. */
export function fillCandidates(s: GameState, rng: Rng) {
  const roles = (['smith', 'helper', 'engineer', 'lumberjack', 'miner'] as Role[]).filter((r) => roleOpen(s, r));
  for (const role of roles) {
    const list = candidatesOf(s, role);
    for (let i = 0; i < hireSlots(s); i++) if (!list[i]) list[i] = rollCandidate(s, rng, role);
  }
}

/** «Обновить»: three new people for coins. */
export function refreshCandidates(s: GameState, rng: Rng = Math.random, role: Role = 'smith') {
  if (s.coins < HIRE_REFRESH_COST) return false;
  if (!roleOpen(s, role)) return false;
  s.coins -= HIRE_REFRESH_COST;
  const list = candidatesOf(s, role);
  list.length = 0;
  for (let i = 0; i < hireSlots(s); i++) list[i] = rollCandidate(s, rng, role);
  return true;
}

/** No more room for this role: smiths and helpers are counted apart. */
export function roleFull(s: GameState, role: Role = 'smith') {
  if (role === 'engineer') return engineers(s.workers).length >= MAX_ENGINEERS;
  if (role === 'lumberjack') return lumberjacks(s.workers).length >= MAX_LUMBERJACKS;
  if (role === 'miner') return miners(s.workers).length >= MAX_MINERS;
  return role === 'helper' ? helpers(s.workers).length >= MAX_HELPERS : smiths(s.workers).length >= MAX_WORKERS;
}

export const fullText = (role: Role = 'smith') =>
  role === 'miner'
    ? `В шахте уже ${MAX_MINERS} шахтёра: больше не нужно.`
    : role === 'lumberjack'
    ? `В лесу уже ${MAX_LUMBERJACKS} лесоруба: больше не нужно.`
    : role === 'engineer'
    ? `В кузне уже ${MAX_ENGINEERS} инженера: больше не нужно.`
    : role === 'helper' ? `В кузне уже ${MAX_HELPERS} помощника: больше не нужно.` : `В кузне уже ${MAX_WORKERS} кузнеца: больше места нет.`;

/** Why a candidate cannot be hired now, or null. */
export function hireBlocker(s: GameState, slot: number, role: Role = 'smith') {
  const c = candidatesOf(s, role)[slot];
  if (!roleOpen(s, role)) return `Сначала изучите «${role === 'engineer' ? 'Инженеры' : role === 'lumberjack' ? 'Лесорубы' : role === 'miner' ? 'Шахтёры' : 'Помощники'}» в «Дереве мастерства».`;
  if (!c) return 'Здесь никого нет.';
  if (roleFull(s, role)) return fullText(role);
  // a woodcutter sleeps on the bedroll in the forest, not on the forge's benches
  if (role !== 'lumberjack' && role !== 'miner' && noSeatForHire(s)) return NO_SEAT_TEXT;
  if (s.coins < c.price) return `Не хватает ${c.price - s.coins} мон.`;
  return null;
}

/** Ser: nobody is hired without a seat waiting for him on the benches. */
export const NO_SEAT_TEXT = 'У вас нет свободного места для нового работника. Купите скамьи.';
export const noSeatForHire = (s: GameState) => seatCount(s) <= forgeCrew(s.workers).length;

export function hireCandidate(s: GameState, slot: number, role: Role = 'smith') {
  const list = candidatesOf(s, role);
  const c = list[slot];
  if (!c || hireBlocker(s, slot, role)) return false;
  s.coins -= c.price;
  const w = makeWorker(s.nextId++, c.name, false, s.stations, c.stats, c.wage, c.traits, role);
  w.level = c.level;
  if (role !== 'lumberjack' && role !== 'miner') Object.assign(w, freeTile(s, w));
  s.workers.push(w);
  list[slot] = null;
  if (role === 'lumberjack') log(s, `${c.name} теперь работает лесорубом: идёт в лес.`);
  else if (role === 'miner') log(s, `${c.name} теперь работает шахтёром: спускается в шахту.`);
  else log(s, `${c.name} теперь работает в кузне${role === 'helper' ? ' помощником' : role === 'engineer' ? ' инженером' : ''}.`);
  return true;
}
