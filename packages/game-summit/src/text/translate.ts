import { protocolLines } from '@encore/battle-engine';

/**
 * Showdown protocol -> Summit battle messages (section 4.7). Own phrasebook
 * and wording; ASCII hyphens only. The player's Pokémon are named plainly
 * with exact HP; the trainer's are "Red's Snorlax" with HP as a percentage.
 */
export type MessageKind = 'msg' | 'quiet' | 'turn' | 'switch' | 'faint' | 'end';

export interface PokemonDelta {
  /** `p` = the player, `r` = the trainer. */
  side: 'p' | 'r';
  name: string;
  hp?: number;
  maxhp?: number;
  status?: string;
  fainted?: boolean;
  /** Relative stat-stage changes. */
  boosts?: Record<string, number>;
  clearBoosts?: boolean;
  switchIn?: { species: string };
}

export interface SnapshotDelta {
  pokemon?: PokemonDelta;
  weather?: string | null;
  sideCondition?: { side: 'p' | 'r'; condition: string; active: boolean };
  clearAllBoosts?: boolean;
  turn?: number;
  outcome?: 'won' | 'lost' | 'draw';
}

export interface MessageEvent {
  kind: MessageKind;
  /** Display text (empty for pure bookkeeping lines). */
  text: string;
  snapshotDelta: SnapshotDelta | null;
  /** The protocol line this came from. */
  line: string;
}

export interface TranslatorOptions {
  /** The opponent trainer, e.g. "Red". */
  trainerName: string;
  /** The player's Showdown name (p1). Default "Player". */
  playerName?: string;
  /** Telemetry hook (`battle_unknown_protocol`). */
  onUnknown?: (kind: string, line: string) => void;
  /**
   * Ruleset generation (default 3). Gen 1 has one Special stat: its paired
   * Sp. Atk/Sp. Def lines read as "Special" once.
   */
  generation?: number;
}

export interface Translator {
  translate(lines: readonly string[]): MessageEvent[];
  /**
   * Seed known HP (after a restore) so the next damage line can say how
   * much was lost. Names are the battle names on each side.
   */
  prime(sides: {
    p: ReadonlyArray<{ name: string; hp: number; maxhp: number }>;
    r: ReadonlyArray<{ name: string; hp: number; maxhp: number }>;
  }): void;
}

const STATS: Record<string, string> = {
  atk: 'Attack',
  def: 'Defense',
  spa: 'Sp. Atk',
  spd: 'Sp. Def',
  spe: 'Speed',
  accuracy: 'accuracy',
  evasion: 'evasiveness',
};

const STATUS_GAINED: Record<string, string> = {
  par: 'is paralysed! It may be unable to move!',
  slp: 'fell asleep!',
  frz: 'was frozen solid!',
  brn: 'was burned!',
  psn: 'was poisoned!',
  tox: 'was badly poisoned!',
};
const STATUS_VERB: Record<string, string> = {
  par: 'paralysed',
  slp: 'put to sleep',
  frz: 'froze',
  brn: 'burned',
  psn: 'poisoned',
  tox: 'badly poisoned',
};
const STATUS_CURED: Record<string, string> = {
  slp: 'woke up!',
  frz: 'thawed out!',
  par: 'was cured of paralysis.',
  brn: 'was healed of its burn.',
  psn: 'was cured of its poisoning.',
  tox: 'was cured of its poisoning.',
};
const STATUS_ALREADY: Record<string, string> = {
  par: 'is already paralysed.',
  slp: 'is already asleep.',
  frz: 'is already frozen.',
  brn: 'already has a burn.',
  psn: 'is already poisoned.',
  tox: 'is already poisoned.',
};
const CANT: Record<string, string> = {
  slp: 'is fast asleep.',
  frz: 'is frozen solid!',
  par: "is paralysed! It can't move!",
  flinch: "flinched and couldn't move!",
  recharge: 'must recharge!',
  'Focus Punch': "lost its focus and couldn't move!",
  nopp: 'has no PP left for that move!',
  Truant: 'is loafing around!',
  Attract: 'is too infatuated to attack!',
  Taunt: "can't use that move after the taunt!",
  Disable: "can't use a disabled move!",
  Imprison: "can't use a sealed move!",
};
const WEATHER_START: Record<string, string> = {
  RainDance: 'It started to rain!',
  SunnyDay: 'The sunlight turned harsh!',
  Sandstorm: 'A sandstorm kicked up!',
  Hail: 'It started to hail!',
};
/** Weather set by an ability on entry. */
const WEATHER_ABILITY: Record<string, string> = {
  RainDance: 'made it rain!',
  SunnyDay: 'turned the sunlight harsh!',
  Sandstorm: 'whipped up a sandstorm!',
  Hail: 'brought a hailstorm!',
};
const WEATHER_UPKEEP: Record<string, string> = {
  RainDance: 'Rain continues to fall.',
  SunnyDay: 'The sunlight is strong.',
  Sandstorm: 'The sandstorm rages.',
  Hail: 'Hail continues to fall.',
};
const WEATHER_END: Record<string, string> = {
  RainDance: 'The rain stopped.',
  SunnyDay: 'The harsh sunlight faded.',
  Sandstorm: 'The sandstorm subsided.',
  Hail: 'The hail stopped.',
};

/** Bookkeeping lines that never produce text. */
const QUIET = new Set([
  '',
  'init',
  'title',
  'j',
  'J',
  'l',
  'L',
  'n',
  'N',
  'c',
  'chat',
  'raw',
  'html',
  'uhtml',
  'debug',
  'seed',
  'gametype',
  'player',
  'gen',
  'tier',
  'rule',
  'rated',
  'teamsize',
  'teampreview',
  'clearpoke',
  'poke',
  'start',
  'upkeep',
  'request',
  'inactive',
  'inactiveoff',
  'timestamp',
  't:',
  'error',
  'bigerror',
  'detailschange',
  '-formechange',
  'replace',
  'swap',
  '-anim',
  '-center',
  '-combine',
  '-waiting',
  '-mustrecharge',
  '-sethp',
  '-endability',
]);

interface Effect {
  type: 'ability' | 'item' | 'move' | 'raw';
  name: string;
}

function parseEffect(text: string | undefined): Effect | null {
  if (!text) return null;
  const match = /^(ability|item|move): (.+)$/.exec(text);
  return match
    ? { type: match[1] as Effect['type'], name: match[2]! }
    : { type: 'raw', name: text };
}

/** `[from] ...` and `[of] ...` tags, plus bare flags like `[silent]`. */
function tags(args: readonly string[]) {
  const from = parseEffect(args.find((a) => a.startsWith('[from] '))?.slice(7));
  const of = args.find((a) => a.startsWith('[of] '))?.slice(5);
  const flags = new Set(args.filter((a) => /^\[[a-z]+\]$/.test(a)).map((a) => a.slice(1, -1)));
  return { from, of, flags };
}

function amountText(amount: number, rising: boolean): string {
  if (amount === 0) return rising ? "won't go any higher!" : "won't go any lower!";
  if (amount === 1) return rising ? 'rose!' : 'fell!';
  if (amount === 2) return rising ? 'rose sharply!' : 'harshly fell!';
  return rising ? 'rose drastically!' : 'severely fell!';
}

/** "Mew" for the player, "Red's Snorlax" for the trainer. */
export function createTranslator(options: TranslatorOptions): Translator {
  const trainer = options.trainerName;
  const playerName = options.playerName ?? 'Player';
  const gb = (options.generation ?? 3) === 1;
  const hp = new Map<string, { hp: number; maxhp: number }>();
  let weather: string | null = null;
  let lastMove = '';

  const sideOf = (ident: string): 'p' | 'r' => (ident.startsWith('p1') ? 'p' : 'r');
  const nameOf = (ident: string) => ident.replace(/^p[12][a-z]?: /, '');
  const who = (ident: string) =>
    sideOf(ident) === 'p' ? nameOf(ident) : `${trainer}'s ${nameOf(ident)}`;
  const whose = (ident: string) => `${who(ident)}'s`;
  const team = (sideIdent: string) =>
    sideIdent.startsWith('p1') ? 'your team' : `${trainer}'s team`;
  const parseCondition = (condition: string) => {
    const [value = '0', status = ''] = condition.split(' ');
    const [current, max] = value.split('/').map(Number) as [number, number | undefined];
    return {
      hp: current,
      maxhp: max,
      status: status === 'fnt' ? '' : status,
      fainted: status === 'fnt',
    };
  };

  function hpChange(ident: string, condition: string) {
    const parsed = parseCondition(condition);
    const previous = hp.get(ident);
    const maxhp = parsed.maxhp ?? previous?.maxhp ?? 100;
    hp.set(ident, { hp: parsed.hp, maxhp });
    const delta: PokemonDelta = {
      side: sideOf(ident),
      name: nameOf(ident),
      hp: parsed.hp,
      maxhp,
      status: parsed.status,
    };
    if (parsed.fainted) delta.fainted = true;
    return { delta, change: previous ? parsed.hp - previous.hp : 0, maxhp };
  }

  function amount(ident: string, change: number, maxhp: number): string {
    const value = Math.abs(change);
    return sideOf(ident) === 'p'
      ? `${value} HP`
      : `${Math.max(1, Math.round((value * 100) / maxhp))}% of its health`;
  }

  function line(raw: string): MessageEvent {
    const parts = raw.startsWith('|') ? raw.slice(1).split('|') : ['', raw];
    const [command = '', ...args] = parts;
    const event = (
      kind: MessageKind,
      text: string,
      snapshotDelta: SnapshotDelta | null = null,
    ): MessageEvent => ({ kind, text, snapshotDelta, line: raw });
    const msg = (text: string, delta: SnapshotDelta | null = null) => event('msg', text, delta);
    const quiet = (text = '', delta: SnapshotDelta | null = null) => event('quiet', text, delta);
    const { from, of, flags } = tags(args);
    const [a0 = '', a1 = '', a2 = ''] = args;

    switch (command) {
      case 'turn':
        return event('turn', `Turn ${a0}`, { turn: Number(a0) });
      case 'switch':
      case 'drag': {
        const species = a1.split(',')[0]!;
        const { delta } = hpChange(a0, a2);
        delta.switchIn = { species };
        const text =
          command === 'drag'
            ? `${who(a0)} was dragged out!`
            : sideOf(a0) === 'p'
              ? `Go, ${nameOf(a0)}!`
              : `${trainer} sent out ${nameOf(a0)}!`;
        return event('switch', text, { pokemon: delta });
      }
      case 'move': {
        lastMove = a1;
        return msg(`${who(a0)} used ${a1}!`);
      }
      case 'faint':
        return event('faint', `${who(a0)} fainted!`, {
          pokemon: { side: sideOf(a0), name: nameOf(a0), hp: 0, fainted: true },
        });
      case 'win': {
        const won = a0 === playerName;
        return event('end', won ? `You beat ${trainer}!` : `${trainer} won the battle.`, {
          outcome: won ? 'won' : 'lost',
        });
      }
      case 'tie':
        return event('end', 'Both sides are out of Pokémon. The battle is a draw.', {
          outcome: 'draw',
        });
      case 'cant': {
        const reason = CANT[a1];
        return msg(`${who(a0)} ${reason ?? "couldn't move!"}`);
      }
      case '-damage': {
        const { delta, change, maxhp } = hpChange(a0, a1);
        const d = { pokemon: delta };
        if (!from) return quiet(`${who(a0)} lost ${amount(a0, change, maxhp)}.`, d);
        if (from.type === 'item') return msg(`${who(a0)} was hurt by its ${from.name}.`, d);
        if (from.type === 'ability') {
          return msg(`${who(a0)} was hurt by ${of ? `${whose(of)} ` : ''}${from.name}.`, d);
        }
        switch (from.name) {
          case 'Sandstorm':
            return msg(`${who(a0)} is buffeted by the sandstorm.`, d);
          case 'Hail':
            return msg(`${who(a0)} is pelted by hail.`, d);
          case 'psn':
          case 'tox':
            return msg(`${who(a0)} is hurt by poison.`, d);
          case 'brn':
            return msg(`${who(a0)} is hurt by its burn.`, d);
          case 'Leech Seed':
            return msg(`Leech Seed saps ${whose(a0)} health.`, d);
          case 'Spikes':
            return msg(`${who(a0)} is hurt by the spikes.`, d);
          case 'Recoil':
            return msg(`${who(a0)} is damaged by the recoil.`, d);
          case 'confusion':
            return msg('It hurt itself in its confusion!', d);
          case 'Curse':
            return msg(`${who(a0)} is afflicted by the curse.`, d);
          default:
            return msg(`${who(a0)} is hurt by ${from.name}.`, d);
        }
      }
      case '-heal': {
        const { delta, change, maxhp } = hpChange(a0, a1);
        const d = { pokemon: delta };
        if (flags.has('silent')) return quiet('', d);
        if (from?.type === 'item' && from.name === 'Leftovers') {
          return msg(`${who(a0)} restored a little HP using its Leftovers.`, d);
        }
        if (from?.type === 'item') return quiet(`${who(a0)} restored HP with its ${from.name}.`, d);
        if (from?.type === 'ability') return msg(`${whose(a0)} ${from.name} restored its HP.`, d);
        if (from?.name === 'drain')
          return msg(`${of ? who(of) : 'The target'} had its energy drained!`, d);
        return msg(`${who(a0)} regained ${amount(a0, change, maxhp)}.`, d);
      }
      case '-sethp': {
        const { delta } = hpChange(a0, a1);
        return quiet('', { pokemon: delta });
      }
      case '-status': {
        const d = { pokemon: { side: sideOf(a0), name: nameOf(a0), status: a1 } };
        if (from?.type === 'move' && from.name === 'Rest')
          return msg(`${who(a0)} slept and became healthy!`, d);
        if (from?.type === 'ability' && of) {
          return msg(`${whose(of)} ${from.name} ${STATUS_VERB[a1] ?? 'affected'} ${who(a0)}!`, d);
        }
        return msg(`${who(a0)} ${STATUS_GAINED[a1] ?? `is affected by ${a1}.`}`, d);
      }
      case '-curestatus': {
        const d = { pokemon: { side: sideOf(a0), name: nameOf(a0), status: '' } };
        if (from?.type === 'ability')
          return quiet(`${whose(a0)} ${from.name} cured its status.`, d);
        return msg(`${who(a0)} ${STATUS_CURED[a1] ?? 'was cured.'}`, d);
      }
      case '-cureteam':
        return msg(
          `${team(a0)[0]!.toUpperCase()}${team(a0).slice(1)} was cured of every status problem.`,
        );
      case '-boost':
      case '-unboost': {
        const n = Number(a2);
        const rising = command === '-boost';
        const delta = {
          pokemon: { side: sideOf(a0), name: nameOf(a0), boosts: { [a1]: rising ? n : -n } },
        };
        // Gen 1: Sp. Def always moves with Sp. Atk (one Special stat), so say it once.
        if (gb && a1 === 'spd') return quiet('', delta);
        const stat = gb && a1 === 'spa' ? 'Special' : (STATS[a1] ?? a1);
        return msg(`${whose(a0)} ${stat} ${amountText(n, rising)}`, delta);
      }
      case '-setboost':
        return msg(`${who(a0)} maximised its ${STATS[a1] ?? a1}!`);
      case '-swapboost':
      case '-copyboost':
        return msg(`${who(a0)} copied the stat changes.`);
      case '-clearboost':
        return msg(`${whose(a0)} stat changes were removed.`, {
          pokemon: { side: sideOf(a0), name: nameOf(a0), clearBoosts: true },
        });
      case '-clearallboost':
        return msg('Every stat change was eliminated!', { clearAllBoosts: true });
      case '-clearnegativeboost':
        return msg(`${whose(a0)} lowered stats were restored.`);
      case '-invertboost':
        return msg(`${whose(a0)} stat changes were inverted.`);
      case '-weather': {
        if (a0 === 'none') {
          const text = (weather && WEATHER_END[weather]) || 'The weather cleared.';
          weather = null;
          return msg(text, { weather: null });
        }
        if (flags.has('upkeep')) return quiet(WEATHER_UPKEEP[a0] ?? '', { weather: a0 });
        weather = a0;
        if (from?.type === 'ability' && of) {
          const effect = WEATHER_ABILITY[a0] ?? `changed the weather.`;
          return msg(`${whose(of)} ${from.name} ${effect}`, { weather: a0 });
        }
        return msg(WEATHER_START[a0] ?? `The weather changed.`, { weather: a0 });
      }
      case '-fieldstart':
        return msg(`${parseEffect(a0)?.name ?? a0} took effect.`);
      case '-fieldend':
        return msg(`${parseEffect(a0)?.name ?? a0} wore off.`);
      case '-fieldactivate':
        return msg(`${parseEffect(a0)?.name ?? a0} activated.`);
      case '-sidestart':
      case '-sideend': {
        const condition = parseEffect(a1)?.name ?? a1;
        const side: 'p' | 'r' = a0.startsWith('p1') ? 'p' : 'r';
        const active = command === '-sidestart';
        const d = { sideCondition: { side, condition, active } } satisfies SnapshotDelta;
        const theirs = team(a0);
        if (active) {
          if (condition === 'Reflect')
            return msg(`Reflect now guards ${theirs} against physical moves.`, d);
          if (condition === 'Light Screen') {
            return msg(`Light Screen now guards ${theirs} against special moves.`, d);
          }
          if (condition === 'Spikes') return msg(`Spikes were scattered around ${theirs}.`, d);
          return msg(`${condition} now protects ${theirs}.`, d);
        }
        if (from?.name === 'Rapid Spin' && of)
          return msg(`${who(of)} blew away the ${condition.toLowerCase()}!`, d);
        if (lastMove === 'Brick Break') return msg(`The ${condition} was shattered!`, d);
        return msg(`${condition} wore off for ${theirs}.`, d);
      }
      case '-start': {
        const effect = parseEffect(a1)?.name ?? a1;
        switch (effect) {
          case 'Substitute':
            return msg(`${who(a0)} put up a substitute!`);
          case 'confusion':
            return msg(`${who(a0)} became confused${flags.has('fatigue') ? ' from fatigue' : ''}!`);
          case 'Leech Seed':
            return msg(`${who(a0)} was seeded!`);
          case 'Curse':
            return msg(
              `${of ? who(of) : 'The user'} cut its own HP and laid a curse on ${who(a0)}!`,
            );
          case 'Flash Fire':
            return msg(`The power of ${whose(a0)} Fire moves rose!`);
          case 'Focus Energy':
            return msg(`${who(a0)} is getting pumped!`);
          case 'Taunt':
            return msg(`${who(a0)} fell for the taunt!`);
          case 'Encore':
            return msg(`${who(a0)} received an encore!`);
          case 'Disable':
            return msg(`${whose(a0)} ${a2 || 'move'} was disabled!`);
          case 'Attract':
            return msg(`${who(a0)} fell in love!`);
          case 'Yawn':
            return msg(`${who(a0)} grew drowsy!`);
          case 'Ingrain':
            return msg(`${who(a0)} planted its roots!`);
          default:
            return msg(`${effect} started on ${who(a0)}.`);
        }
      }
      case '-end': {
        const effect = parseEffect(a1)?.name ?? a1;
        switch (effect) {
          case 'Substitute':
            return msg(`${whose(a0)} substitute faded!`);
          case 'confusion':
            return msg(`${who(a0)} snapped out of its confusion!`);
          case 'Leech Seed':
            return msg(`${who(a0)} was freed from Leech Seed!`);
          case 'Flash Fire':
            return quiet();
          case 'Taunt':
            return msg(`${who(a0)} shook off the taunt.`);
          case 'Encore':
            return msg(`${whose(a0)} encore ended.`);
          case 'Disable':
            return msg(`${whose(a0)} move is no longer disabled.`);
          default:
            return msg(`${effect} wore off for ${who(a0)}.`);
        }
      }
      case '-activate': {
        const effect = parseEffect(a1)?.name ?? a1;
        switch (effect) {
          case 'Protect':
          case 'Detect':
            return msg(`${who(a0)} protected itself!`);
          case 'Substitute':
            return msg(`The substitute took the hit for ${who(a0)}!`);
          case 'confusion':
            return msg(`${who(a0)} is confused!`);
          case 'Pursuit':
            return msg(`${who(a0)} is caught as it tries to switch out!`);
          case 'Struggle':
            return msg(`${who(a0)} has no moves left!`);
          case 'Destiny Bond':
            return msg(`${who(a0)} took its attacker down with it!`);
          default:
            return msg(`${effect} activated for ${who(a0)}.`);
        }
      }
      case '-singleturn': {
        const effect = parseEffect(a1)?.name ?? a1;
        if (effect === 'Protect' || effect === 'Detect') return msg(`${who(a0)} braced itself!`);
        if (effect === 'Focus Punch') return msg(`${who(a0)} is tightening its focus!`);
        if (effect === 'Endure') return msg(`${who(a0)} braced itself to endure!`);
        if (effect === 'Roost') return msg(`${who(a0)} landed to rest for the turn.`);
        return msg(`${who(a0)} used ${effect}.`);
      }
      case '-singlemove': {
        const effect = parseEffect(a1)?.name ?? a1;
        if (effect === 'Destiny Bond')
          return msg(`${who(a0)} wants to take its attacker down with it!`);
        return msg(`${who(a0)} used ${effect}.`);
      }
      case '-prepare':
        return msg(`${who(a0)} is getting ready to use ${a1}!`);
      case '-fail': {
        if (from?.type === 'ability') {
          if (a1 === 'unboost') {
            return msg(
              `${whose(a0)} ${from.name} keeps its ${a2 && STATS[a2] ? STATS[a2] : 'stats'} from falling!`,
            );
          }
          return msg(`${whose(a0)} ${from.name} blocked it!`);
        }
        if (a1 && STATUS_ALREADY[a1]) return msg(`${who(a0)} ${STATUS_ALREADY[a1]}`);
        if (a1 === 'move: Substitute') {
          return msg(
            flags.has('weak')
              ? `${who(a0)} is too weak to make a substitute.`
              : `${who(a0)} already has a substitute.`,
          );
        }
        return msg('But it failed!');
      }
      case '-block':
        return msg(`${who(a0)} blocked the move${from ? ` with ${from.name}` : ''}.`);
      case '-notarget':
        return msg('But there was no target...');
      case '-miss':
        return msg(a1 ? `${who(a1)} avoided the attack!` : `${whose(a0)} attack missed!`);
      case '-immune':
        if (from?.type === 'ability') {
          if (from.name === 'Sturdy') return msg(`${whose(a0)} Sturdy blocked the one-hit KO!`);
          return msg(`${whose(a0)} ${from.name} made it immune!`);
        }
        return msg(
          flags.has('ohko') ? `${who(a0)} is unaffected!` : `It doesn't affect ${who(a0)}...`,
        );
      case '-supereffective':
        return msg("It's super effective!");
      case '-resisted':
        return msg("It's not very effective...");
      case '-crit':
        return msg('A critical hit!');
      case '-ohko':
        return msg("It's a one-hit KO!");
      case '-hitcount':
        return msg(`It hit ${a1} time${a1 === '1' ? '' : 's'}!`);
      case '-nothing':
        return msg('But nothing happened!');
      case '-hint':
        // Showdown explains some silent failures (Fake Out after turn one) with a hint only.
        return a0.includes('only works') ? msg('But it failed!') : quiet();
      case '-message':
      case 'message':
        return msg(a0);
      case '-item':
        return msg(`${who(a0)} obtained ${a1}.`);
      case '-enditem':
        if (flags.has('eat')) return msg(`${who(a0)} ate its ${a1}!`);
        if (from?.type === 'move' && of) return msg(`${who(of)} knocked off ${whose(a0)} ${a1}!`);
        return msg(`${whose(a0)} ${a1} was used up.`);
      case '-ability': {
        if (from?.type === 'ability' && from.name === 'Trace' && of) {
          return msg(`${who(a0)} traced ${whose(of)} ${a1}!`);
        }
        if (a1 === 'Intimidate') return msg(`${who(a0)} intimidates the foe!`);
        if (a1 === 'Pressure') return msg(`${who(a0)} is exerting its Pressure!`);
        return msg(`${whose(a0)} ${a1} activated!`);
      }
      case '-transform':
        return msg(`${who(a0)} transformed into ${nameOf(a1)}!`);
      default:
        if (QUIET.has(command)) return quiet();
        options.onUnknown?.(command, raw);
        return quiet('Something happened in the battle.');
    }
  }

  return {
    translate: (lines) => protocolLines(lines).map(line),
    prime(sides) {
      for (const mon of sides.p) hp.set(`p1a: ${mon.name}`, { hp: mon.hp, maxhp: mon.maxhp });
      for (const mon of sides.r) hp.set(`p2a: ${mon.name}`, { hp: mon.hp, maxhp: mon.maxhp });
    },
  };
}

/** One-shot translation (no state carried between calls). */
export function translateProtocol(
  lines: readonly string[],
  options: TranslatorOptions,
): MessageEvent[] {
  return createTranslator(options).translate(lines);
}
