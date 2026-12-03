import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import {
  existsSync, linkSync as linkLock, lstatSync, mkdirSync, readFileSync, readdirSync, realpathSync, renameSync,
  rmdirSync, unlinkSync, writeFileSync,
} from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  baselinePolicyText, createPolicyPatch, fixturePolicyPath, patchedPolicyText, testExport,
} from '../src/demo/export.ts';

const jobId = 'confirmed-attendees';
const branch = 'vayualert/confirmed-attendees';
const marker = 'VayuAlert disposable sample repository v1\n';
const script = fileURLToPath(import.meta.url);
const defaultDir = join(dirname(dirname(script)), '.vayualert-demo');
const acceptanceFile = 'acceptance.test.mjs';
const acceptanceSource = `import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { fixturePolicyPath, testExport } from './export.ts';

const source = readFileSync(new URL(fixturePolicyPath, import.meta.url), 'utf8');
for (const check of testExport(source).checks) {
  test(check.name, () => assert(check.passed, check.detail));
}
`;

function sampleFiles() {
  return new Map([
    [acceptanceFile, acceptanceSource],
    [fixturePolicyPath, baselinePolicyText],
    ['export.ts', readFileSync(new URL('../src/demo/export.ts', import.meta.url), 'utf8')],
    ['fixture/export-policy.json', baselinePolicyText],
  ]);
}

function regularFile(path) {
  try {
    if (!lstatSync(path).isFile()) throw new Error('Expected a regular file: ' + path);
    return true;
  } catch (error) {
    if (error.code === 'ENOENT') return false;
    throw error;
  }
}

function folder(path) {
  try {
    if (!lstatSync(path).isDirectory()) throw new Error('Expected a real directory: ' + path);
    return true;
  } catch (error) {
    if (error.code === 'ENOENT') return false;
    throw error;
  }
}

function openSample(path) {
  const state = resolve(path);
  if (!folder(state)) mkdirSync(state, { mode: 0o700 });
  const manifest = join(state, '.vayualert-fixture');
  if (!regularFile(manifest)) {
    if (readdirSync(state).length !== 0) throw new Error('Use a new or empty VayuAlert state directory.');
    try {
      writeFileSync(manifest, marker, { flag: 'wx', mode: 0o600 });
    } catch (error) {
      if (error.code !== 'EEXIST') throw error;
    }
  }
  if (!regularFile(manifest) || readFileSync(manifest, 'utf8') !== marker) {
    throw new Error('Not a VayuAlert state directory.');
  }
  return realpathSync(state);
}

function claim(state) {
  const lock = join(state, '.run.lock');
  const mine = String(process.pid) + '\n';
  // Hard-linking a fully written record makes acquisition atomic, including its
  // owner metadata. A stopped process can be reclaimed on the next invocation.
  const lockCandidate = join(state, '.lock-' + mine.trim() + '-' + Date.now());
  writeFileSync(lockCandidate, mine, { flag: 'wx', mode: 0o600 });
  try {
    try {
      linkLock(lockCandidate, lock);
    } catch (error) {
      if (error.code !== 'EEXIST') throw error;
      if (!regularFile(lock)) throw new Error('The demo lock changed. Start the same command again.');
      const owner = Number(readFileSync(lock, 'utf8'));
      if (!Number.isSafeInteger(owner) || owner < 1) throw new Error('Invalid demo lock owner.');
      try {
        process.kill(owner, 0); // Check liveness. No signal is sent.
        throw new Error('Another VayuAlert run is active. Try again when it stops.');
      } catch (cause) {
        if (cause.code !== 'ESRCH') throw cause;
      }
      // One possible reclaimer at a time; the actual job still needs the lock.
      const stale = join(state, '.stale-lock-' + owner);
      try {
        linkLock(lock, stale);
      } catch (cause) {
        if (cause.code === 'EEXIST') throw new Error('The previous run is being recovered. Try the same command again.');
        throw cause;
      }
      try {
        if (readFileSync(lock, 'utf8') !== String(owner) + '\n') throw new Error('The demo lock changed. Try again.');
        unlinkSync(lock);
        linkLock(lockCandidate, lock);
      } finally {
        unlinkSync(stale);
      }
    }
  } finally {
    unlinkSync(lockCandidate);
  }
  return () => {
    if (regularFile(lock) && readFileSync(lock, 'utf8') === mine) unlinkSync(lock);
  };
}

function commands(state) {
  const hooks = join(state, 'no-hooks');
  if (!folder(hooks)) mkdirSync(hooks, { mode: 0o700 });
  if (readdirSync(hooks).length !== 0) throw new Error('The demo hooks directory must be empty.');
  const global = join(state, 'no-global-git-config');
  if (existsSync(global)) throw new Error('The demo does not support external Git configuration.');
  const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !/^GIT_/i.test(key)));
  Object.assign(env, {
    GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: global, GIT_TERMINAL_PROMPT: '0',
    GIT_AUTHOR_NAME: 'VayuAlert Demo', GIT_AUTHOR_EMAIL: 'demo@example.invalid',
    GIT_COMMITTER_NAME: 'VayuAlert Demo', GIT_COMMITTER_EMAIL: 'demo@example.invalid',
  });
  function raw(cwd, args, input) {
    const result = spawnSync('git', [
      '--no-pager', '-c', 'core.hooksPath=' + hooks, '-c', 'core.fsmonitor=false',
      '-c', 'commit.gpgsign=false', '-c', 'core.autocrlf=false', ...args,
    ], { cwd, input, env, encoding: 'utf8', maxBuffer: 128 * 1024, windowsHide: true });
    if (result.error) throw new Error('Could not run Git: ' + result.error.message, { cause: result.error });
    return result;
  }
  function git(cwd, args, input) {
    const result = raw(cwd, args, input);
    if (result.status !== 0) throw new Error('Git ' + args[0] + ' failed: ' + result.stderr.trim());
    return result.stdout;
  }
  function ref(cwd, name) {
    const result = raw(cwd, ['rev-parse', '--verify', '--quiet', name + '^{commit}']);
    if (result.status === 1) return null;
    if (result.status !== 0 || !/^[a-f0-9]{40,64}$/.test(result.stdout.trim())) {
      throw new Error('Could not verify the demo Git reference.');
    }
    return result.stdout.trim();
  }
  return { git, ref };
}

function assertDirectoryIsRoot(git, directory) {
  assert.equal(realpathSync(git(directory, ['rev-parse', '--show-toplevel']).trim()), realpathSync(directory),
    'Not the VayuAlert sample checkout');
}

function verifyWorkingTree(git, cwd, allowPolicy) {
  const status = git(cwd, ['status', '--porcelain=1', '--untracked-files=all']).trimEnd();
  const allowed = [' M ', 'M  ', 'MM '].map(item => item + fixturePolicyPath);
  if (status && (!allowPolicy || !allowed.includes(status))) {
    throw new Error('The disposable sample has unrelated changes. Use a new demo state directory.');
  }
}

function seed({ git, ref }, state, files) {
  const source = join(state, 'sample');
  if (!folder(source)) mkdirSync(source, { mode: 0o700 });
  const metadata = join(source, '.git');
  if (!folder(metadata)) {
    if (readdirSync(source).length !== 0) throw new Error('The sample directory is not empty.');
    git(source, ['init', '--initial-branch=main', '--template=']);
  }
  assertDirectoryIsRoot(git, source);
  assert.equal(realpathSync(git(source, ['rev-parse', '--path-format=absolute', '--git-common-dir']).trim()),
    realpathSync(metadata), 'The sample must own its Git metadata');
  assert.equal(git(source, ['symbolic-ref', '--short', 'HEAD']).trim(), 'main', 'The sample must stay on main');
  if (!ref(source, 'refs/heads/main')) {
    for (const [name, contents] of files) {
      const file = join(source, name);
      if (!folder(dirname(file))) mkdirSync(dirname(file), { mode: 0o700 });
      if (!regularFile(file)) writeFileSync(file, contents, { flag: 'wx' });
      assert.equal(readFileSync(file, 'utf8'), contents);
    }
    git(source, ['add', '--', ...files.keys()]);
    git(source, ['commit', '--no-verify', '-m', 'Create the attendee export sample']);
  }
  const main = ref(source, 'refs/heads/main');
  verifyWorkingTree(git, source, false);
  assert.equal(git(source, ['rev-list', '--count', main]).trim(), '1', 'Unexpected sample ancestry');
  assert.deepEqual(git(source, ['ls-tree', '-r', '--name-only', main]).trim().split('\n').sort(), [...files.keys()].sort(),
    'Unexpected sample files');
  for (const [name, contents] of files) {
    assert.equal(git(source, ['show', main + ':' + name]), contents);
  }
  return { source, main };
}

function openWorktree({ git, ref }, state, source) {
  const worktree = join(state, 'worktree');
  if (folder(worktree) && !regularFile(join(worktree, '.git'))) {
    if (readdirSync(worktree).length !== 0) throw new Error('The sample worktree is not empty.');
    rmdirSync(worktree);
  }
  if (!folder(worktree)) {
    git(source, ['worktree', 'prune', '--expire', 'now']);
    if (ref(source, 'refs/heads/' + branch)) git(source, ['worktree', 'add', worktree, branch]);
    else git(source, ['worktree', 'add', '-b', branch, worktree, 'main']);
  }
  assertDirectoryIsRoot(git, worktree);
  assert.equal(realpathSync(git(worktree, ['rev-parse', '--path-format=absolute', '--git-common-dir']).trim()),
    realpathSync(join(source, '.git')), 'The worktree must belong to this sample only');
  assert.equal(git(worktree, ['symbolic-ref', '--short', 'HEAD']).trim(), branch, 'Unexpected demo branch');
  return worktree;
}

function savePatch(destination, patch) {
  if (regularFile(destination)) {
    assert.equal(readFileSync(destination, 'utf8'), patch, 'Existing patch does not match the demo commit');
    return;
  }
  const temporary = join(dirname(destination), '.' + basename(destination) + '-' + process.pid);
  writeFileSync(temporary, patch, { flag: 'wx', mode: 0o600 });
  renameSync(temporary, destination);
}

function runNodeChecks(directory, files, policyContent, expectedExit) {
  for (const [name, contents] of files) {
    const file = join(directory, name);
    assert(folder(dirname(file)) && regularFile(file), 'Missing expected sample file: ' + name);
    assert.equal(readFileSync(file, 'utf8'), name === fixturePolicyPath ? policyContent : contents);
  }
  const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !/^NODE_(OPTIONS|TEST_CONTEXT)$/i.test(key)));
  const result = spawnSync(process.execPath, ['--test', '--test-reporter=tap', acceptanceFile], {
    cwd: directory, env, encoding: 'utf8', maxBuffer: 128 * 1024, windowsHide: true,
  });
  if (result.error) throw result.error;
  const report = testExport(policyContent);
  assert.equal(result.status, expectedExit, 'Unexpected sample test result:\n' + result.stdout + result.stderr);
  assert.match(result.stdout, new RegExp('^# pass ' + report.passed + '$', 'm'));
  assert.match(result.stdout, new RegExp('^# fail ' + (report.total - report.passed) + '$', 'm'));
  return report;
}

function run({ stateDir = defaultDir, pauseAfterApply = false }) {
  const state = openSample(stateDir);
  const release = claim(state);
  try {
    const tools = commands(state);
    const { git, ref } = tools;
    const files = sampleFiles();
    const { source, main } = seed(tools, state, files);
    const worktree = openWorktree(tools, state, source);
    const file = join(worktree, fixturePolicyPath);
    if (!regularFile(file)) throw new Error('The demo policy is missing.');
    verifyWorkingTree(git, worktree, true);
    const baseline = runNodeChecks(source, files, baselinePolicyText, 1);
    assert(baseline.passed < baseline.total, 'The baseline must fail at least one acceptance check.');
    const prior = ref(worktree, 'HEAD');
    const current = readFileSync(file, 'utf8');
    if (prior === main) {
      if (current === baselinePolicyText) {
        const patch = createPolicyPatch();
        git(worktree, ['apply', '--check', '-'], patch);
        git(worktree, ['apply', '-'], patch);
      } else {
        assert.equal(current, patchedPolicyText, 'Refusing to replace an unexpected sample policy.');
      }
    } else {
      assert.equal(git(worktree, ['show', '-s', '--format=%P', prior]).trim(), main, 'Unexpected feature ancestry.');
      assert.equal(git(worktree, ['diff-tree', '--no-commit-id', '--name-only', '-r', prior]).trim(), fixturePolicyPath);
      assert.equal(current, patchedPolicyText);
      verifyWorkingTree(git, worktree, false);
    }
    const patched = readFileSync(file, 'utf8');
    assert.equal(patched, patchedPolicyText, 'Patch did not produce the exact reviewed source.');
    const verified = runNodeChecks(worktree, files, patched, 0);
    assert.equal(verified.passed, verified.total, 'The reviewed policy failed a verification check.');
    if (pauseAfterApply && prior === main) {
      return { jobId, state: 'paused', branch, worktree, baseCommit: main, baseline, verified };
    }
    if (prior === main) {
      git(worktree, ['add', '--', fixturePolicyPath]);
      git(worktree, ['commit', '--no-verify', '-m', 'Export confirmed attendees only']);
    }
    const commit = ref(worktree, 'HEAD');
    const patch = git(worktree, ['diff', '--no-color', '--no-ext-diff', '--no-textconv', main, commit, '--', fixturePolicyPath]);
    assert(patch.includes('diff --git '), 'No real source diff was produced.');
    const patchPath = join(state, jobId + '.patch');
    savePatch(patchPath, patch);
    return { jobId, state: 'complete', branch, worktree, baseCommit: main, commit, patchPath, baseline, verified };
  } finally {
    release();
  }
}

function options(args) {
  const out = {};
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === '--json') out.json = true;
    else if (arg === '--pause-after-apply') out.pauseAfterApply = true;
    else if (arg === '--state-dir' && args[i + 1] && !args[i + 1].startsWith('--')) out.stateDir = args[++i];
    else throw new Error('Usage: node scripts/local-run.mjs [--state-dir PATH] [--pause-after-apply] [--json]');
  }
  return out;
}

try {
  const config = options(process.argv.slice(2));
  const result = run(config);
  if (config.json) console.log(JSON.stringify(result));
  else {
    console.log('Baseline: ' + result.baseline.passed + '/' + result.baseline.total + ' checks passed (failure expected).');
    console.log('Verified: ' + result.verified.passed + '/' + result.verified.total + ' checks passed.');
    console.log('Sample branch: ' + result.branch);
    if (result.state === 'paused') console.log('Paused before commit. Rerun without --pause-after-apply to resume.');
    else {
      console.log('Local commit: ' + result.commit);
      console.log('Patch: ' + result.patchPath);
    }
    console.log('This was a local guided sample. Nothing was pushed or published.');
  }
} catch (error) {
  console.error('VayuAlert: ' + error.message);
  process.exitCode = 1;
}
