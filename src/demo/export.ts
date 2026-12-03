import bundledPolicy from "./fixture/export-policy.json" with { type: "json" };

export type TestCheck = { name: string; passed: boolean; detail: string };
export type TestReport = { passed: number; total: number; checks: TestCheck[] };
type Scope = "all" | "confirmed";
type Attendee = { name: string; email: string; status: "confirmed" | "pending" | "declined" };

export const fixturePolicyPath = "export-policy.json";

const people: readonly Readonly<Attendee>[] = [
  { name: "Asha Rao", email: "asha@example.test", status: "confirmed" },
  { name: "Kiran Das", email: "kiran@example.test", status: "pending" },
  { name: 'Mira "MJ", Joshi', email: "mira@example.test", status: "confirmed" },
  { name: "Dev Pillai", email: "dev@example.test", status: "declined" },
  { name: "Noor Ali", email: "noor@example.test", status: "confirmed" },
];

function readScope(policyText: string): Scope {
  const data: unknown = JSON.parse(policyText);
  if (data && typeof data === "object" && "exportScope" in data &&
      (data.exportScope === "all" || data.exportScope === "confirmed")) return data.exportScope;
  throw new Error("The sample export policy must select all or confirmed attendees.");
}

function renderPolicy(exportScope: Scope): string {
  return JSON.stringify({ exportScope }, null, 2) + "\n";
}

export const baselinePolicyText = renderPolicy(readScope(JSON.stringify(bundledPolicy)));
export const patchedPolicyText = renderPolicy("confirmed");

function escapeCsv(value: string): string {
  return /[",\r\n]/.test(value) ? '"' + value.replaceAll('"', '""') + '"' : value;
}

function renderExport(policyText: string, input: readonly Readonly<Attendee>[]): string {
  const scope = readScope(policyText);
  const rows = scope === "confirmed" ? input.filter(attendee => attendee.status === "confirmed") : input;
  return ["name,email,status", ...rows.map(({ name, email, status }) =>
    [name, email, status].map(escapeCsv).join(","))].join("\n") + "\n";
}

export function exportAttendees(policyText: string): string {
  return renderExport(policyText, people);
}

/** Run the same assertions against the same synthetic data for both policies. */
export function testExport(policyText: string): TestReport {
  const input = people.map(person => ({ ...person }));
  const snapshot = JSON.stringify(input);
  const csv = renderExport(policyText, input);
  const [header, ...lines] = csv.trimEnd().split("\n");
  const expectedRow = '"Mira ""MJ"", Joshi",mira@example.test,confirmed';
  const confirmed = lines.filter(line => line.endsWith(",confirmed"));
  const emails = confirmed.map(line => line.split(",").at(-2));
  const checks: TestCheck[] = [
    { name: "Keep the CSV header", passed: header === "name,email,status",
      detail: "The header lists name, email and status." },
    { name: "Export only confirmed attendees", passed: lines.length === 3 && confirmed.length === 3,
      detail: `${confirmed.length} confirmed attendees in ${lines.length} exported rows; expected 3 out of 3.` },
    { name: "Preserve registration order", passed: emails.join("|") ===
        "asha@example.test|mira@example.test|noor@example.test",
      detail: "Expected Asha, Mira and Noor, in that order." },
    { name: "Escape quoted fields", passed: lines.includes(expectedRow),
      detail: "Commas and quotes in Mira's name stay in one CSV field." },
    { name: "Leave source data unchanged", passed: JSON.stringify(input) === snapshot,
      detail: "Exporting does not change names, statuses or registrations." },
  ];
  return { passed: checks.filter(check => check.passed).length, total: checks.length, checks };
}

/** Git-compatible unified diff for the single, reviewed fixture edit. */
export function createPolicyPatch(): string {
  const before = baselinePolicyText.trimEnd().split("\n");
  const after = patchedPolicyText.trimEnd().split("\n");
  if (before.length !== 3 || after.length !== 3 || before[0] !== after[0] ||
      before[2] !== after[2] || before[1] === after[1]) {
    throw new Error("The sample policy no longer matches the approved edit.");
  }
  const from = `a/${fixturePolicyPath}`;
  const to = `b/${fixturePolicyPath}`;
  return [
    `diff --git ${from} ${to}`,
    `--- ${from}`,
    `+++ ${to}`,
    "@@ -1,3 +1,3 @@",
    ` ${before[0]}`,
    `-${before[1]}`,
    `+${after[1]}`,
    ` ${before[2]}`,
    "",
  ].join("\n");
}
