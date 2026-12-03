import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const script = fileURLToPath(new URL('../scripts/local-run.mjs', import.meta.url));
const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !/^(GIT_|NODE_OPTIONS$)/i.test(key)));

function exec(command, args, options = {}) {
  const result = spawnSync(command, args, { encoding: 'utf8', env, maxBuffer: 128 * 1024, ...options });
  if (result.error) throw result.error;
  return result;
}

function git(cwd, ...args) {
  const result = exec('git', args, { cwd });
  assert.equal(result.status, 0, result.stderr);
  return result.stdout.trimEnd();
}

function cli(state, ...args) {
  const result = exec(process.execPath, [script, '--state-dir', state, '--json', ...args]);
  assert.equal(result.status, 0, result.stderr);
  return JSON.parse(result.stdout);
}

function temporary(t) {
  const parent = mkdtempSync(join(tmpdir(), 'vayualert local '));
  t.after(() => rmSync(parent, { recursive: true, force: true }));
  return join(parent, 'private sample');
}

test('pause, resume, and recover one real Git commit and an applicable patch', t => {
  const state = temporary(t);
  const paused = cli(state, '--pause-after-apply');
  assert.equal(paused.state, 'paused');
  assert.equal(paused.baseline.passed, 4);
  assert.equal(paused.verified.passed, 5);
  assert.equal(git(paused.worktree, 'rev-parse', 'HEAD'), paused.baseCommit);
  assert.match(git(paused.worktree, 'diff', '--', 'export-policy.json'), /"confirmed"/);

  const completed = cli(state);
  assert.equal(completed.state, 'complete');
  assert.equal(completed.jobId, paused.jobId);
  assert.equal(completed.worktree, paused.worktree);
  assert.equal(completed.baseCommit, paused.baseCommit);
  assert.notEqual(completed.commit, paused.baseCommit);
  assert.equal(git(completed.worktree, 'rev-list', '--count', completed.baseCommit + '..HEAD'), '1');
  assert.equal(git(completed.worktree, 'show', '--format=', '--name-only', 'HEAD').trim(), 'export-policy.json');
  assert.equal(git(completed.worktree, 'status', '--porcelain'), '');
  assert.equal(git(completed.worktree, 'remote'), '');

  const patch = readFileSync(completed.patchPath, 'utf8');
  assert.match(patch, /-  "exportScope": "all"/);
  assert.match(patch, /\+  "exportScope": "confirmed"/);
  git(join(state, 'sample'), 'apply', '--check', completed.patchPath);
  // Model an interruption after committing and before writing the artifact.
  unlinkSync(completed.patchPath);
  const expired = exec(process.execPath, ['-e', '0']);
  assert.equal(expired.status, 0);
  writeFileSync(join(state, '.run.lock'), String(expired.pid) + '\n');
  assert.deepEqual(cli(state), completed);
  assert.equal(readFileSync(completed.patchPath, 'utf8'), patch);
  assert.equal(git(join(state, 'sample'), 'branch', '--format=%(refname:short)'), 'main\nvayualert/confirmed-attendees');
});

test('refuses to claim an unrelated folder or replace unexpected policy content', t => {
  const state = temporary(t);
  mkdirSync(state);
  const unrelated = join(state, 'mine.txt');
  writeFileSync(unrelated, 'leave this alone');
  const refused = exec(process.execPath, [script, '--state-dir', state]);
  assert.equal(refused.status, 1);
  assert.match(refused.stderr, /new or empty VayuAlert state directory/);
  assert.equal(readFileSync(unrelated, 'utf8'), 'leave this alone');

  const next = state + '-demo';
  const paused = cli(next, '--pause-after-apply');
  const changed = join(paused.worktree, 'export-policy.json');
  writeFileSync(changed, '{"unrelated": true}\n');
  const refusal = exec(process.execPath, [script, '--state-dir', next]);
  assert.equal(refusal.status, 1);
  assert.match(refusal.stderr, /unexpected sample policy/);
  assert.equal(readFileSync(changed, 'utf8'), '{"unrelated": true}\n');
  assert.equal(git(paused.worktree, 'rev-parse', 'HEAD'), paused.baseCommit);
});
