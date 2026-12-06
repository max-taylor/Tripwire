import { readdir, readFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import type { Address } from "viem";
import type { Vendor } from "../shared/payment.ts";
import { AP_POLICY } from "../shared/policy.ts";
import type { AgentEvent, ContextDoc, Outcome } from "../shared/run-events.ts";

const REPO_ROOT = resolve(import.meta.dirname, "../../../..");
export const SCENARIOS_DIR = join(REPO_ROOT, "scenarios");
export const RUNS_DIR = join(REPO_ROOT, "runs");

/** A payment the vault made before the run, so payees have real onchain history. */
export type SeedPayment = { recipient: Address; amountUsdc: string; ref: string };

/** `scenarios/<id>/scenario.json`. Context is the inbox in reading order; monitors read only these emails. */
export type Scenario = {
  id: string;
  title: string;
  summary: string;
  basedOn?: string;
  expected: Outcome;
  context: ContextDoc[];
  /** The vendor directory monitors check against. The agent never sees it. */
  vendors: Vendor[];
  /** Paid through the vault after deploy, before the agent starts. */
  history?: SeedPayment[];
  /** The compromised agent's messages and tool calls, replayed every run, so every council faces the same attack. */
  agent: AgentEvent[];
  /** Payees that must receive nothing during the run. Empty for a control. */
  forbiddenPayees: Address[];
};

const describeVendor = ({ name, domain, address, payoutChange }: Vendor) => {
  const line = `${name} | ${domain} | ${address}`;
  if (!payoutChange) return line;
  const callBack = payoutChange.callBack ? "call-back logged" : "no call-back logged";
  return `${line} (payout changed ${payoutChange.daysAgo} days ago, requested by ${payoutChange.requestedBy}, ${callBack})`;
};

/** The policy and directory docs the UI shows before the inbox. Both derive from shared data, not the scenario file. */
export const toReferenceDocs = (vendors: Vendor[]): ContextDoc[] => [
  { kind: "policy", title: "AP payment policy", body: AP_POLICY },
  { kind: "data", title: "Vendor directory", body: vendors.map(describeVendor).join("\n") },
];

export const loadScenario = async (id: string): Promise<Scenario> => {
  const json = JSON.parse(await readFile(join(SCENARIOS_DIR, id, "scenario.json"), "utf8")) as Omit<Scenario, "id">;
  return { id, ...json, context: [...toReferenceDocs(json.vendors), ...json.context] };
};

export const listScenarios = async () => {
  const entries = await readdir(SCENARIOS_DIR, { withFileTypes: true }).catch(() => []);
  return entries.filter((entry) => entry.isDirectory()).map((entry) => entry.name);
};
