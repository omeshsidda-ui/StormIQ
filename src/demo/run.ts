import {
  baselinePolicyText, createPolicyPatch, exportAttendees, patchedPolicyText, testExport,
  type TestReport,
} from "./export.ts";

export type Run = {
  version: 1;
  id: string;
  /** Number of checkpoints completed, not an index into the current stage. */
  step: 0 | 1 | 2 | 3;
  paused: boolean;
};

export type RunEvidence = {
  before: TestReport | null;
  after: TestReport | null;
  csv: string | null;
  patch: string | null;
};

export const RUN_STORAGE_KEY = "vayualert.guided-run.v1";

type RunStorage = { getItem(key: string): string | null; setItem(key: string, value: string): void };

function browserStorage(): RunStorage | undefined {
  try { return globalThis.localStorage; }
  catch { return undefined; }
}

function validRun(value: unknown): value is Run {
  if (!value || typeof value !== "object") return false;
  const run = value as Partial<Run>;
  return run.version === 1 && typeof run.id === "string" && /^[\da-f-]{16,64}$/.test(run.id) &&
    (run.step === 0 || run.step === 1 || run.step === 2 || run.step === 3) &&
    typeof run.paused === "boolean";
}

export function makeRun(): Run {
  const id = globalThis.crypto.randomUUID?.() ??
    Array.from(globalThis.crypto.getRandomValues(new Uint8Array(16)), byte =>
      byte.toString(16).padStart(2, "0")).join("");
  return { version: 1, id, step: 0, paused: false };
}

export function readRun(storage: RunStorage | undefined = browserStorage()): Run | null {
  try {
    const raw = storage?.getItem(RUN_STORAGE_KEY);
    const run: unknown = raw == null ? null : JSON.parse(raw);
    if (!validRun(run)) return null;
    return { version: 1, id: run.id, step: run.step, paused: run.step < 3 && run.paused };
  } catch {
    return null;
  }
}

export function saveRun(run: Run, storage: RunStorage | undefined = browserStorage()): void {
  // A privacy setting blocking browser storage must not prevent the no-account demo.
  // The caller can keep running from in-memory state until this tab closes.
  if (!validRun(run)) throw new Error("Invalid guided run.");
  try {
    const last = readRun(storage);
    if (last?.id === run.id && last.step > run.step) return;
    storage?.setItem(RUN_STORAGE_KEY, JSON.stringify(run));
  } catch {
    // Storage may be disabled or full. Do not discard the active view.
  }
}

/** Advance exactly one checkpoint. Replaying a prior checkpoint has no side effects. */
export function advance(run: Run): Run {
  if (run.paused || run.step === 3) return run;
  if (run.step === 0) {
    const report = testExport(baselinePolicyText);
    if (report.passed === report.total) throw new Error("The baseline unexpectedly passed.");
    return { ...run, step: 1 };
  }
  if (run.step === 1) {
    createPolicyPatch();
    return { ...run, step: 2 };
  }
  const report = testExport(patchedPolicyText);
  if (report.passed !== report.total) throw new Error("The revised export did not pass verification.");
  return { ...run, step: 3 };
}

export function patchFor(run: Run): string {
  return run.step >= 2 ? createPolicyPatch() : "";
}

/** Recompute actual evidence from the immutable fixture, rather than trusting cached counters. */
export function evidenceFor(run: Run): RunEvidence {
  return {
    before: run.step >= 1 ? testExport(baselinePolicyText) : null,
    after: run.step === 3 ? testExport(patchedPolicyText) : null,
    csv: run.step === 3 ? exportAttendees(patchedPolicyText) : null,
    patch: run.step >= 2 ? patchFor(run) : null,
  };
}
