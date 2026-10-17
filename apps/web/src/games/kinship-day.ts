import {
  ANIMALS,
  getAnimal,
  getGuessedAnimal,
  getTaxon,
  normalizeAnimalName,
  searchAnimals,
  type Animal,
  type KinshipPlayState,
} from '@encore/game-kinship';
import type { KinshipNameStyle } from './kinship-name-pref.js';

export const COACH_KEY = 'encore:kinship-coach';
export const RECENT_GUESSES_KEY = 'encore:kinship-recent';
export const RECENT_GROUPS_KEY = 'encore:kinship-recent-groups';
export const PAR_KEY = 'encore:kinship-par';

export const RANK_LETTER: Record<string, string> = {
  kingdom: 'K',
  phylum: 'P',
  class: 'C',
  order: 'O',
  family: 'F',
  genus: 'G',
  species: 'S',
};

const CLASS_LABELS: Record<string, string> = {
  Mammalia: 'Mammal',
  Aves: 'Bird',
  Amphibia: 'Amphibian',
  Insecta: 'Insect',
  Arachnida: 'Arachnid',
  Elasmobranchii: 'Shark and ray',
  Cephalopoda: 'Cephalopod',
  Gastropoda: 'Snail and slug',
  Bivalvia: 'Bivalve',
  Malacostraca: 'Crustacean',
  Clitellata: 'Worm',
  Asteroidea: 'Sea star',
  Echinoidea: 'Sea urchin',
  Scyphozoa: 'Jellyfish',
  Anthozoa: 'Coral and anemone',
  Hexactinellida: 'Glass sponge',
  Crocodylia: 'Crocodilian',
  Squamata: 'Lizard and snake',
  Testudines: 'Turtle',
};

export const DEFAULT_PAR = { easy: 6, medium: 9, hard: 12 } as const;
export type KinshipDifficulty = keyof typeof DEFAULT_PAR;

export interface KeyValueStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export interface PracticeClass {
  id: string;
  name: string;
  label: string;
  count: number;
}

export interface RecentGuess {
  id: string;
  name: string;
  scientificName: string;
}

export interface RecentGroup {
  date: string;
  groupId: string;
  groupName: string;
}

export interface LadderRow {
  index: number;
  phrase: string;
  name: string;
  scientificName: string;
}

interface ParEntry {
  par: number;
  stamp: string;
}

type ParFile = Partial<Record<KinshipDifficulty, ParEntry>>;

export function kinshipDifficulty(value: string): KinshipDifficulty {
  return value === 'medium' || value === 'hard' ? value : 'easy';
}

export function utcDay(now: Date): string {
  return now.toISOString().slice(0, 10);
}

export function kinshipPlayContext(
  pathname: string,
  search = '',
): { mode: 'daily' | 'practice' | 'archive'; date: string | null } {
  const path = pathname.toLowerCase();
  if (path.includes('/practice')) return { mode: 'practice', date: null };
  if (path.includes('/archive')) {
    const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
    const fromQuery = params.get('date');
    const last = pathname.split('/').filter(Boolean).at(-1) ?? null;
    const date = fromQuery ?? (last && /^\d{4}-\d{2}-\d{2}$/.test(last) ? last : null);
    return { mode: 'archive', date };
  }
  return { mode: 'daily', date: null };
}

export function classLabel(taxonName: string): string {
  return CLASS_LABELS[taxonName] ?? taxonName;
}

export function animalClass(animalId: string): { id: string; name: string; label: string } | null {
  try {
    const animal = getAnimal(animalId);
    for (const id of animal.lineage) {
      const taxon = getTaxon(id);
      if (taxon.rank === 'class') {
        return { id: taxon.id, name: taxon.name, label: classLabel(taxon.name) };
      }
    }
    return null;
  } catch {
    return null;
  }
}

export function targetGroup(animalId: string): { id: string; name: string; label: string } | null {
  try {
    const animal = getAnimal(animalId);
    for (const rank of ['class', 'phylum', 'kingdom'] as const) {
      for (const id of animal.lineage) {
        const taxon = getTaxon(id);
        if (taxon.rank === rank) {
          return { id: taxon.id, name: taxon.name, label: classLabel(taxon.name) };
        }
      }
    }
    return null;
  } catch {
    return null;
  }
}

export function practiceClasses(): PracticeClass[] {
  const counts = new Map<string, PracticeClass>();
  for (const animal of ANIMALS) {
    const group = animalClass(animal.id);
    if (!group) continue;
    const existing = counts.get(group.id);
    if (existing) existing.count += 1;
    else counts.set(group.id, { ...group, count: 1 });
  }
  return [...counts.values()].sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
}

function commonScore(animal: Animal, text: string): number {
  const common = normalizeAnimalName(animal.name);
  if (common === text) return 0;
  if (common.startsWith(text)) return 1;
  if (common.includes(text)) return 2;
  return 3;
}

/** Typeahead ordered by common name, then scientific name and aliases. */
export function suggestByCommonName(query: string, limit = 8): readonly Animal[] {
  const text = normalizeAnimalName(query);
  if (!text || !Number.isInteger(limit) || limit < 1) return [];
  return [...searchAnimals(query, Math.max(limit, 24))]
    .sort((a, b) => commonScore(a, text) - commonScore(b, text) || a.name.localeCompare(b.name))
    .slice(0, limit);
}

export function sameRankCopy(rank: string, correct: boolean): string {
  if (correct) return 'same species';
  return `same ${rank}`;
}

export function shortestMissedBranch(
  state: KinshipPlayState,
): { id: string; name: string; rank: string } | null {
  const target = getAnimal(state.puzzle.targetId);
  const depths = [0];
  for (const hint of state.hints) {
    const index = target.lineage.indexOf(hint);
    if (index >= 0) depths.push(index);
  }
  for (const guess of state.guesses) {
    const index = target.lineage.indexOf(guess.sharedTaxonId);
    if (index >= 0) depths.push(index);
  }
  const nextId = target.lineage[Math.max(...depths) + 1];
  if (!nextId || nextId === target.id) return null;
  const taxon = getTaxon(nextId);
  return { id: taxon.id, name: taxon.name, rank: taxon.rank };
}

export function shareLadder(state: KinshipPlayState): LadderRow[] {
  return state.guesses.map((guess, index) => {
    const taxon = getTaxon(guess.sharedTaxonId);
    const animal = getGuessedAnimal(state, guess.animalId);
    return {
      index: index + 1,
      phrase: sameRankCopy(taxon.rank, guess.correct),
      name: animal.name,
      scientificName: animal.scientificName,
    };
  });
}

export function ladderLine(
  row: LadderRow,
  spoil: boolean,
  style: KinshipNameStyle = 'common',
): string {
  if (!spoil) return `${row.index}. ${row.phrase}`;
  const primary = style === 'scientific' ? row.scientificName : row.name;
  return `${row.index}. ${primary} - ${row.phrase}`;
}

export function coachMessage(rank: string, groupName: string): string {
  return `Same ${rank} means your guess and the mystery animal both sit in ${groupName}. A closer rank is a nearer branch.`;
}

export function wrongBranchId(
  guesses: readonly { animalId: string; correct: boolean }[],
): string | null {
  const latest = guesses.at(-1);
  if (!latest || latest.correct) return null;
  return latest.animalId;
}

function browserStore(kind: 'local' | 'session'): KeyValueStore | null {
  try {
    if (typeof window === 'undefined') return null;
    return kind === 'local' ? window.localStorage : window.sessionStorage;
  } catch {
    return null;
  }
}

export function readRecentGuesses(store?: KeyValueStore | null): RecentGuess[] {
  try {
    const raw = (store ?? browserStore('session'))?.getItem(RECENT_GUESSES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as RecentGuess[];
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item) =>
          item &&
          typeof item.id === 'string' &&
          typeof item.name === 'string' &&
          typeof item.scientificName === 'string',
      )
      .slice(0, 8);
  } catch {
    return [];
  }
}

export function rememberGuess(entry: RecentGuess, store?: KeyValueStore | null): RecentGuess[] {
  const next = [entry, ...readRecentGuesses(store).filter((item) => item.id !== entry.id)].slice(
    0,
    8,
  );
  try {
    (store ?? browserStore('session'))?.setItem(RECENT_GUESSES_KEY, JSON.stringify(next));
  } catch {
    /* ignore quota */
  }
  return next;
}

export function readRecentGroups(store?: KeyValueStore | null): RecentGroup[] {
  try {
    const raw = (store ?? browserStore('local'))?.getItem(RECENT_GROUPS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as RecentGroup[];
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item) =>
          item &&
          typeof item.date === 'string' &&
          typeof item.groupId === 'string' &&
          typeof item.groupName === 'string',
      )
      .slice(0, 30);
  } catch {
    return [];
  }
}

export function recordRecentGroup(entry: RecentGroup, store?: KeyValueStore | null): RecentGroup[] {
  const next = [entry, ...readRecentGroups(store).filter((item) => item.date !== entry.date)].slice(
    0,
    30,
  );
  try {
    (store ?? browserStore('local'))?.setItem(RECENT_GROUPS_KEY, JSON.stringify(next));
  } catch {
    /* ignore quota */
  }
  return next;
}

export function recentGroupNote(
  groupId: string,
  today: string,
  entries: readonly RecentGroup[],
  windowDays = 14,
): string | null {
  const todayMs = Date.parse(`${today}T00:00:00Z`);
  if (!Number.isFinite(todayMs)) return null;
  const hit = entries.some((entry) => {
    if (entry.groupId !== groupId || entry.date === today) return false;
    const then = Date.parse(`${entry.date}T00:00:00Z`);
    if (!Number.isFinite(then)) return false;
    const days = Math.abs(todayMs - then) / 86_400_000;
    return days > 0 && days <= windowDays;
  });
  return hit ? 'You played this group recently.' : null;
}

export function readCoachSeen(store?: KeyValueStore | null): boolean {
  try {
    return (store ?? browserStore('local'))?.getItem(COACH_KEY) === '1';
  } catch {
    return false;
  }
}

export function markCoachSeen(store?: KeyValueStore | null): void {
  try {
    (store ?? browserStore('local'))?.setItem(COACH_KEY, '1');
  } catch {
    /* ignore quota */
  }
}

function readParFile(store?: KeyValueStore | null): ParFile {
  try {
    const raw = (store ?? browserStore('local'))?.getItem(PAR_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as ParFile;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function readLocalPar(difficulty: string, store?: KeyValueStore | null): number {
  const key = kinshipDifficulty(difficulty);
  const saved = readParFile(store)[key]?.par;
  return typeof saved === 'number' && saved >= 1 ? saved : DEFAULT_PAR[key];
}

export function blendPar(current: number, used: number): number {
  if (!Number.isFinite(used) || used < 1) return current;
  return Math.max(1, Math.round((current + used) / 2));
}

export function displayedPar(
  difficulty: string,
  used: number,
  status: string,
  stamp: string,
  store?: KeyValueStore | null,
): number {
  const key = kinshipDifficulty(difficulty);
  const saved = readParFile(store)[key];
  if (status === 'won' && saved?.stamp === stamp && typeof saved.par === 'number') return saved.par;
  const base = typeof saved?.par === 'number' && saved.par >= 1 ? saved.par : DEFAULT_PAR[key];
  return status === 'won' ? blendPar(base, used) : base;
}

export function commitLocalPar(
  difficulty: string,
  used: number,
  stamp: string,
  store?: KeyValueStore | null,
): number {
  const key = kinshipDifficulty(difficulty);
  const file = readParFile(store);
  if (file[key]?.stamp === stamp && typeof file[key]?.par === 'number') return file[key]!.par;
  const base =
    typeof file[key]?.par === 'number' && file[key]!.par >= 1 ? file[key]!.par : DEFAULT_PAR[key];
  const par = blendPar(base, used);
  file[key] = { par, stamp };
  try {
    (store ?? browserStore('local'))?.setItem(PAR_KEY, JSON.stringify(file));
  } catch {
    /* ignore quota */
  }
  return par;
}

export function formatParLine(used: number, par: number, difficulty: string): string {
  const noun = used === 1 ? 'guess' : 'guesses';
  return `${used} ${noun}. Par for ${difficulty}: ${par}.`;
}
