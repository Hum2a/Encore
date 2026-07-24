import { describe, expect, it } from 'vitest';
import { TRIAL_DAYS } from './stripe.js';

describe('Stripe billing constants', () => {
  it('uses a 7-day trial', () => {
    expect(TRIAL_DAYS).toBe(7);
  });
});
