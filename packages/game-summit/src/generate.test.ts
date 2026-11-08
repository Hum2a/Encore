import { dailySeed, practiceSeed } from '@encore/engine-core';
import { describe, expect, it } from 'vitest';
import { decodeSummit, encodeSummit } from './encode.js';
import {
  generateSummit,
  generateSummitPractice,
  MAX_FAIR_DAY_ATTEMPTS,
  puzzleContext,
  resolveChallengeVersion,
} from './generate.js';
import { createContentRegistry, summitContent } from './registry/content.js';
import { FROZEN_CONTENT } from './generated/index.js';

const daily = (date: string) =>
  generateSummit(summitContent, 'summit', dailySeed('summit', date, 'medium'), date);

describe('generateSummit', () => {
  it('pins the first ten launch days (goldens)', () => {
    const days = Array.from({ length: 10 }, (_, i) => `2026-11-${String(i + 1).padStart(2, '0')}`);
    expect(days.map((date) => `${date} ${encodeSummit(daily(date).puzzle)}`))
      .toMatchInlineSnapshot(`
        [
          "2026-11-01 S1|summit|1|gengar,umbreon,blaziken,arcanine,machamp,kingdra|0|41315,4264,10294,51860|668:46737:32636:23535",
          "2026-11-02 S1|summit|1|medicham,gardevoir,gyarados,tyranitar,aggron,houndoom|0|51160,19092,27356,16077|29112:52579:57481:29720",
          "2026-11-03 S1|summit|1|gyarados,donphan,umbreon,milotic,aerodactyl,exeggutor|0|18546,7576,26382,27109|38410:3537:43748:19397",
          "2026-11-04 S1|summit|1|machamp,blaziken,houndoom,heracross,gardevoir,aggron|0|822,40326,23213,11534|50108:51014:4869:39178",
          "2026-11-05 S1|summit|1|crobat,umbreon,starmie,gardevoir,ampharos,metagross|0|11033,20162,62717,14402|48070:40523:20677:24230",
          "2026-11-06 S1|summit|1|umbreon,donphan,blissey,exeggutor,gyarados,sceptile|0|11720,9427,52513,61458|14612:21249:33910:20723",
          "2026-11-07 S1|summit|1|rhydon,milotic,sceptile,kingdra,houndoom,blaziken|0|20186,61002,24945,49806|22422:10050:11008:21299",
          "2026-11-08 S1|summit|1|donphan,blissey,heracross,blaziken,skarmory,rhydon|0|30085,60079,48366,13868|8254:40948:7930:35328",
          "2026-11-09 S1|summit|1|umbreon,dragonite,gyarados,jolteon,salamence,milotic|0|33337,18194,41967,6310|16553:45918:60407:47678",
          "2026-11-10 S1|summit|1|blaziken,milotic,exeggutor,alakazam,crobat,metagross|0|6753,52980,39938,40701|12423:52854:4323:26044",
        ]
      `);
  });

  it('pins every field of the puzzle', () => {
    const { puzzle, solution, attempt } = daily('2026-11-01');
    expect(puzzle).toMatchObject({
      version: 1,
      challengeId: 'summit',
      contentVersion: 1,
      rulesetId: 'gen3',
      modifiers: [],
      engineVersion: '@pkmn/sim@0.10.11',
      defaultLead: 0,
    });
    expect(puzzle.teamSetIds).toHaveLength(6);
    expect(puzzle.battleSeed).toHaveLength(4);
    expect(puzzle.aiSeed).toMatch(/^\d+:\d+:\d+:\d+$/);
    expect(solution).toEqual({ balanceScore: 100, balancePassed: true });
    expect(attempt).toBeLessThan(MAX_FAIR_DAY_ATTEMPTS);
  });

  it('is deterministic over 5,000 seeds with a sane distribution', () => {
    const seeds = Array.from({ length: 5000 }, (_, i) => dailySeed('summit', `det-${i}`, 'medium'));
    const first = seeds.map((seed) => generateSummit(summitContent, 'summit', seed));
    const second = seeds.map((seed) =>
      encodeSummit(generateSummit(summitContent, 'summit', seed).puzzle),
    );
    expect(first.map((g) => encodeSummit(g.puzzle))).toEqual(second);

    const pool = summitContent.get('pool', resolveChallengeVersion(summitContent, 'summit').pool);
    const counts = new Map(pool.sets.map((set) => [set.id, 0]));
    const battleSeeds = new Set<string>();
    for (const { puzzle, balance } of first) {
      expect(balance.passed).toBe(true);
      expect(new Set(puzzle.teamSetIds).size).toBe(6);
      for (const id of puzzle.teamSetIds) counts.set(id, counts.get(id)! + 1);
      battleSeeds.add(puzzle.battleSeed.join(','));
    }
    const uniform = (5000 * 6) / pool.sets.length;
    for (const [id, count] of counts) {
      expect(count, id).toBeGreaterThan(uniform * 0.4);
      expect(count, id).toBeLessThan(uniform * 1.7);
    }
    expect(battleSeeds.size).toBeGreaterThan(4990);
    const retried = first.filter((g) => g.attempt > 0).length;
    expect(retried / first.length).toBeLessThan(0.5);
  });

  it('gives different days different battle and AI seeds', () => {
    const a = daily('2026-11-01').puzzle;
    const b = generateSummit(
      summitContent,
      'summit',
      dailySeed('summit', '2026-11-02', 'medium'),
    ).puzzle;
    expect(a.battleSeed).not.toEqual(b.battleSeed);
    expect(a.aiSeed).not.toBe(b.aiSeed);
    expect(practiceSeed('summit', 'x')).not.toBe(dailySeed('summit', '2026-11-01', 'medium'));
  });

  it('accepts the best-scoring attempt when none pass (deterministically)', () => {
    // A trainer no team can satisfy: "???" types take neutral damage from
    // everything, so nothing is ever super effective (coverage and the lead
    // answer always fail).
    const red = summitContent.get('trainer', 'red@1');
    const content = createContentRegistry(
      FROZEN_CONTENT.map((value) =>
        (value as { kind: string }).kind === 'trainer'
          ? { ...red, team: red.team.map((set) => ({ ...set, types: ['???'] })) }
          : value,
      ),
    );
    const a = generateSummit(content, 'summit', 'impossible');
    const b = generateSummit(content, 'summit', 'impossible');
    expect(a.balance.passed).toBe(false);
    expect(a.solution.balancePassed).toBe(false);
    expect(encodeSummit(a.puzzle)).toBe(encodeSummit(b.puzzle));
    expect(a.balance.score).toBeGreaterThan(0);
  });
});

describe('challenge versions', () => {
  const v1 = summitContent.get('challenge', 'summit@1');
  const content = createContentRegistry([
    ...FROZEN_CONTENT.filter((value) => {
      const artifact = value as { kind: string; id: string; version: number };
      return !(artifact.kind === 'challenge' && artifact.id === 'summit' && artifact.version !== 1);
    }),
    { ...v1, version: 2, schedule: { kind: 'daily', from: '2027-01-01' } },
  ]);

  it('resolves the version live on a date, the earliest before launch, the latest for practice', () => {
    expect(resolveChallengeVersion(content, 'summit', '2026-12-31').version).toBe(1);
    expect(resolveChallengeVersion(content, 'summit', '2027-01-01').version).toBe(2);
    expect(resolveChallengeVersion(content, 'summit', '2026-10-01').version).toBe(1);
    expect(resolveChallengeVersion(content, 'summit').version).toBe(2);
    expect(() => resolveChallengeVersion(content, 'summit-nobody')).toThrow(/Unknown/);
  });

  it('pins contentVersion so old puzzles keep decoding after a cut-over', () => {
    const old = generateSummit(content, 'summit', 'seed', '2026-12-31').puzzle;
    expect(old.contentVersion).toBe(1);
    expect(decodeSummit(content, encodeSummit(old))).toEqual(old);
    expect(puzzleContext(content, old).challenge.version).toBe(1);
  });
});

describe('generateSummitPractice', () => {
  it('role-balanced practice differs from the default random team for the same seed', () => {
    const seed = practiceSeed('summit', 'counter-types-test');
    const random = generateSummitPractice(summitContent, 'summit', seed).puzzle;
    const balanced = generateSummitPractice(summitContent, 'summit', seed, 'role-balanced').puzzle;
    expect(random.teamSetIds).not.toEqual(balanced.teamSetIds);
    expect(generateSummitPractice(summitContent, 'summit', seed, 'role-balanced').puzzle).toEqual(
      balanced,
    );
  });
});
