#!/usr/bin/env node
/**
 * Bring every branch up to date with master (local + origin).
 *
 * Flow:
 *   1. Require a clean working tree
 *   2. fetch --prune origin
 *   3. Fast-forward local master → origin/master, push if needed
 *   4. For each other branch (local + remote-tracking): merge master, push
 *   5. Restore the originally checked-out branch
 *
 * Usage:
 *   npm run git:up-to-master
 *   npm run git:up-to-master -- --dry-run
 *   npm run git:up-to-master -- --no-push
 *   npm run git:up-to-master -- --rebase
 */
import { spawnSync } from 'node:child_process';
import { root } from './lib/paths.mjs';

const BASE = 'master';
const REMOTE = 'origin';

const args = new Set(process.argv.slice(2));
const dryRun = args.has('--dry-run');
const noPush = args.has('--no-push');
const useRebase = args.has('--rebase');
const help = args.has('--help') || args.has('-h');

if (help) {
  console.log(`git:up-to-master — merge ${BASE} into all branches (local + ${REMOTE})

Usage:
  npm run git:up-to-master [-- --dry-run] [-- --no-push] [-- --rebase]

Options:
  --dry-run   Print actions only
  --no-push   Update local branches only (skip push)
  --rebase    Rebase onto ${BASE} instead of merge (still no force-push)
`);
  process.exit(0);
}

function git(argv, { allowFail = false, inherit = false } = {}) {
  if (dryRun && shouldMutate(argv)) {
    console.log(`  [dry-run] git ${argv.join(' ')}`);
    return { status: 0, stdout: '', stderr: '' };
  }
  const res = spawnSync('git', argv, {
    cwd: root,
    encoding: 'utf8',
    stdio: inherit ? 'inherit' : ['ignore', 'pipe', 'pipe'],
  });
  if (!allowFail && res.status !== 0) {
    const err = (res.stderr || res.stdout || '').trim();
    throw new Error(`git ${argv.join(' ')} failed${err ? `\n${err}` : ''}`);
  }
  return {
    status: res.status ?? 1,
    stdout: (res.stdout ?? '').trim(),
    stderr: (res.stderr ?? '').trim(),
  };
}

function shouldMutate(argv) {
  const cmd = argv[0];
  // Read-only / inspection commands still run in --dry-run so planning is accurate.
  const readonly = new Set([
    'rev-parse',
    'status',
    'branch',
    'for-each-ref',
    'log',
    'diff',
    'show-ref',
    'merge-base',
    'symbolic-ref',
  ]);
  return !readonly.has(cmd);
}

function listLocalBranches() {
  const out = git(['for-each-ref', '--format=%(refname:short)', 'refs/heads/']).stdout;
  return out ? out.split(/\r?\n/).filter(Boolean) : [];
}

function listRemoteBranches() {
  // Use full refnames so a stale `refs/remotes/origin` file is not mistaken for a branch.
  const out = git([
    'for-each-ref',
    '--format=%(refname)',
    `refs/remotes/${REMOTE}/`,
  ]).stdout;
  const prefix = `refs/remotes/${REMOTE}/`;
  return out
    ? out
        .split(/\r?\n/)
        .filter((r) => r.startsWith(prefix))
        .map((r) => r.slice(prefix.length))
        .filter((b) => b && b !== 'HEAD' && b !== BASE && !b.includes('/'))
    : [];
}

function isAncestor(ancestor, tip) {
  const res = git(['merge-base', '--is-ancestor', ancestor, tip], { allowFail: true });
  return res.status === 0;
}

function ensureCleanTree() {
  if (dryRun) return;
  const dirty = git(['status', '--porcelain']).stdout;
  if (dirty) {
    throw new Error(
      'Working tree is dirty. Commit or stash changes before running git:up-to-master.',
    );
  }
}

function ensureBaseExists() {
  const local = git(['show-ref', '--verify', '--quiet', `refs/heads/${BASE}`], {
    allowFail: true,
  });
  const remote = git(['show-ref', '--verify', '--quiet', `refs/remotes/${REMOTE}/${BASE}`], {
    allowFail: true,
  });
  if (local.status !== 0 && remote.status !== 0) {
    throw new Error(`Neither ${BASE} nor ${REMOTE}/${BASE} exists.`);
  }
}

function syncBase() {
  console.log(`\n→ Updating ${BASE}`);
  git(['checkout', BASE], { inherit: true });
  const pull = git(['pull', '--ff-only', REMOTE, BASE], { allowFail: true, inherit: true });
  if (pull.status !== 0) {
    throw new Error(
      `Could not fast-forward ${BASE} from ${REMOTE}/${BASE}. Resolve manually, then retry.`,
    );
  }
  if (!noPush) {
    git(['push', REMOTE, BASE], { inherit: true });
  }
  console.log(`✓ ${BASE} is current with ${REMOTE}/${BASE}`);
}

function ensureLocalBranch(branch) {
  const local = git(['show-ref', '--verify', '--quiet', `refs/heads/${branch}`], {
    allowFail: true,
  });
  if (local.status === 0) return;
  const remote = git(['show-ref', '--verify', '--quiet', `refs/remotes/${REMOTE}/${branch}`], {
    allowFail: true,
  });
  if (remote.status !== 0) {
    throw new Error(`No local or remote branch named ${branch}`);
  }
  console.log(`  creating local ${branch} from ${REMOTE}/${branch}`);
  git(['branch', '--track', branch, `${REMOTE}/${branch}`]);
}

function bringUp(branch) {
  console.log(`\n→ ${branch}`);
  ensureLocalBranch(branch);
  git(['checkout', branch], { inherit: true });

  if (isAncestor(BASE, branch)) {
    console.log(`  already contains ${BASE}`);
  } else if (useRebase) {
    const res = git(['rebase', BASE], { allowFail: true, inherit: true });
    if (res.status !== 0) {
      git(['rebase', '--abort'], { allowFail: true });
      throw new Error(`Rebase of ${branch} onto ${BASE} failed (aborted). Fix conflicts manually.`);
    }
    console.log(`  rebased onto ${BASE}`);
  } else {
    const res = git(['merge', '--no-edit', BASE], { allowFail: true, inherit: true });
    if (res.status !== 0) {
      git(['merge', '--abort'], { allowFail: true });
      throw new Error(`Merge of ${BASE} into ${branch} failed (aborted). Fix conflicts manually.`);
    }
    console.log(`  merged ${BASE}`);
  }

  if (!noPush) {
    const push = git(['push', REMOTE, branch], { allowFail: true, inherit: true });
    if (push.status !== 0) {
      throw new Error(
        `Push of ${branch} failed (non-fast-forward?). Resolve/pull on that branch, then retry. No force-push.`,
      );
    }
    console.log(`  pushed ${REMOTE}/${branch}`);
  } else {
    console.log(`  skipped push (--no-push)`);
  }
}

function main() {
  console.log(
    `git:up-to-master${dryRun ? ' (dry-run)' : ''}${noPush ? ' (no-push)' : ''}${useRebase ? ' (rebase)' : ''}`,
  );

  ensureCleanTree();
  ensureBaseExists();

  const startBranch = git(['rev-parse', '--abbrev-ref', 'HEAD']).stdout || BASE;

  console.log('\n→ Fetching');
  git(['fetch', '--prune', REMOTE], { inherit: true });

  syncBase();

  const locals = listLocalBranches().filter((b) => b !== BASE);
  const remotes = listRemoteBranches();
  const branches = [...new Set([...locals, ...remotes])].sort();

  if (branches.length === 0) {
    console.log('\nNo other branches to update.');
  } else {
    console.log(`\nBranches to update: ${branches.join(', ')}`);
  }

  const failed = [];
  for (const branch of branches) {
    try {
      bringUp(branch);
    } catch (err) {
      console.error(`✗ ${branch}: ${err instanceof Error ? err.message : err}`);
      failed.push(branch);
      // Leave a clean state for the next branch
      git(['merge', '--abort'], { allowFail: true });
      git(['rebase', '--abort'], { allowFail: true });
      git(['checkout', BASE], { allowFail: true });
    }
  }

  console.log(`\n→ Restoring ${startBranch}`);
  git(['checkout', startBranch], { allowFail: true, inherit: true });

  if (failed.length) {
    console.error(`\n⚠️  Failed: ${failed.join(', ')}`);
    process.exit(1);
  }
  console.log('\n✅ All branches are up to date with master (local + origin).\n');
}

try {
  main();
} catch (err) {
  console.error(`\n✗ ${err instanceof Error ? err.message : err}`);
  process.exit(1);
}
