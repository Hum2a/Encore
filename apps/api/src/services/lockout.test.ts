import { describe, expect, it } from 'vitest';

/** Pure lockout arithmetic mirrored from lockout.ts (10 / 10m). */
function nextLockState(
  failuresBefore: number,
  windowExpired: boolean,
): {
  failures: number;
  locked: boolean;
} {
  const MAX = 10;
  let failures = failuresBefore;
  if (windowExpired) failures = 1;
  else failures += 1;
  return { failures, locked: failures >= MAX };
}

describe('login lockout policy', () => {
  it('locks on the 10th failure inside the window', () => {
    expect(nextLockState(9, false)).toEqual({ failures: 10, locked: true });
    expect(nextLockState(8, false)).toEqual({ failures: 9, locked: false });
  });

  it('resets the counter when the window expires', () => {
    expect(nextLockState(9, true)).toEqual({ failures: 1, locked: false });
  });
});
