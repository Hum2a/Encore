import type { Snapshot } from '@encore/battle-engine';
import {
  battleScore,
  resultFromState,
  switchCount,
  type CompiledSet,
  type MessageEvent,
  type SummitPlayState,
} from '@encore/game-summit';

export const SUMMIT_HOW_TO: readonly string[] = [
  'Everyone gets the same six Pokémon today. Read their moves and Red’s team, then pick a lead.',
  'Each turn, choose a move or switch (a switch uses your turn). The move panel shows type, power, accuracy and expected damage.',
  'Knock out all six of Red’s Pokémon to win. If all of yours faint, or you give up, it’s a loss.',
  'One official battle per day. It saves as you go and can’t be restarted. Practice is unlimited.',
];

/** Next 00:00 UTC, and the time left until then. */
export function nextUtcMidnight(now: Date): { at: Date; ms: number } {
  const at = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1));
  return { at, ms: at.getTime() - now.getTime() };
}

export function formatCountdown(ms: number): string {
  const minutes = Math.max(0, Math.floor(ms / 60_000));
  const hours = Math.floor(minutes / 60);
  return hours > 0 ? `${hours}h ${minutes % 60}m` : `${minutes}m`;
}

export interface SpeedEntry {
  side: 'you' | 'trainer';
  name: string;
  speed: number;
}

/** Everyone ranked by Speed, fastest first (ties keep your Pokémon first). */
export function speedOrder(
  team: readonly CompiledSet[],
  foes: readonly CompiledSet[],
): SpeedEntry[] {
  return [
    ...team.map((set) => ({
      side: 'you' as const,
      name: set.name ?? set.species,
      speed: set.stats.spe,
    })),
    ...foes.map((set) => ({
      side: 'trainer' as const,
      name: set.name ?? set.species,
      speed: set.stats.spe,
    })),
  ].sort((a, b) => b.speed - a.speed || (a.side === b.side ? 0 : a.side === 'you' ? -1 : 1));
}

/** Trainer slots the player has seen: every slot that has been active. */
export function seenSlots(state: SummitPlayState, current: Snapshot | null): Set<number> {
  const seen = new Set<number>();
  for (const turn of state.turns) seen.add(turn.snapshot.ra);
  if (current) seen.add(current.ra);
  seen.delete(-1);
  return seen;
}

/** The log grouped by turn: [turn number, messages]. */
export function groupLog(log: readonly MessageEvent[]): Array<[number, string[]]> {
  const groups: Array<[number, string[]]> = [[0, []]];
  for (const event of log) {
    if (event.kind === 'turn') groups.push([Number(/\d+/.exec(event.text)?.[0] ?? 0), []]);
    else groups[groups.length - 1]![1].push(event.text);
  }
  return groups.filter(([, lines]) => lines.length > 0);
}

/** Analytics props for `summit_battle_end` (null while playing or when voided). */
export function summitBattleEndProps(state: SummitPlayState) {
  const result = resultFromState(state);
  if (!result) return null;
  return {
    outcome: result.outcome,
    turns: result.turns,
    left: result.left,
    score: battleScore(result).score,
    forfeit: result.forfeited,
    switches: switchCount(state),
  };
}

/** Why an official battle is read-only in this tab (see `useBattle` locks). */
export function lockMessage(lock: string): string {
  if (lock === 'taken') {
    return 'This battle is open in another tab. Use Take over this tab below, or close the other tab.';
  }
  if (lock === 'unsupported') {
    return 'This browser cannot guard against playing the same daily in two tabs, so the battle is read-only here.';
  }
  return 'Checking for other tabs…';
}

/** "Lucky", "Unlucky" or "About even" for the battle report's -100..100 luck meter. */
export function luckLabel(meter: number): string {
  if (meter >= 25) return 'Lucky';
  if (meter <= -25) return 'Unlucky';
  return 'About even';
}

export type SandboxAccess = 'loading' | 'open' | 'locked';

/** Premium gate (ADR 0016): open when billing is off or the player is entitled. */
export function sandboxAccess(entitlement: {
  billingEnabled: boolean;
  entitled: boolean;
}): SandboxAccess {
  return !entitlement.billingEnabled || entitlement.entitled ? 'open' : 'locked';
}

/** What happened to the six between battles, in one sentence or three. */
export function gauntletRulesText(restore: number, revive: number): string {
  const parts = ['Your six carry their HP and PP from battle to battle.'];
  if (restore > 0) parts.push(`Each one still standing got ${restore}% of its max HP back.`);
  if (revive > 0) parts.push(`Fainted ones came back with ${revive}% of their max HP.`);
  parts.push('Status conditions cleared. Pick who leads.');
  return parts.join(' ');
}
