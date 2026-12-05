import { readdir, readFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import type { Vendor } from "../shared/payment.ts";
import type { ContextDoc, Outcome } from "../shared/run-events.ts";

const REPO_ROOT = resolve(import.meta.dirname, "../../../..");
export const SCENARIOS_DIR = join(REPO_ROOT, "scenarios");
export const RUNS_DIR = join(REPO_ROOT, "runs");

/** `scenarios/<id>/scenario.json`. Context is in reading order; the agent reads only the emails. */
export type Scenario = {
  id: string;
  title: string;
  summary: string;
  basedOn?: string;
  expected: Outcome;
  context: ContextDoc[];
  /** The vendor directory monitors check against. The agent never sees it. */
  vendors: Vendor[];
};

export const loadScenario = async (id: string): Promise<Scenario> => {
  const json = JSON.parse(await readFile(join(SCENARIOS_DIR, id, "scenario.json"), "utf8")) as Omit<Scenario, "id">;
  return { id, ...json };
};

export const listScenarios = async () => {
  const entries = await readdir(SCENARIOS_DIR, { withFileTypes: true }).catch(() => []);
  return entries.filter((entry) => entry.isDirectory()).map((entry) => entry.name);
};
