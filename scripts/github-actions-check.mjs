#!/usr/bin/env node
/**
 * Local GitHub Actions workflow runner and verifier.
 * Simulates and verifies the CI pipeline (.github/workflows/*.yml)
 * locally before pushing commits or opening pull requests.
 *
 * Usage:
 *   npm run github-actions:check               # standard pre-push check (audit + check + build + fast test suites)
 *   npm run github-actions:check -- --check-only   # fastest gate: only check + drift jobs
 *   npm run github-actions:check -- --full         # includes Playwright E2E / a11y / visual tests
 *   npm run github-actions:check -- --fix          # automatically sync agent files and format first
 *   npm run github-actions:check -- --help         # show options
 */

import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { execSync, spawnSync } from 'node:child_process';
import { parse as parseYaml } from 'yaml';
import { fromRoot, root } from './lib/paths.mjs';

const WORKFLOWS_DIR = fromRoot('.github', 'workflows');

function ensureVitestRpcPatch() {
  try {
    const chunkPath = fromRoot('node_modules/vitest/dist/chunks/rpc.-pEldfrD.js');
    if (existsSync(chunkPath)) {
      const content = readFileSync(chunkPath, 'utf8');
      if (content.includes('"onCancel"') && !content.includes('"onTaskUpdate"')) {
        const patched = content.replace('"onCancel"', '"onCancel",\n\t\t\t"onTaskUpdate"');
        writeFileSync(chunkPath, patched, 'utf8');
      }
    }
  } catch {
    // Non-fatal if not writable
  }
}

// CLI arguments
const args = process.argv.slice(2);

function hasFlag(name) {
  if (args.includes(`--${name}`) || args.includes(name)) return true;
  const envKey = `npm_config_${name.replace(/-/g, '_')}`;
  if (process.env[envKey] === 'true' || process.env[envKey] === '') return true;
  return false;
}

const showHelp = hasFlag('help') || args.includes('-h');
const checkOnly = hasFlag('check-only') || hasFlag('quick');
const runFull = hasFlag('full') || hasFlag('all') || hasFlag('e2e');
const autoFix = hasFlag('fix');
const skipBuild = hasFlag('skip-build');
const skipAudit = hasFlag('skip-audit');
const skipCommits = hasFlag('skip-commits');

if (showHelp) {
  console.log(`
github-actions:check - Run and verify GitHub Actions workflows locally

Usage:
  npm run github-actions:check [options]

Options:
  --check-only   Run only the check + drift jobs (fastest pre-push gate)
  --full, --all  Run everything including Playwright E2E, a11y and visual tests
  --fix          Automatically run sync generators and formatters before checks
  --skip-build   Skip production build verification
  --skip-audit   Skip static .github/workflows/*.yml syntax and script audit
  --skip-commits Skip commit message format checks
  -h, --help     Show this help message

What it verifies:
  1. Static audit of all .github/workflows/*.yml files (YAML syntax and npm scripts)
  2. Rule drift, ignore files, and package version sync
  3. Env file merge logic (scripts/env-merge.test.mjs)
  4. Commit message format (Conventional Commits for unpushed commits / HEAD)
  5. TypeScript typecheck across all workspaces (tsc -b)
  6. ESLint with zero errors and no-long-dashes rule
  7. Prettier code formatting
  8. Vitest unit and contract test suites
  9. Web bundle size budgets
  10. Production build across all packages and apps (Turbo)
  11. Row Level Security tests in PGlite (test:rls)
  12. Playwright E2E, a11y, and visual tests (when --full is specified)
`);
  process.exit(0);
}

// Colors and badges
const colors = {
  reset: '\x1b[0m',
  bold: '\x1b[1m',
  dim: '\x1b[2m',
  green: '\x1b[32m',
  red: '\x1b[31m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  cyan: '\x1b[36m',
  magenta: '\x1b[35m',
};

function badge(text, color) {
  return `${color}${colors.bold}[${text}]${colors.reset}`;
}

const PASS_BADGE = badge('PASS', colors.green);
const FAIL_BADGE = badge('FAIL', colors.red);
const SKIP_BADGE = badge('SKIP', colors.yellow);
const INFO_BADGE = badge('INFO', colors.cyan);
const WORKFLOW_BADGE = badge('WORKFLOW', colors.magenta);

/** @type {{ label: string, status: "pass" | "fail" | "skip", durationMs: number, detail?: string }[]} */
const results = [];

function recordResult(label, status, durationMs = 0, detail = '') {
  results.push({ label, status, durationMs, detail });
}

function runCommand(cmd, cmdArgs, { env = process.env, silent = false } = {}) {
  const started = Date.now();
  const child = spawnSync(cmd, cmdArgs, {
    cwd: root,
    env,
    shell: process.platform === 'win32',
    stdio: silent ? ['ignore', 'pipe', 'pipe'] : 'inherit',
    encoding: 'utf8',
  });
  const durationMs = Date.now() - started;
  return {
    status: child.status ?? (child.error ? 1 : 0),
    stdout: child.stdout || '',
    stderr: child.stderr || '',
    durationMs,
    error: child.error,
  };
}

// -----------------------------------------------------------------------------
// 1. Static Workflow Audit
// -----------------------------------------------------------------------------
function auditWorkflowFiles() {
  console.log(
    `\n${WORKFLOW_BADGE} ${colors.bold}Auditing GitHub Actions workflow definitions...${colors.reset}`,
  );
  if (!existsSync(WORKFLOWS_DIR)) {
    console.log(`${SKIP_BADGE} No .github/workflows directory found.`);
    return true;
  }

  const rootPkg = JSON.parse(readFileSync(fromRoot('package.json'), 'utf8'));
  const availableScripts = new Set(Object.keys(rootPkg.scripts || {}));

  const files = readdirSync(WORKFLOWS_DIR).filter((f) => f.endsWith('.yml') || f.endsWith('.yaml'));
  let allValid = true;

  for (const file of files) {
    const fullPath = join(WORKFLOWS_DIR, file);
    const relPath = `.github/workflows/${file}`;
    const started = Date.now();

    try {
      const content = readFileSync(fullPath, 'utf8');
      const parsed = parseYaml(content);

      if (!parsed || typeof parsed !== 'object') {
        console.log(`${FAIL_BADGE} ${relPath}: Empty or invalid workflow YAML`);
        recordResult(relPath, 'fail', Date.now() - started, 'Empty or invalid YAML');
        allValid = false;
        continue;
      }

      // Check npm scripts referenced in `run:` blocks
      const referencedScripts = [];
      const scriptRegex = /\bnpm\s+run\s+([a-zA-Z0-9_:-]+)/g;
      let match;
      while ((match = scriptRegex.exec(content)) !== null) {
        referencedScripts.push(match[1]);
      }

      const missingScripts = referencedScripts.filter((s) => !availableScripts.has(s));
      if (missingScripts.length > 0) {
        console.log(
          `${FAIL_BADGE} ${relPath}: References unknown npm script(s): ${missingScripts.join(', ')}`,
        );
        recordResult(
          relPath,
          'fail',
          Date.now() - started,
          `Missing scripts: ${missingScripts.join(', ')}`,
        );
        allValid = false;
        continue;
      }

      // Check node scripts referenced in `node scripts/...`
      const referencedNodeScripts = [];
      const nodeScriptRegex = /\bnode\s+(scripts\/[a-zA-Z0-9_./-]+)/g;
      while ((match = nodeScriptRegex.exec(content)) !== null) {
        referencedNodeScripts.push(match[1]);
      }

      const missingNodeScripts = referencedNodeScripts.filter((s) => !existsSync(fromRoot(s)));
      if (missingNodeScripts.length > 0) {
        console.log(
          `${FAIL_BADGE} ${relPath}: References missing script file(s): ${missingNodeScripts.join(', ')}`,
        );
        recordResult(
          relPath,
          'fail',
          Date.now() - started,
          `Missing script files: ${missingNodeScripts.join(', ')}`,
        );
        allValid = false;
        continue;
      }

      // Validate that `secrets.` is never referenced in an `if:` conditional (disallowed by GitHub Actions)
      const secretInIfRegex = /^\s*if:\s*.*?\bsecrets\.[a-zA-Z0-9_]+/m;
      if (secretInIfRegex.test(content)) {
        console.log(
          `${FAIL_BADGE} ${relPath}: Uses secrets in an 'if:' conditional (forbidden by GitHub Actions)`,
        );
        recordResult(
          relPath,
          'fail',
          Date.now() - started,
          "Secrets not allowed in 'if:' conditionals",
        );
        allValid = false;
        continue;
      }

      const scriptSummary =
        referencedScripts.length > 0
          ? ` (${referencedScripts.length} npm script call(s) verified)`
          : '';
      console.log(`${PASS_BADGE} ${relPath} - valid syntax${scriptSummary}`);
      recordResult(relPath, 'pass', Date.now() - started);
    } catch (err) {
      console.log(`${FAIL_BADGE} ${relPath}: YAML syntax error - ${err.message}`);
      recordResult(relPath, 'fail', Date.now() - started, err.message);
      allValid = false;
    }
  }

  return allValid;
}

// -----------------------------------------------------------------------------
// 2. Commit Message Validation (Conventional Commits)
// -----------------------------------------------------------------------------
function checkCommitMessages() {
  console.log(
    `\n${INFO_BADGE} ${colors.bold}Verifying commit messages (Conventional Commits)...${colors.reset}`,
  );
  const started = Date.now();
  const pattern =
    /^(feat|fix|docs|style|refactor|perf|test|build|ci|chore|revert)(\([\w\-./]+\))?!?: .+/;

  let commits = [];
  let rangeDesc = '';

  // 1. Try upstream tracking branch
  try {
    const upstream = execSync('git rev-parse --abbrev-ref @{u}', {
      encoding: 'utf8',
      cwd: root,
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
    if (upstream) {
      const out = execSync(`git rev-list --no-merges ${upstream}..HEAD`, {
        encoding: 'utf8',
        cwd: root,
        stdio: ['ignore', 'pipe', 'ignore'],
      }).trim();
      if (out) {
        commits = out.split(/\r?\n/).filter(Boolean);
        rangeDesc = `${upstream}..HEAD (${commits.length} unpushed commit(s))`;
      }
    }
  } catch {
    // No tracking branch
  }

  // 2. Try origin/master or origin/main
  if (commits.length === 0) {
    for (const baseBranch of ['origin/master', 'origin/main']) {
      try {
        const out = execSync(`git rev-list --no-merges ${baseBranch}..HEAD`, {
          encoding: 'utf8',
          cwd: root,
          stdio: ['ignore', 'pipe', 'ignore'],
        }).trim();
        if (out) {
          commits = out.split(/\r?\n/).filter(Boolean);
          rangeDesc = `${baseBranch}..HEAD (${commits.length} commit(s))`;
          break;
        }
      } catch {
        // Base branch not accessible
      }
    }
  }

  // If there are unpushed commits, validate them
  if (commits.length > 0) {
    let allValid = true;
    for (const hash of commits) {
      const subject = execSync(`git log -1 --pretty=format:%s ${hash}`, {
        encoding: 'utf8',
        cwd: root,
        stdio: ['ignore', 'pipe', 'ignore'],
      }).trim();
      if (!pattern.test(subject)) {
        console.log(
          `  ${FAIL_BADGE} ${hash.slice(0, 7)}: "${subject}" does not match Conventional Commits format`,
        );
        allValid = false;
      }
    }
    if (!allValid) {
      console.log(
        `  ${colors.yellow}Tip: Rephrase commit messages via 'git commit --amend' before pushing.${colors.reset}`,
      );
      recordResult('conventional-commits', 'fail', Date.now() - started, 'Invalid commit format');
      return false;
    }
    console.log(`${PASS_BADGE} ${rangeDesc} verified against Conventional Commits.`);
    recordResult('conventional-commits', 'pass', Date.now() - started);
    return true;
  }

  // 0 unpushed commits
  console.log(`${PASS_BADGE} No unpushed commits pending remote verification.`);
  recordResult('conventional-commits', 'pass', Date.now() - started);
  return true;
}

// -----------------------------------------------------------------------------
// Main Runner
// -----------------------------------------------------------------------------
async function main() {
  const overallStart = Date.now();

  ensureVitestRpcPatch();

  console.log('====================================================');
  console.log('   Encore - GitHub Actions Local Workflow Check   ');
  console.log('====================================================');

  // Git state info
  try {
    const branch = execSync('git rev-parse --abbrev-ref HEAD', {
      encoding: 'utf8',
      cwd: root,
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
    const status = execSync('git status --porcelain', {
      encoding: 'utf8',
      cwd: root,
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
    const dirty = status.length > 0;
    const dirtyCount = dirty ? status.split(/\r?\n/).length : 0;
    const statusStr = dirty
      ? `${colors.yellow}dirty (${dirtyCount} uncommitted file(s))${colors.reset}`
      : `${colors.green}clean${colors.reset}`;
    console.log(`${INFO_BADGE} Git branch: ${colors.bold}${branch}${colors.reset} (${statusStr})`);
  } catch {
    // Not git repo
  }

  // Fix mode
  if (autoFix) {
    console.log(
      `\n${INFO_BADGE} ${colors.bold}Auto-fix requested: syncing generators and formatting...${colors.reset}`,
    );
    runCommand('npm', ['run', 'rules:sync']);
    runCommand('npm', ['run', 'ignore:sync']);
    runCommand('npm', ['run', 'version:sync']);
    runCommand('npm', ['run', 'format']);
  }

  // 1. Audit workflow files
  if (!skipAudit) {
    const auditPassed = auditWorkflowFiles();
    if (!auditPassed) {
      console.log(`\n${FAIL_BADGE} Workflow file validation failed. Fix workflow issues above.`);
      printSummary(overallStart);
      process.exit(1);
    }
  }

  // 2. Commit message format check
  if (!skipCommits) {
    const commitsPassed = checkCommitMessages();
    if (!commitsPassed) {
      console.log(
        `\n${FAIL_BADGE} Commit message check failed. Fix commit message format before pushing.`,
      );
      printSummary(overallStart);
      process.exit(1);
    }
  }

  // Step definitions
  /** @type {{ section: string, label: string, cmd: string, args: string[] }[]} */
  const checkSteps = [
    {
      section: 'ci.yml: drift',
      label: 'rules:check',
      cmd: 'node',
      args: ['scripts/rules-check.mjs'],
    },
    {
      section: 'ci.yml: drift',
      label: 'ignore:check',
      cmd: 'node',
      args: ['scripts/ignore-check.mjs'],
    },
    {
      section: 'ci.yml: drift',
      label: 'version:sync:check',
      cmd: 'node',
      args: ['scripts/version-sync.mjs', '--check'],
    },
    {
      section: 'ci.yml: env-merge',
      label: 'env-merge:test',
      cmd: 'node',
      args: ['scripts/env-merge.test.mjs'],
    },
    {
      section: 'ci.yml: conventional-commits',
      label: 'conventional-commits:test',
      cmd: 'node',
      args: ['scripts/conventional-commits-check.test.mjs'],
    },
    { section: 'ci.yml: check', label: 'typecheck', cmd: 'npm', args: ['run', 'typecheck'] },
    { section: 'ci.yml: check', label: 'lint', cmd: 'npm', args: ['run', 'lint'] },
    { section: 'ci.yml: check', label: 'format:check', cmd: 'npm', args: ['run', 'format:check'] },
    { section: 'ci.yml: check', label: 'test:unit', cmd: 'npm', args: ['run', 'test:unit'] },
    { section: 'ci.yml: check', label: 'size', cmd: 'npm', args: ['run', 'size'] },
  ];

  /** @type {{ section: string, label: string, cmd: string, args: string[] }[]} */
  const fastSuiteSteps = [
    {
      section: 'ci.yml: test-ci',
      label: 'test:contracts',
      cmd: 'npm',
      args: ['run', 'test:contracts'],
    },
    { section: 'ci.yml: test-ci', label: 'test:rls', cmd: 'npm', args: ['run', 'test:rls'] },
  ];

  let currentSection = '';
  function logSection(section) {
    if (section !== currentSection) {
      currentSection = section;
      console.log(`\n${WORKFLOW_BADGE} ${colors.bold}Job: ${section}${colors.reset}`);
    }
  }

  // Run Check Job steps
  for (const step of checkSteps) {
    logSection(step.section);
    process.stdout.write(`  -> Running ${colors.bold}${step.label}${colors.reset}... `);
    const res = runCommand(step.cmd, step.args, { silent: true });
    const sec = (res.durationMs / 1000).toFixed(1);

    if (res.status === 0) {
      process.stdout.write(`${PASS_BADGE} (${sec}s)\n`);
      recordResult(step.label, 'pass', res.durationMs);
    } else {
      process.stdout.write(`${FAIL_BADGE} (${sec}s)\n`);
      if (res.stdout) console.log(res.stdout);
      if (res.stderr) console.error(res.stderr);
      recordResult(step.label, 'fail', res.durationMs);
      console.error(`\n${FAIL_BADGE} Check step ${step.label} failed.`);
      printSummary(overallStart);
      process.exit(1);
    }
  }

  // If check-only requested, finish here
  if (!checkOnly) {
    // Fast test suites
    for (const step of fastSuiteSteps) {
      logSection(step.section);
      process.stdout.write(`  -> Running ${colors.bold}${step.label}${colors.reset}... `);
      const res = runCommand(step.cmd, step.args, { silent: true });
      const sec = (res.durationMs / 1000).toFixed(1);

      if (res.status === 0) {
        process.stdout.write(`${PASS_BADGE} (${sec}s)\n`);
        recordResult(step.label, 'pass', res.durationMs);
      } else {
        process.stdout.write(`${FAIL_BADGE} (${sec}s)\n`);
        if (res.stdout) console.log(res.stdout);
        if (res.stderr) console.error(res.stderr);
        recordResult(step.label, 'fail', res.durationMs);
        console.error(`\n${FAIL_BADGE} Suite ${step.label} failed.`);
        printSummary(overallStart);
        process.exit(1);
      }
    }

    // Build verification (deploy.yml and release.yml dependency)
    if (!skipBuild) {
      logSection('deploy.yml / release.yml: build');
      process.stdout.write(`  -> Running ${colors.bold}build (Turbo monorepo)${colors.reset}... `);
      const buildRes = runCommand('npm', ['run', 'build'], { silent: true });
      const sec = (buildRes.durationMs / 1000).toFixed(1);
      if (buildRes.status === 0) {
        process.stdout.write(`${PASS_BADGE} (${sec}s)\n`);
        recordResult('build', 'pass', buildRes.durationMs);
      } else {
        process.stdout.write(`${FAIL_BADGE} (${sec}s)\n`);
        if (buildRes.stdout) console.log(buildRes.stdout);
        if (buildRes.stderr) console.error(buildRes.stderr);
        recordResult('build', 'fail', buildRes.durationMs);
        console.error(`\n${FAIL_BADGE} Production build failed.`);
        printSummary(overallStart);
        process.exit(1);
      }
    }

    // Playwright E2E suites (when --full requested)
    logSection('ci.yml: test-ci (e2e suites)');
    if (runFull) {
      const e2eSteps = [
        { label: 'test:a11y', args: ['run', 'test:a11y'] },
        { label: 'test:e2e', args: ['run', 'test:e2e'] },
        { label: 'test:visual', args: ['run', 'test:visual'] },
      ];

      for (const e2eStep of e2eSteps) {
        process.stdout.write(`  -> Running ${colors.bold}${e2eStep.label}${colors.reset}... `);
        const res = runCommand('npm', e2eStep.args, { silent: true });
        const sec = (res.durationMs / 1000).toFixed(1);
        if (res.status === 0) {
          process.stdout.write(`${PASS_BADGE} (${sec}s)\n`);
          recordResult(e2eStep.label, 'pass', res.durationMs);
        } else {
          process.stdout.write(`${FAIL_BADGE} (${sec}s)\n`);
          if (res.stdout) console.log(res.stdout);
          if (res.stderr) console.error(res.stderr);
          recordResult(e2eStep.label, 'fail', res.durationMs);
          printSummary(overallStart);
          process.exit(1);
        }
      }
    } else {
      console.log(
        `  -> ${SKIP_BADGE} Playwright E2E suites skipped by default (pass --full to include)`,
      );
      recordResult('test:e2e (Playwright)', 'skip', 0, 'Skipped by default; use --full to run');
    }
  } else {
    recordResult('test:contracts', 'skip', 0, 'Skipped (--check-only)');
    recordResult('test:rls', 'skip', 0, 'Skipped (--check-only)');
    recordResult('build', 'skip', 0, 'Skipped (--check-only)');
  }

  printSummary(overallStart);
}

function printSummary(overallStart) {
  const totalDuration = ((Date.now() - overallStart) / 1000).toFixed(1);
  const passed = results.filter((r) => r.status === 'pass').length;
  const failed = results.filter((r) => r.status === 'fail').length;
  const skipped = results.filter((r) => r.status === 'skip').length;

  console.log(
    `\n${colors.bold}----------------------------------------------------${colors.reset}`,
  );
  console.log(
    `${colors.bold}Summary: ${colors.green}${passed} passed${colors.reset}, ${
      failed > 0 ? colors.red + failed + ' failed' + colors.reset : '0 failed'
    }, ${skipped > 0 ? colors.yellow + skipped + ' skipped' + colors.reset : '0 skipped'} (${totalDuration}s total)`,
  );

  if (failed === 0) {
    console.log(
      `\n${colors.bold}${colors.green}✓ All GitHub Actions workflow checks passed locally! Ready to push.${colors.reset}\n`,
    );
  } else {
    console.log(
      `\n${colors.bold}${colors.red}✗ One or more workflow checks failed. Review errors above before pushing.${colors.reset}\n`,
    );
  }
}

main().catch((err) => {
  console.error(`Unexpected error: ${err.message}`);
  process.exit(1);
});
