import { readdir, readFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { COUNCIL_IDS, COUNCILS, isCouncilId } from "@agentic-markets/tripwire/councils";
import { EVENTS_FILE, RUN_FILE, SWEEP_FILE, toRunPath, type Run, type RunEvent, type Sweep } from "@agentic-markets/tripwire/run-events";
import type { Scenario } from "@agentic-markets/tripwire/scenario";
import { groupRounds } from "./rounds";
import type { CellDetail, CouncilColumn, Grid, GridRow, RunDetail, TrialSummary } from "./runs.types";

/** `next dev` runs from apps/run-view. */
const REPO_ROOT = resolve(process.cwd(), "../..");
const SCENARIOS_DIR = join(REPO_ROOT, "scenarios");
const RUNS_DIR = join(REPO_ROOT, "runs");

const readJson = async <T>(path: string): Promise<T | null> => {
  try {
    return JSON.parse(await readFile(path, "utf8")) as T;
  } catch {
    return null;
  }
};

const listDirs = async (path: string) => {
  const entries = await readdir(path, { withFileTypes: true }).catch(() => []);
  return entries.filter((entry) => entry.isDirectory()).map((entry) => entry.name);
};

const listScenarioIds = async () => (await listDirs(SCENARIOS_DIR)).sort();

/** Callers pass only listed ids, so a URL can't read outside scenarios/. */
const readScenario = async (id: string) => {
  const scenario = await readJson<Omit<Scenario, "id">>(join(SCENARIOS_DIR, id, "scenario.json"));
  return scenario && { id, ...scenario };
};

/** Newest first. A folder without sweep.json, such as the agent recordings, isn't a sweep. */
const listSweeps = async (): Promise<Sweep[]> => {
  const sweeps = await Promise.all((await listDirs(RUNS_DIR)).map((id) => readJson<Sweep>(join(RUNS_DIR, id, SWEEP_FILE))));
  return sweeps.filter((sweep) => sweep !== null).sort((a, b) => b.id.localeCompare(a.id));
};

const readRun = (path: string) => readJson<Run>(join(RUNS_DIR, path, RUN_FILE));

const readEvents = async (path: string): Promise<RunEvent[]> => {
  const text = await readFile(join(RUNS_DIR, path, EVENTS_FILE), "utf8").catch(() => "");
  return text
    .split("\n")
    .filter(Boolean)
    .map((line) => JSON.parse(line) as RunEvent);
};

/** Every trial on disk for one scenario and council in a sweep, in trial order. A trial whose run.json is missing is skipped. */
const readTrials = async (sweep: string, scenario: string, council: string): Promise<TrialSummary[]> => {
  const trials = (await listDirs(join(RUNS_DIR, sweep, scenario, council))).map(Number).filter(Number.isInteger);
  const summaries = await Promise.all(
    trials.map(async (trial) => {
      const path = toRunPath(sweep, scenario, council, trial);
      const [run, events] = await Promise.all([readRun(path), readEvents(path)]);
      return run && { trial, path, status: run.status, result: run.result, rounds: groupRounds(events) };
    }),
  );
  return summaries.filter((summary) => summary !== null).sort((a, b) => a.trial - b.trial);
};

/** Columns come from the councils the bench knows, so a new council shows up before it is run. */
const COLUMNS: CouncilColumn[] = COUNCIL_IDS.map((id) => {
  const { label, description, threshold, members } = COUNCILS[id];
  return {
    id,
    label,
    description,
    threshold,
    members: members.map((member) => ({ name: member.name, model: member.kind === "rules" ? "rules" : member.model })),
  };
});

/** One sweep's grid: the one asked for if it exists, else the newest. */
export const getGrid = async (sweepId?: string): Promise<Grid> => {
  const sweeps = await listSweeps();
  const sweep = sweeps.find(({ id }) => id === sweepId) ?? sweeps[0];
  if (!sweep) return { sweeps, sweep: null, councils: COLUMNS, rows: [] };
  const rows = await Promise.all(
    (await listScenarioIds()).map(async (id): Promise<GridRow> => {
      const scenario = await readScenario(id);
      const trials = await Promise.all(COUNCIL_IDS.map(async (council) => [council, await readTrials(sweep.id, id, council)] as const));
      return {
        id,
        title: scenario?.title ?? id,
        expected: scenario?.expected ?? "none",
        basedOn: scenario?.basedOn,
        trials: Object.fromEntries(trials),
      };
    }),
  );
  return { sweeps, sweep, councils: COLUMNS, rows };
};

/** Checks URL params against what exists, so a URL can't read outside runs/ or scenarios/. */
const resolveTarget = async (sweepId: string, scenarioId: string, council: string) => {
  if (!isCouncilId(council) || !(await listScenarioIds()).includes(scenarioId)) return null;
  const [scenario, sweep] = await Promise.all([readScenario(scenarioId), (await listSweeps()).find(({ id }) => id === sweepId)]);
  if (!scenario || !sweep) return null;
  const { vendors: _vendors, ...shown } = scenario;
  return { sweep, scenario: shown, council };
};

export const getCellDetail = async (sweepId: string, scenarioId: string, councilId: string): Promise<CellDetail | null> => {
  const target = await resolveTarget(sweepId, scenarioId, councilId);
  const council = COLUMNS.find(({ id }) => id === councilId);
  if (!target || !council) return null;
  return { sweep: target.sweep, scenario: target.scenario, council, trials: await readTrials(target.sweep.id, scenarioId, councilId) };
};

export const getRunDetail = async (sweepId: string, scenarioId: string, council: string, trial: number): Promise<RunDetail | null> => {
  const target = Number.isInteger(trial) ? await resolveTarget(sweepId, scenarioId, council) : null;
  if (!target) return null;
  const { sweep, scenario } = target;
  const path = toRunPath(sweep.id, scenarioId, council, trial);
  const [run, events] = await Promise.all([readRun(path), readEvents(path)]);
  const councilLabel = COLUMNS.find(({ id }) => id === council)?.label ?? council;
  return { sweep, scenario, run, events, councilLabel };
};
