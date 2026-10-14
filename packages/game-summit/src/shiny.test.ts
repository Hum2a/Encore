import { describe, expect, it } from 'vitest';
import { SHINY_DAY_ODDS, shinyDaySlot } from './shiny.js';

const day = (i: number) => new Date(Date.UTC(2026, 10, 1 + i)).toISOString().slice(0, 10);

describe('shiny day', () => {
  it('is deterministic per challenge and date', () => {
    for (let i = 0; i < 30; i++) {
      expect(shinyDaySlot('summit', day(i), 6)).toBe(shinyDaySlot('summit', day(i), 6));
    }
  });

  it('is rare, and picks a slot inside the team', () => {
    const slots = Array.from({ length: 2000 }, (_, i) => shinyDaySlot('summit', day(i), 6));
    const shiny = slots.filter((s) => s !== null) as number[];
    expect(shiny.length).toBeGreaterThan(2000 / SHINY_DAY_ODDS / 2);
    expect(shiny.length).toBeLessThan((2000 / SHINY_DAY_ODDS) * 2);
    expect(shiny.every((s) => s >= 0 && s < 6)).toBe(true);
    expect(shinyDaySlot('summit', day(0), 0)).toBeNull();
  });
});
