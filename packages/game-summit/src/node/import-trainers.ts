/**
 * Node-only: `npm run summit:import`. Converts the trainer simulator's
 * GymLeaderTeams.json + GymLeaderPokemon.txt into DRAFT trainer files with
 * every illegal-for-ruleset item, move, ability and species flagged. Drafts
 * live in content/trainers/_drafts/ and are never compiled or published.
 */
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { basename, join } from 'node:path';
import { z } from 'zod';
import type { ContentDex } from '../compiler/compile.js';
import { exportSet, parseShowdownText, type ParsedSet } from '../compiler/showdown-text.js';
import { toSlug } from '../ids.js';
import { getRuleset, type Ruleset } from '../registry/ruleset.js';
import { createSimContentDex } from './sim-dex.js';

/** `{ "Brock": [["Onix", 1], ...] }`; the number is a 0-based line index into the .txt. */
const teamsSchema = z.record(z.string(), z.array(z.tuple([z.string(), z.number().int().min(0)])));

export interface TrainerDraft {
  trainer: string;
  id: string;
  file: string;
  body: string;
  issues: string[];
}

/**
 * Same lookup as the simulator's runSimulations.py: walk back from the line
 * index to the line that starts with "|" (or the top), then read until the
 * next "|".
 */
export function extractSetText(lines: readonly string[], index: number): string | null {
  if (index >= lines.length) return null;
  let start = index;
  while (start > 0 && !lines[start]!.startsWith('|')) start--;
  const out = [lines[start]!.replace(/^\|/, '')];
  for (const line of lines.slice(start + 1)) {
    if (line.startsWith('|')) break;
    out.push(line);
  }
  return out.join('\n').trim();
}

function classify(set: ParsedSet, dex: ContentDex, ruleset: Ruleset): string[] {
  const issues: string[] = [];
  const who = set.species;
  if (!dex.species(set.species)) issues.push(`species: ${set.species} (not in ${ruleset.id})`);
  if (set.item !== undefined && !dex.item(set.item)) issues.push(`item: ${set.item} (${who})`);
  if (set.ability !== undefined && !dex.ability(set.ability)) {
    issues.push(`ability: ${set.ability} (${who})`);
  }
  for (const move of set.moves) if (!dex.move(move)) issues.push(`move: ${move} (${who})`);
  if (set.teraType !== undefined && ruleset.generation < 9)
    issues.push(`tera type: ${set.teraType} (${who})`);
  return issues;
}

export function buildTrainerDrafts(options: {
  teamsJson: string;
  pokemonText: string;
  ruleset: string;
  dex?: ContentDex;
  sourceName?: string;
}): TrainerDraft[] {
  const ruleset = getRuleset(options.ruleset);
  const dex = options.dex ?? createSimContentDex(ruleset);
  const teams = teamsSchema.parse(JSON.parse(options.teamsJson));
  const lines = options.pokemonText.split(/\r?\n/);
  const used = new Set<string>();
  const drafts: TrainerDraft[] = [];

  for (const [trainer, entries] of Object.entries(teams)) {
    let id = toSlug(trainer) || 'trainer';
    for (let n = 2; used.has(id); n++) id = `${toSlug(trainer)}-${n}`;
    used.add(id);
    const issues: string[] = [];
    const sets: string[] = [];
    for (const [declared, index] of entries) {
      const text = extractSetText(lines, index);
      if (!text) {
        issues.push(`missing: ${declared} (line index ${index} is past the end of the file)`);
        continue;
      }
      let parsed: ParsedSet | undefined;
      try {
        parsed = parseShowdownText(text, `${options.sourceName ?? 'pokemon'}@${index}`).sets[0];
      } catch (error) {
        issues.push(`unparsed: ${declared} (${(error as Error).message})`);
        sets.push(
          text
            .split('\n')
            .map((l) => `## ${l}`)
            .join('\n'),
        );
        continue;
      }
      if (!parsed) continue;
      if (parsed.species.toLowerCase() !== declared.toLowerCase()) {
        issues.push(`note: team lists "${declared}" but the set is ${parsed.species}`);
      }
      const flagged = classify(parsed, dex, ruleset);
      issues.push(...flagged);
      if (!flagged.some((f) => f.startsWith('species:'))) {
        for (const problem of dex.validateTeam([parsed])) {
          if (flagged.some((f) => problem.includes(f.split(': ')[1]!.replace(/ \(.*$/, ''))))
            continue;
          const kind = /can't learn|learned|move/i.test(problem)
            ? 'move'
            : /abilit/i.test(problem)
              ? 'ability'
              : /item/i.test(problem)
                ? 'item'
                : 'other';
          issues.push(`${kind}: ${problem}`);
        }
      }
      sets.push(exportSet(parsed));
    }
    const header = [
      '## DRAFT trainer from summit:import. Never published automatically.',
      `## Curate it, then move it to content/trainers/${id}.txt and add content/trainers/${id}.ts.`,
      `## Source: ${options.sourceName ?? 'GymLeaderTeams.json'} "${trainer}"`,
      issues.length
        ? `## Illegal or suspicious for ${ruleset.id} (${issues.length}):`
        : `## No ${ruleset.id} legality problems found.`,
      ...issues.map((issue) => `##   ${issue}`),
      `# draft: true | trainer: ${trainer} | ruleset: ${ruleset.id}`,
    ].join('\n');
    drafts.push({
      trainer,
      id,
      file: `${id}.txt`,
      body: `${[header, ...sets].join('\n\n')}\n`,
      issues,
    });
  }
  return drafts;
}

export async function runTrainerImport(options: {
  teamsFile: string;
  pokemonFile: string;
  ruleset: string;
  outDir: string;
  force?: boolean;
}): Promise<{ written: string[]; skipped: string[]; drafts: TrainerDraft[] }> {
  const drafts = buildTrainerDrafts({
    teamsJson: await readFile(options.teamsFile, 'utf8'),
    pokemonText: await readFile(options.pokemonFile, 'utf8'),
    ruleset: options.ruleset,
    sourceName: `${basename(options.teamsFile)} + ${basename(options.pokemonFile)}`,
  });
  await mkdir(options.outDir, { recursive: true });
  const written: string[] = [];
  const skipped: string[] = [];
  for (const draft of drafts) {
    const path = join(options.outDir, draft.file);
    if (existsSync(path) && !options.force) {
      skipped.push(path);
      continue;
    }
    await writeFile(path, draft.body);
    written.push(path);
  }
  return { written, skipped, drafts };
}
