#!/usr/bin/env node
/**
 * Import trainer simulator teams as DRAFT Summit trainers (never published).
 *
 *   npm run summit:import -- "<path>/GymLeaderTeams.json" "<path>/GymLeaderPokemon.txt" --ruleset gen3
 *   options: --out=<dir> (default packages/game-summit/content/trainers/_drafts), --force
 */
import { runTrainerImport } from '@encore/game-summit/node';
import { fromRoot } from './lib/paths.mjs';

const args = process.argv.slice(2);
const files = [];
let ruleset = 'gen3';
let outDir = fromRoot('packages/game-summit/content/trainers/_drafts');
let force = false;
for (let i = 0; i < args.length; i++) {
  const arg = args[i];
  if (arg === '--ruleset') ruleset = args[++i] ?? '';
  else if (arg.startsWith('--ruleset=')) ruleset = arg.slice('--ruleset='.length);
  else if (arg.startsWith('--out=')) outDir = arg.slice('--out='.length);
  else if (arg === '--force') force = true;
  else if (arg.startsWith('--')) {
    console.error(`Unknown option: ${arg}`);
    process.exit(2);
  } else files.push(arg);
}
if (files.length !== 2 || !ruleset) {
  console.error(
    'Usage: npm run summit:import -- <GymLeaderTeams.json> <GymLeaderPokemon.txt> [--ruleset gen3] [--out=<dir>] [--force]',
  );
  process.exit(2);
}

const { written, skipped, drafts } = await runTrainerImport({
  teamsFile: files[0],
  pokemonFile: files[1],
  ruleset,
  outDir,
  force,
});
const flagged = drafts.filter((d) => d.issues.length).length;
console.log(
  `summit:import - ${drafts.length} trainer draft(s), ${flagged} with ${ruleset} issues flagged; ` +
    `${written.length} written, ${skipped.length} skipped (exists; --force to overwrite).`,
);
console.log(`Drafts are in ${outDir}. Curate them by hand; summit:content never reads _drafts/.`);
