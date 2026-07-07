import { describe, expect, it } from 'vitest';
import { gradeFromSolveTrace } from './grade.js';

describe('gradeFromSolveTrace', () => {
  it('maps low traces to easy', () => {
    const score = gradeFromSolveTrace({ forcedSteps: 2, backtrackDepth: 0, branchingFactor: 2 });
    expect(score.band).toBe('easy');
    expect(score.score).toBeLessThanOrEqual(33);
  });

  it('maps hard traces to hard', () => {
    const score = gradeFromSolveTrace({
      forcedSteps: 10,
      backtrackDepth: 8,
      branchingFactor: 12,
    });
    expect(score.band).toBe('hard');
    expect(score.score).toBeGreaterThan(33);
  });
});
