import { describe, expect, it } from 'vitest';
import { inspectPoolDraft } from './pool-draft.js';

const header = '# id: test-pool | ruleset: gen9 | version: 2 | name: Test pool\n\n';
const sets = ['Pikachu', 'Charizard', 'Blastoise', 'Venusaur', 'Snorlax', 'Dragonite'];
const text = (names = sets) => header + names.map((name) => `${name}\n- Tackle`).join('\n\n');
describe('rotation pool drafts', () => {
  it('accepts versioned drafts for later generations without claiming legality', () => {
    expect(inspectPoolDraft(text())).toMatchObject({
      id: 'test-pool',
      version: 2,
      ruleset: 'gen9',
      count: 6,
    });
  });
  it('rejects invalid headers, too few sets and duplicate sets', () => {
    expect(() => inspectPoolDraft(text().replace('gen9', 'gen10'))).toThrow();
    expect(() => inspectPoolDraft(text(sets.slice(0, 5)))).toThrow('at least six');
    expect(() => inspectPoolDraft(text([...sets.slice(0, 5), 'Pikachu']))).toThrow('Duplicate');
  });
});
