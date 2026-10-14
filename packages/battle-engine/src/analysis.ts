/**
 * Battle report (build plan section 9, #5): MVP, damage dealt and taken per
 * Pokémon, KOs, crits and misses, and a luck meter comparing observed crits,
 * misses and secondary effects with what the moves' odds predicted.
 *
 * Pure and simulator-free: it reads canonical protocol lines plus a move-data
 * lookup (the runtime supplies one from the pinned Dex), so it runs in the
 * worker and in tests alike.
 */

export interface MoveData {
  /** 0-100, or true for moves that cannot miss. */
  accuracy: number | true;
  /** 1 normal, 2 high-crit (Gen 2-5 stages). */
  critRatio: number;
  /** Chance (0-100) of the move's secondary effect, 0 if none. */
  secondaryChance: number;
  damaging: boolean;
}

export interface ReportInput {
  /** Team names (nickname or species) in original slot order. */
  teams: { p: readonly string[]; r: readonly string[] };
  moveData: (move: string) => MoveData | undefined;
  generation: number;
}

export interface MonReport {
  side: 'p' | 'r';
  slot: number;
  name: string;
  /** Damage dealt to foes, as % of each target's max HP, summed. */
  damageDealt: number;
  /** Damage taken, as % of its own max HP (indirect damage included). */
  damageTaken: number;
  kos: number;
  fainted: boolean;
  movesUsed: number;
  crits: number;
  misses: number;
}

export interface LuckStat {
  observed: number;
  expected: number;
}

export interface SideLuck {
  crits: LuckStat;
  misses: LuckStat;
  secondary: LuckStat;
}

export interface BattleReport {
  turns: number;
  mons: MonReport[];
  /** The player's best Pokémon (KOs first, then damage dealt); null if none acted. */
  mvp: { slot: number; name: string } | null;
  biggestHit: { side: 'p' | 'r'; slot: number; name: string; move: string; percent: number } | null;
  luck: { player: SideLuck; trainer: SideLuck };
  /** -100 (unlucky) to 100 (lucky) for the player, net of the trainer's luck. */
  luckMeter: number;
}

const round = (n: number) => Math.round(n * 10) / 10;

/** Gen 3-5 crit chance by stage (Gen 2 uses the same 1/16 base for stage 0). */
function critChance(generation: number, critRatio: number): number {
  if (generation <= 1) return 0;
  const stage = Math.max(1, critRatio) - 1;
  const table = generation >= 6 ? [1 / 24, 1 / 8, 1 / 2, 1] : [1 / 16, 1 / 8, 1 / 4, 1 / 3, 1 / 2];
  return table[Math.min(stage, table.length - 1)]!;
}

function parseIdent(ident: string): { side: 'p' | 'r'; name: string } | null {
  const match = /^p([12])[a-z]?: (.+)$/.exec(ident.trim());
  if (!match) return null;
  return { side: match[1] === '1' ? 'p' : 'r', name: match[2]! };
}

function parseHp(condition: string): { hp: number; max: number } | null {
  const match = /^(\d+)\/(\d+)/.exec(condition);
  if (match) return { hp: Number(match[1]), max: Number(match[2]) };
  if (/^0 fnt/.test(condition)) return { hp: 0, max: 0 };
  return null;
}

function emptyLuck(): SideLuck {
  return {
    crits: { observed: 0, expected: 0 },
    misses: { observed: 0, expected: 0 },
    secondary: { observed: 0, expected: 0 },
  };
}

const SECONDARY_LINES = new Set(['-status', '-start', 'cant']);

export function analyzeBattle(lines: readonly string[], input: ReportInput): BattleReport {
  const mons = new Map<string, MonReport>();
  const hp = new Map<string, { hp: number; max: number }>();
  const lastHitBy = new Map<string, string>();
  for (const side of ['p', 'r'] as const) {
    input.teams[side].forEach((name, slot) => {
      mons.set(`${side}:${name}`, {
        side,
        slot,
        name,
        damageDealt: 0,
        damageTaken: 0,
        kos: 0,
        fainted: false,
        movesUsed: 0,
        crits: 0,
        misses: 0,
      });
    });
  }
  const luck = { p: emptyLuck(), r: emptyLuck() };
  let turns = 0;
  let biggestHit: BattleReport['biggestHit'] = null;
  // The move being resolved: attacker key, move name and its data.
  let current: { attacker: string; side: 'p' | 'r'; move: string; data?: MoveData } | null = null;

  const key = (ident: string) => {
    const parsed = parseIdent(ident);
    return parsed ? `${parsed.side}:${parsed.name}` : null;
  };

  for (const line of lines) {
    if (!line.startsWith('|')) continue;
    const [command = '', ...args] = line.slice(1).split('|');
    const from = args.some((a) => a.startsWith('[from]'));
    switch (command) {
      case 'turn':
        turns = Number(args[0]) || turns;
        current = null;
        break;
      case 'switch':
      case 'drag':
      case 'replace': {
        const k = key(args[0] ?? '');
        const state = parseHp(args[2] ?? '');
        if (k && state) hp.set(k, state);
        current = null;
        break;
      }
      case 'move': {
        const k = key(args[0] ?? '');
        if (!k) break;
        const side = k.startsWith('p:') ? 'p' : 'r';
        const move = args[1] ?? '';
        const data = input.moveData(move);
        // `[from]` moves (Sleep Talk's call, Magic Coat) do not roll accuracy again.
        current = { attacker: k, side, move, ...(data ? { data } : {}) };
        const mon = mons.get(k);
        if (mon && !from) mon.movesUsed++;
        if (data && !from && data.damaging) {
          if (typeof data.accuracy === 'number') {
            luck[side].misses.expected += 1 - data.accuracy / 100;
          }
          luck[side].secondary.expected += data.secondaryChance / 100;
        }
        break;
      }
      case '-miss': {
        const k = key(args[0] ?? '');
        if (!k || !current || k !== current.attacker) break;
        luck[current.side].misses.observed++;
        const mon = mons.get(k);
        if (mon) mon.misses++;
        break;
      }
      case '-crit': {
        if (!current) break;
        luck[current.side].crits.observed++;
        const mon = mons.get(current.attacker);
        if (mon) mon.crits++;
        break;
      }
      case '-damage': {
        const k = key(args[0] ?? '');
        const state = parseHp(args[1] ?? '');
        if (!k || !state) break;
        const before = hp.get(k);
        const max = state.max || before?.max || 0;
        const lost = before ? Math.max(0, before.hp - state.hp) : 0;
        hp.set(k, { hp: state.hp, max });
        const target = mons.get(k);
        const percent = max ? (lost / max) * 100 : 0;
        if (target) target.damageTaken += percent;
        if (!from && current && current.attacker !== k) {
          const attacker = mons.get(current.attacker);
          if (attacker) attacker.damageDealt += percent;
          lastHitBy.set(k, current.attacker);
          // Every landed damaging hit had a chance to crit.
          if (current.data?.damaging) {
            luck[current.side].crits.expected += critChance(
              input.generation,
              current.data.critRatio,
            );
          }
          if (attacker && (!biggestHit || percent > biggestHit.percent)) {
            biggestHit = {
              side: attacker.side,
              slot: attacker.slot,
              name: attacker.name,
              move: current.move,
              percent: round(percent),
            };
          }
        }
        break;
      }
      case '-heal': {
        const k = key(args[0] ?? '');
        const state = parseHp(args[1] ?? '');
        if (k && state) hp.set(k, { hp: state.hp, max: state.max || hp.get(k)?.max || 0 });
        break;
      }
      case 'faint': {
        const k = key(args[0] ?? '');
        if (!k) break;
        const mon = mons.get(k);
        if (mon) mon.fainted = true;
        const by = lastHitBy.get(k);
        if (by && by.slice(0, 2) !== k.slice(0, 2)) {
          const killer = mons.get(by);
          if (killer) killer.kos++;
        }
        break;
      }
      default:
        // A status, volatile or flinch applied by the current damaging move (not `[from]`).
        if (SECONDARY_LINES.has(command) && current?.data?.damaging && !from) {
          const k = key(args[0] ?? '');
          if (k && k !== current.attacker && current.data.secondaryChance > 0) {
            luck[current.side].secondary.observed++;
          }
        }
        break;
    }
  }

  const list = [...mons.values()].map((m) => ({
    ...m,
    damageDealt: round(m.damageDealt),
    damageTaken: round(m.damageTaken),
  }));
  const players = list.filter((m) => m.side === 'p' && (m.movesUsed > 0 || m.kos > 0));
  const best = [...players].sort(
    (a, b) => b.kos - a.kos || b.damageDealt - a.damageDealt || a.slot - b.slot,
  )[0];

  const roundLuck = (side: SideLuck): SideLuck => ({
    crits: { observed: side.crits.observed, expected: round(side.crits.expected) },
    misses: { observed: side.misses.observed, expected: round(side.misses.expected) },
    secondary: { observed: side.secondary.observed, expected: round(side.secondary.expected) },
  });
  // Good luck: more crits and secondaries than expected, fewer misses.
  const sideLuck = (s: SideLuck) =>
    s.crits.observed -
    s.crits.expected +
    (s.misses.expected - s.misses.observed) +
    (s.secondary.observed - s.secondary.expected);
  const net = sideLuck(luck.p) - sideLuck(luck.r);
  const luckMeter = Math.round(Math.tanh(net / 2) * 100);

  return {
    turns,
    mons: list,
    mvp: best ? { slot: best.slot, name: best.name } : null,
    biggestHit,
    luck: { player: roundLuck(luck.p), trainer: roundLuck(luck.r) },
    luckMeter,
  };
}
