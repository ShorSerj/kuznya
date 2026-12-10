// Game state and all rules that change it. Pure TypeScript, no rendering:
// the 3D scene and the React UI both read this, and tests drive it directly.
// Import from '../game/state'; each file below holds one part of the rules.

export * from './types';
export { invKey, parseKey, count, stock, chestCount, isGood, binCap, chestCap } from './inventory';
export * from './rules';
export * from './layout';
export * from './walls';
export * from './floors';
export * from './bins';
export * from './workers';
export * from './traits';
export * from './work';
export * from './levelup';
export * from './mood';
export { hireBlocker, hireCandidate, refreshCandidates, noSeatForHire, NO_SEAT_TEXT, candidatesOf, hireSlots, roleFull, roleOpen, fullText } from './hiring';
export { CHORES, CHORE_NAMES, CHORE_TEXT, XP_PER_UNIT, setChore, setChores, openHelpers, doesChore, isSmelting, loadOf } from './helpers';
export * from './workday';
export * from './forestBuild';
export * from './mineBuild';
export { mineItems, nearestMineItem, mineBedOf, digHits, crushSeconds, digTime, mineRoundSeconds, orePerDay, cartTotal, minerOf, minerActivity, openOres, mineTargetOf, setMineTarget, mineTasksOf, setMineTask, MINE_TASKS, startMineDay } from './mine';
export { itemsOf, nearestItem, bedOf, treeHits, logHits, sawSeconds, maxEnergy, fellSeconds, tasksOf, setLumberTask, ALL_TASKS, roundSeconds, woodPerDay, startForestDay, lumberOf, lumberActivity } from './forest';
export { newGame } from './newgame';
export * from './blueprints';
export * from './actions';
export * from './orders';
export { tick, startNextDay } from './sim';
export { ideasWord } from './jobs';
export { carrying, activity, coolingOnAir } from './activity';
export * from './save';
export { viaShowcase, orderOnWay } from './showcase';
export { isLearned, nodeCost, nodeBlocker, nodeState, learnableCount, learnNode, openTree, goalText, type NodeState } from './tree';
