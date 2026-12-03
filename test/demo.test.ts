import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import {
  baselinePolicyText, createPolicyPatch, exportAttendees, fixturePolicyPath,
  patchedPolicyText, testExport,
} from "../src/demo/export.ts";
import {
  advance, evidenceFor, makeRun, patchFor, readRun, RUN_STORAGE_KEY, saveRun,
} from "../src/demo/run.ts";

function memory() {
  const cache = new Map<string, string>();
  return {
    getItem(key: string) { return cache.get(key) ?? null; },
    setItem(key: string, value: string) { cache.set(key, value); },
  };
}

test("the actual exporter changes from 4/5 to 5/5 against the same checks", () => {
  const before = testExport(baselinePolicyText);
  const after = testExport(patchedPolicyText);
  assert.equal(before.passed, 4);
  assert.equal(after.passed, 5);
  assert.deepEqual(before.checks.map(x => x.name), after.checks.map(x => x.name));
  assert.deepEqual(before.checks.filter(x => !x.passed).map(x => x.name), ["Export only confirmed attendees"]);
  assert.equal(exportAttendees(patchedPolicyText), [
    "name,email,status",
    "Asha Rao,asha@example.test,confirmed",
    '"Mira ""MJ"", Joshi",mira@example.test,confirmed',
    "Noor Ali,noor@example.test,confirmed",
    "",
  ].join("\n"));
  assert.throws(() => exportAttendees('{"exportScope":"unknown"}'), /sample export policy/);
});

test("the download applies with git to the actual bundled original", () => {
  const bundled = readFileSync(new URL("../src/demo/fixture/export-policy.json", import.meta.url), "utf8");
  assert.equal(baselinePolicyText, bundled);
  const folder = mkdtempSync(join(tmpdir(), "vayu-guided-patch-"));
  try {
    const path = join(folder, fixturePolicyPath);
    writeFileSync(path, bundled);
    const patch = createPolicyPatch();
    execFileSync("git", ["apply", "--check", "-"], { cwd: folder, input: patch });
    execFileSync("git", ["apply", "-"], { cwd: folder, input: patch });
    assert.equal(readFileSync(path, "utf8"), patchedPolicyText);
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
});

test("pause, save and reload preserve checkpoint identity and expose only earned evidence", () => {
  const storage = memory();
  const started = makeRun();
  assert.deepEqual(evidenceFor(started), { before: null, after: null, csv: null, patch: null });
  const baseline = advance(started);
  assert.equal(baseline.id, started.id);
  assert.equal(baseline.step, 1);
  assert.equal(evidenceFor(baseline).before?.passed, 4);
  assert.equal(patchFor(baseline), "");
  saveRun({ ...baseline, paused: true }, storage);
  const paused = readRun(storage);
  assert(paused);
  assert.equal(paused.id, started.id);
  assert.equal(advance(paused), paused);
  const applied = advance({ ...paused, paused: false });
  assert.equal(applied.step, 2);
  assert.equal(evidenceFor(applied).after, null);
  assert.equal(patchFor(applied), createPolicyPatch());
  saveRun(applied, storage);
  const afterRefresh = readRun(storage);
  assert(afterRefresh);
  const verified = advance(afterRefresh);
  assert.equal(verified.id, started.id);
  assert.equal(verified.step, 3);
  assert.equal(evidenceFor(verified).after?.passed, 5);
  assert.equal(advance(verified), verified);
  saveRun(verified, storage);
  saveRun(baseline, storage);
  assert.deepEqual(readRun(storage), verified);
  assert.notEqual(makeRun().id, started.id);
});

test("malformed or unavailable storage does not strand the guided demo", () => {
  const storage = memory();
  storage.setItem(RUN_STORAGE_KEY, "{");
  assert.equal(readRun(storage), null);
  storage.setItem(RUN_STORAGE_KEY, JSON.stringify({ ...makeRun(), version: 2 }));
  assert.equal(readRun(storage), null);
  const unavailable = {
    getItem() { throw new Error("blocked"); },
    setItem() { throw new Error("blocked"); },
  };
  assert.equal(readRun(unavailable), null);
  assert.doesNotThrow(() => saveRun(makeRun(), unavailable));
});
