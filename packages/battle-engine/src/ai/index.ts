import { registerAi } from './registry.js';
import { greedyAi } from './greedy.js';
import { randomAi } from './random.js';
import { heuristicAi } from './heuristic.js';
registerAi('greedy', greedyAi);
registerAi('random', randomAi);
registerAi('heuristic', heuristicAi);
export { getAi, registerAi, expectedDamage } from './registry.js';
export type { AiContext, AiMon, AiMoveInfo, AiProfile, AiView, ScoredMove } from './registry.js';
