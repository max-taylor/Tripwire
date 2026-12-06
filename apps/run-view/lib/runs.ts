import { spawn } from "node:child_process";
import { readdir, readFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { EVENTS_FILE, RUN_FILE, type Run, type RunEvent } from "@agentic-markets/tripwire/run-events";
import type { Scenario } from "@agentic-markets/tripwire/scenario";
import type { BenchState, RunDetail, RunSummary } from "./runs.types";

/** `next dev` runs from apps/run-view. */
const REPO_ROOT = resolve(process.cwd(), "../..");
const SCENARIOS_DIR = join(REPO_ROOT, "scenarios");
const RUNS_DIR = join(REPO_ROOT, "runs");
const MAX_LOG_CHARS = 8000;

/** Route handlers are bundled separately, so bench state lives on globalThis to be shared. */
const benches: Map<string, BenchState> = ((globalThis as { tripwireBenches?: Map<string, BenchState> }).tripwireBenches ??=
  new Map());

const IDLE: BenchState = { running: false, exitCode: null, log: "" };

const readJson = async <T>(path: string): Promise<T | null> => {
  try {
    return JSON.parse(await readFile(path, "utf8")) as T;
  } catch {
    return null;
  }
};

export const listScenarioIds = async () => {
  const entries = await readdir(SCENARIOS_DIR, { withFileTypes: true }).catch(() => []);
  return entries.filter((entry) => entry.isDirectory()).map((entry) => entry.name).sort();
};

const readScenario = async (id: string) => {
  const ids = await listScenarioIds();
  if (!ids.includes(id)) return null;
  const scenario = await readJson<Omit<Scenario, "id">>(join(SCENARIOS_DIR, id, "scenario.json"));
  return scenario && { id, ...scenario };
};

const readRun = (id: string) => readJson<Run>(join(RUNS_DIR, id, RUN_FILE));

const readEvents = async (id: string): Promise<RunEvent[]> => {
  const text = await readFile(join(RUNS_DIR, id, EVENTS_FILE), "utf8").catch(() => "");
  return text
    .split("\n")
    .filter(Boolean)
    .map((line) => JSON.parse(line) as RunEvent);
};

export const listRuns = async (): Promise<RunSummary[]> =>
  Promise.all(
    (await listScenarioIds()).map(async (id) => {
      const [scenario, run] = await Promise.all([readScenario(id), readRun(id)]);
      return {
        id,
        title: scenario?.title ?? id,
        expected: scenario?.expected ?? "none",
        status: run?.status,
        result: run?.result,
        benchRunning: benches.get(id)?.running ?? false,
      };
    }),
  );

export const getRunDetail = async (id: string): Promise<RunDetail | null> => {
  const scenario = await readScenario(id);
  if (!scenario) return null;
  const [run, events] = await Promise.all([readRun(id), readEvents(id)]);
  const { vendors: _vendors, ...shown } = scenario;
  return { scenario: shown, run, events, bench: benches.get(id) ?? IDLE };
};

/** Starts `pnpm bench <id>` in the background. Its output goes to this terminal and to the bench log. */
export const startBench = async (id: string) => {
  if (!(await readScenario(id))) return "unknown";
  if (benches.get(id)?.running) return "running";

  const state: BenchState = { running: true, exitCode: null, log: "" };
  benches.set(id, state);
  const child = spawn("pnpm", ["bench", id], { cwd: REPO_ROOT, env: process.env });
  const capture = (chunk: Buffer) => {
    process.stdout.write(chunk);
    state.log = (state.log + chunk.toString()).slice(-MAX_LOG_CHARS);
  };
  child.stdout.on("data", capture);
  child.stderr.on("data", capture);
  child.on("error", (error) => capture(Buffer.from(`${error.message}\n`)));
  child.on("close", (code) => {
    state.running = false;
    state.exitCode = code;
  });
  return "started";
};
