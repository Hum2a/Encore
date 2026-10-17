import { describe, expect, it } from 'vitest';
import { appendSetsToPoolDraft, inspectPoolDraft } from './pool-draft.js';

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
  it('allocates unique ids for variants and avoids ids already in the draft', () => {
    const next = appendSetsToPoolDraft(text(), [
      { showdown: 'Pikachu\n- Thunderbolt', meta: {} },
      { showdown: 'Pikachu\n- Thunder', meta: {} },
    ]);
    expect(next).toContain('# id: pikachu-2');
    expect(next).toContain('# id: pikachu-3');
    expect(inspectPoolDraft(next).count).toBe(8);
  });
  it('rejects duplicate explicit ids and invalid weights before returning a draft', () => {
    expect(() =>
      appendSetsToPoolDraft(text(), [{ showdown: 'Pikachu\n- Thunder', meta: { id: 'pikachu' } }]),
    ).toThrow('already');
    expect(() =>
      appendSetsToPoolDraft(text(), [{ showdown: 'Pikachu\n- Thunder', meta: { weight: -1 } }]),
    ).toThrow('positive');
  });
});
