// Game state and all rules that change it. Pure TypeScript, no rendering:
// the 3D scene and the React UI both read this, and tests drive it directly.
// Import from '../game/state'; each file below holds one part of the rules.

export * from './types';
export { invKey, parseKey, count, stock, chestCount, isGood } from './inventory';
export * from './rules';
export * from './layout';
export * from './bins';
export * from './workers';
export * from './traits';
export * from './work';
export * from './levelup';
export * from './mood';
export { hireBlocker, hireCandidate, refreshCandidates, noSeatForHire, NO_SEAT_TEXT } from './hiring';
export * from './workday';
export { newGame } from './newgame';
export * from './actions';
export * from './orders';
export { tick, startNextDay } from './sim';
export { carrying, activity, coolingOnAir, ideasWord } from './jobs';
export * from './save';
export { isLearned, nodeCost, nodeBlocker, nodeState, learnableCount, learnNode, goalText, type NodeState } from './tree';
