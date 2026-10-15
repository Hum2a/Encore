import { Battle, Dex, type Pokemon, type PokemonSet, type Side } from '@pkmn/sim';
import { makeRng, type Rng } from '@encore/engine-core';
import {
  getAi,
  type AiContext,
  type AiMon,
  type AiMoveInfo,
  type AiView,
  type ScoredMove,
} from './ai/index.js';
import { simDamage } from './ai/damage.js';
import { analyzeBattle, type BattleReport, type MoveData } from './analysis.js';
import { BattleError } from './errors.js';
import { logHash } from './hash.js';
import { protocolLines } from './protocol.js';
import { availableMoves, finalOutcomes, snapshot, switchSlots, type Slots } from './snapshot.js';
import type {
  Action,
  BattleSet,
  BattleSetup,
  CarrySlot,
  MoveForecast,
  Resolution,
  Snapshot,
} from './types.js';
import { ENGINE_VERSION } from './version.js';
import { installAdapterRules } from './rules.js';

function team(sets: BattleSet[], lead: number, dex: Battle['dex']): PokemonSet[] {
  if (
    !Array.isArray(sets) ||
    sets.length < 1 ||
    sets.length > 6 ||
    !Number.isInteger(lead) ||
    lead < 0 ||
    lead >= sets.length
  )
    throw new BattleError('engine_crash', 'Invalid team/lead');
  for (const set of sets) {
    if (
      !dex.species.get(set.species).exists ||
      !set.moves.length ||
      set.moves.length > 4 ||
      set.moves.some((m) => !dex.moves.get(m).exists)
    )
      throw new BattleError('engine_crash', 'Unknown species or move');
  }
  const order = [sets[lead]!, ...sets.filter((_, i) => i !== lead)];
  return order.map(
    (set) =>
      ({
        name: set.species,
        item: '',
        // Gen 1-2 have no abilities: an unset ability must not pick up a later one.
        ability: dex.gen <= 2 ? 'No Ability' : dex.species.get(set.species).abilities['0'],
        nature: 'Serious',
        gender: 'M',
        level: 100,
        ...structuredClone(set),
      }) as PokemonSet,
  );
}

/**
 * Set carried HP and PP on the player's freshly built side (side order is
 * the lead first, then the other original slots in order). Fainted members
 * stay fainted; the lead must be able to battle.
 */
function applyCarry(side: Side, lead: number, carry: ReadonlyArray<CarrySlot | null>): void {
  if (carry.length !== side.pokemon.length)
    throw new BattleError('engine_crash', 'Carry does not match the team');
  const original = [lead, ...side.pokemon.map((_, i) => i).filter((i) => i !== lead)];
  side.pokemon.forEach((pokemon, index) => {
    const state = carry[original[index]!];
    if (!state) return;
    if (
      !Number.isInteger(state.hp) ||
      state.hp < 0 ||
      state.hp > pokemon.maxhp ||
      !Array.isArray(state.pp) ||
      state.pp.length !== pokemon.baseMoveSlots.length
    )
      throw new BattleError('engine_crash', 'Invalid carried state');
    if (state.hp === 0) {
      if (index === 0) throw new BattleError('engine_crash', 'A fainted Pokémon cannot lead');
      pokemon.hp = 0;
      pokemon.fainted = true;
      pokemon.status = 'fnt' as Pokemon['status'];
    } else {
      pokemon.hp = state.hp;
    }
    pokemon.baseMoveSlots.forEach((slot, i) => {
      const pp = state.pp[i]!;
      if (!Number.isInteger(pp) || pp < 0 || pp > slot.maxpp)
        throw new BattleError('engine_crash', 'Invalid carried PP');
      slot.pp = pp;
    });
    pokemon.moveSlots.forEach((slot, i) => {
      slot.pp = pokemon.baseMoveSlots[i]?.pp ?? slot.pp;
    });
  });
}

export class BattleRuntime {
  private battle!: Battle;
  private slots: Slots = new Map();
  private aiRng!: Rng;
  private disposed = false;
  private readonly setup: BattleSetup;
  constructor(setup: BattleSetup) {
    this.setup = structuredClone(setup);
    this.init();
  }
  private init(): void {
    if (this.setup.engineVersion && this.setup.engineVersion !== ENGINE_VERSION)
      throw new BattleError('version_mismatch', 'Pinned engine is unavailable');
    if (!/^gen[1-9]customgame(?:@@@[^\r\n]+)?$/.test(this.setup.format))
      throw new BattleError('engine_crash', 'Only Gen 1-9 singles formats are supported');
    if (
      this.setup.seed.length !== 4 ||
      this.setup.seed.some((n) => !Number.isInteger(n) || n < 0 || n > 65535)
    )
      throw new BattleError('engine_crash', 'Invalid battle seed');
    if (
      !Number.isInteger(this.setup.turnCap ?? 500) ||
      (this.setup.turnCap ?? 500) < 1 ||
      (this.setup.turnCap ?? 500) > 500
    )
      throw new BattleError('engine_crash', 'Invalid turn cap');
    getAi(this.setup.p2.ai.profile);
    this.aiRng = makeRng(this.setup.p2.ai.seed);
    installAdapterRules(this.setup.format.slice(0, 4));
    // Construct without players so options can be installed before the first switch-in.
    const format = Dex.formats.get(this.setup.format, true);
    this.battle = new Battle({
      formatid: format.id,
      format,
      seed: this.setup.seed.join(',') as `${number},${string}`,
    });
    const win = this.battle.win;
    this.battle.win = function (side) {
      const winner = !side ? undefined : typeof side === 'string' ? this.getSide(side) : side;
      const accepted = win.call(this, side);
      if (accepted)
        finalOutcomes.set(
          this,
          !winner || !this.sides.includes(winner) ? 'tie' : winner.n === 0 ? 'won' : 'lost',
        );
      return accepted;
    };
    const endTurn = this.battle.endTurn;
    const cap = this.setup.turnCap ?? 500;
    this.battle.endTurn = function () {
      if (this.turn >= cap) {
        this.tie();
        return;
      }
      endTurn.call(this);
    };
    this.battle.setPlayer('p1', {
      name: this.setup.p1.name,
      team: team(this.setup.p1.team, this.setup.p1.lead, this.battle.dex),
    });
    // Gauntlet carry-over goes in before p2 joins (joining starts the battle).
    if (this.setup.p1.carry) applyCarry(this.battle.p1, this.setup.p1.lead, this.setup.p1.carry);
    this.battle.setPlayer('p2', {
      name: this.setup.p2.name,
      team: team(this.setup.p2.team, this.setup.p2.lead ?? 0, this.battle.dex),
    });
    // Starting the battle recounts each side; carried faints must not count.
    if (this.setup.p1.carry)
      this.battle.p1.pokemonLeft = this.battle.p1.pokemon.filter((p) => !p.fainted).length;
    this.slots = new Map();
    for (const [side, lead] of [
      [this.battle.p1, this.setup.p1.lead],
      [this.battle.p2, this.setup.p2.lead ?? 0],
    ] as const) {
      const original = [
        lead,
        ...Array.from({ length: side.pokemon.length }, (_, i) => i).filter((i) => i !== lead),
      ];
      side.pokemon.forEach((p, i) => this.slots.set(p, original[i]!));
    }
    // Gen 5+ custom games request team preview; ordering was already fixed by the lead.
    if (this.battle.requestState === 'teampreview')
      this.battle.makeChoices(
        `team ${this.battle.p1.pokemon.map((_, i) => i + 1).join('')}`,
        `team ${this.battle.p2.pokemon.map((_, i) => i + 1).join('')}`,
      );
    if (this.setup.options?.startingWeather) {
      this.battle.field.setWeather(this.setup.options.startingWeather, this.battle.p1.active[0]!);
      // Starting weather is a persistent field option, not a five-turn weather move.
      delete this.battle.field.weatherState.duration;
    }
  }
  private alive(): void {
    if (this.disposed) throw new BattleError('engine_crash', 'Battle was disposed');
  }
  state(): Snapshot {
    this.alive();
    return snapshot(this.battle, this.slots, { reportPp: this.setup.reportPp === true });
  }
  initial(): Resolution {
    this.alive();
    return this.withForecast({
      state: this.state(),
      protocol: protocolLines(this.battle.log),
      record: null,
    });
  }
  /** Player move forecasts against the active foe (empty during a forced switch). */
  forecast(): MoveForecast[] {
    this.alive();
    const side = this.battle.p1;
    const request = side.activeRequest;
    const defender = side.foe.active[0];
    if (this.battle.ended || !request || request.wait || request.forceSwitch?.[0] || !defender)
      return [];
    const percent = (hp: number) =>
      Math.max(0, Math.min(100, Math.floor((hp * 100) / Math.max(1, defender.maxhp))));
    return this.scoredMoves(side)
      .filter((move) => !move.status)
      .map((move) => ({
        idx: move.idx,
        min: move.min,
        max: move.max,
        percentMin: percent(move.min),
        percentMax: percent(move.max),
        accuracy: move.accuracy,
        effectiveness: move.effectiveness,
      }));
  }
  private withForecast(resolution: Resolution): Resolution {
    return this.setup.forecast ? { ...resolution, forecast: this.forecast() } : resolution;
  }
  private choice(side: Side, action: Action): string {
    if (!action || typeof action !== 'object')
      throw new BattleError('illegal_choice', 'Invalid action');
    if (this.battle.ended) throw new BattleError('illegal_choice', 'Battle has ended');
    const request = side.activeRequest;
    if (!request || request.wait || side.isChoiceDone())
      throw new BattleError('illegal_choice', 'No player request');
    if (action.type === 'forfeit') {
      if (request.forceSwitch?.[0])
        throw new BattleError('illegal_choice', 'A forced switch must be selected');
      return '';
    }
    if (!Number.isInteger(action.idx) || action.idx < 0)
      throw new BattleError('illegal_choice', 'Invalid choice index');
    if (action.type === 'switch') {
      if (!switchSlots(side, this.slots).includes(action.idx))
        throw new BattleError('illegal_choice', 'Unavailable switch');
      const position = side.pokemon.findIndex((p) => this.slots.get(p) === action.idx);
      return `switch ${position + 1}`;
    }
    if (action.type !== 'move' || request.forceSwitch?.[0])
      throw new BattleError('illegal_choice', 'A switch is required');
    const moves = availableMoves(this.battle, side);
    if (!moves[action.idx] || moves[action.idx]!.disabled)
      throw new BattleError('illegal_choice', 'Unavailable move');
    return `move ${action.idx + 1}`;
  }
  private scoredMoves(side: Side, pokemon = side.active[0]!): ScoredMove[] {
    const defender = side.foe.active[0]!;
    const moves = pokemon.isActive
      ? availableMoves(this.battle, side)
      : pokemon.moveSlots.map((slot) => ({
          id: slot.id,
          disabled: slot.disabled || slot.pp === 0,
        }));
    return moves.flatMap((move, idx) => {
      if (move.disabled) return [];
      const dexMove = this.battle.dex.moves.get(move.id);
      // Gen 1 "Recharge" is a request pseudo-move with no move data: nothing to forecast.
      const nonDamaging = dexMove.category === 'Status' || !dexMove.exists;
      const range = nonDamaging
        ? {
            min: 0,
            max: 0,
            effectiveness: 1,
            accuracy: dexMove.accuracy === true ? 100 : dexMove.accuracy,
          }
        : simDamage({ battle: this.battle, attacker: pokemon, defender, move: move.id });
      return [{ idx, ...range, targetHp: defender.hp, status: nonDamaging }];
    });
  }
  /** One Pokémon as AIs see it (pure reads of simulator state). */
  private aiMon(pokemon: Pokemon): AiMon {
    const species = pokemon.species;
    return {
      slot: this.slots.get(pokemon) ?? -1,
      species: species.name,
      types: pokemon.getTypes(),
      baseStats: { ...species.baseStats },
      hp: pokemon.hp,
      maxhp: pokemon.maxhp,
      status: pokemon.status,
      boosts: { ...pokemon.boosts },
      volatiles: Object.keys(pokemon.volatiles),
      ability: pokemon.ability,
      firstTurn: pokemon.activeTurns === 0,
      lastMove: pokemon.lastMove?.id ?? '',
    };
  }

  /** Read-only battle view for heuristic profiles; never touches RNG or the log. */
  private aiView(side: Side): AiView {
    const dex = this.battle.dex;
    const self = side.active[0]!;
    const foe = side.foe.active[0]!;
    const moveInfo: AiMoveInfo[] = availableMoves(this.battle, side).map((slot, idx) => {
      const move = dex.moves.get(slot.id);
      const selfBoosts =
        move.target === 'self' && move.boosts ? move.boosts : (move.self?.boosts ?? undefined);
      return {
        idx,
        id: move.id,
        type: move.type,
        category: slot.category,
        basePower: move.basePower,
        disabled: slot.disabled,
        status: move.status ?? '',
        volatileStatus: move.volatileStatus ?? '',
        selfBoosts: Object.fromEntries(
          Object.entries(selfBoosts ?? {}).filter(([, n]) => (n ?? 0) > 0),
        ) as Record<string, number>,
        sideCondition: move.sideCondition ?? '',
        weather: move.weather ? String(move.weather).toLowerCase() : '',
        heals:
          Boolean(move.heal) || ['rest', 'moonlight', 'morningsun', 'synthesis'].includes(move.id),
        selfDestructs: Boolean(move.selfdestruct),
        priority: move.priority,
      };
    });
    const remaining = (s: Side) => s.pokemon.filter((p) => !p.fainted).length;
    return {
      generation: this.battle.gen,
      weather: this.battle.field.weather,
      self: this.aiMon(self),
      foe: this.aiMon(foe),
      bench: side.pokemon.filter((p) => !p.isActive && !p.fainted).map((p) => this.aiMon(p)),
      selfRemaining: remaining(side),
      foeRemaining: remaining(side.foe),
      moveInfo,
      selfSide: Object.keys(side.sideConditions),
      foeSide: Object.keys(side.foe.sideConditions),
      effectiveness: (attackType, defenderTypes) =>
        dex.getImmunity(attackType, [...defenderTypes])
          ? 2 ** dex.getEffectiveness(attackType, [...defenderTypes])
          : 0,
    };
  }

  private contextFor(side: Side, rng: Rng, params: Readonly<Record<string, number>>): AiContext {
    const needSwitch = !!side.activeRequest?.forceSwitch?.[0];
    // Bench move scores are only needed for a forced switch (they cost forecasts).
    const switches = switchSlots(side, this.slots).map((idx) => ({
      idx,
      moves: needSwitch
        ? this.scoredMoves(
            side,
            side.pokemon.find((p) => this.slots.get(p) === idx)!,
          )
        : [],
    }));
    return {
      needSwitch,
      moves: needSwitch ? [] : this.scoredMoves(side),
      switches,
      rng,
      params,
      view: this.aiView(side),
    };
  }

  /**
   * The AI context for a side, for Node tooling (`summit:balance` drives the
   * player with the `heuristic` profile). Uses the caller's RNG, so the
   * battle's own streams are untouched.
   */
  aiContext(
    sideId: 'p1' | 'p2',
    rng: Rng,
    params: Readonly<Record<string, number>> = {},
  ): AiContext {
    this.alive();
    return this.contextFor(sideId === 'p1' ? this.battle.p1 : this.battle.p2, rng, params);
  }

  /** Move odds from the pinned Dex for the battle report. */
  private moveData(name: string): MoveData | undefined {
    const move = this.battle.dex.moves.get(name);
    if (!move.exists) return undefined;
    const chance = move.secondary?.chance ?? move.secondaries?.[0]?.chance ?? 0;
    return {
      accuracy: move.accuracy === true ? true : move.accuracy,
      critRatio: move.critRatio ?? 1,
      secondaryChance: chance,
      damaging: move.category !== 'Status',
    };
  }

  /**
   * Battle report for a journal (section 9, #5): re-simulates `actions` on a
   * detached copy, collects the canonical protocol and analyses it. Never
   * touches this runtime's state or RNG.
   */
  report(actions: readonly Action[]): BattleReport {
    this.alive();
    if (!Array.isArray(actions) || actions.length > 10_000)
      throw new BattleError('replay_rejected', 'Invalid journal length');
    const copy = new BattleRuntime({ ...this.setup, forecast: false });
    try {
      const lines = [...copy.initial().protocol];
      for (const action of actions) lines.push(...copy.choose(action).protocol);
      const names = (team: BattleSetup['p1']['team']) => team.map((s) => s.name ?? s.species);
      return analyzeBattle(lines, {
        teams: { p: names(this.setup.p1.team), r: names(this.setup.p2.team) },
        moveData: (name) => copy.moveData(name),
        generation: copy.battle.gen,
      });
    } finally {
      copy.destroy();
    }
  }

  private driveOpponent(): void {
    for (let guard = 0; guard < 100 && !this.battle.ended; guard++) {
      if (this.battle.turn > (this.setup.turnCap ?? 500)) {
        this.battle.tie();
        return;
      }
      const player = this.battle.p1;
      if (player.activeRequest && !player.activeRequest.wait && !player.isChoiceDone()) return;
      const side = this.battle.p2;
      if (!side.activeRequest || side.activeRequest.wait || side.isChoiceDone())
        throw new BattleError('engine_crash', 'Simulator has no actionable request');
      const action = getAi(this.setup.p2.ai.profile)(
        this.contextFor(side, this.aiRng, this.setup.p2.ai.params ?? {}),
      );
      if (!this.battle.choose('p2', this.choice(side, action)))
        throw new BattleError('engine_crash', 'AI choice rejected');
    }
    if (!this.battle.ended) throw new BattleError('engine_crash', 'AI request loop exceeded limit');
  }
  choose(action: Action): Resolution {
    this.alive();
    const input = this.choice(this.battle.p1, action);
    const start = this.battle.log.length;
    if (action.type === 'forfeit') this.battle.win(this.battle.p2);
    else {
      if (!this.battle.choose('p1', input)) {
        this.battle.p1.clearChoice();
        throw new BattleError('illegal_choice', 'Simulator rejected the action');
      }
      this.driveOpponent();
    }
    const state = this.state();
    const protocol = protocolLines(this.battle.log.slice(start));
    return this.withForecast({
      state,
      protocol,
      record: {
        action: structuredClone(action),
        logHash: logHash(protocol),
        snapshot: state,
        outcome: state.outcome,
      },
    });
  }
  replay(actions: readonly Action[], expectedHashes?: readonly number[]): Resolution {
    this.alive();
    if (
      !Array.isArray(actions) ||
      actions.length > 10_000 ||
      (expectedHashes && expectedHashes.length !== actions.length)
    )
      throw new BattleError('replay_rejected', 'Invalid journal length');
    // Validate on a detached runtime, then adopt it only after the whole journal matches.
    // Forecasts only matter for the final state, so the copy skips them per step.
    const copy = new BattleRuntime({ ...this.setup, forecast: false });
    try {
      let result = copy.initial();
      for (let i = 0; i < actions.length; i++) {
        result = copy.choose(actions[i]!);
        if (expectedHashes && result.record?.logHash !== expectedHashes[i])
          throw new BattleError('replay_rejected', `Log mismatch at action ${i}`);
      }
      this.battle.destroy();
      this.battle = copy.battle;
      this.slots = copy.slots;
      this.aiRng = copy.aiRng;
      copy.disposed = true;
      return this.withForecast(result);
    } catch (error) {
      copy.destroy();
      throw new BattleError(
        'replay_rejected',
        error instanceof Error ? error.message : 'Replay failed',
      );
    }
  }
  destroy(): void {
    if (!this.disposed) this.battle?.destroy();
    this.disposed = true;
    this.slots.clear();
  }
}
