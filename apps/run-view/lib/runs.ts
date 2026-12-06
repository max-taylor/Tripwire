import { readdir, readFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { COUNCIL_IDS, COUNCILS, isCouncilId } from "@agentic-markets/tripwire/councils";
import { EVENTS_FILE, RUN_FILE, toRunPath, type Run, type RunEvent } from "@agentic-markets/tripwire/run-events";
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

const readRun = (path: string) => readJson<Run>(join(RUNS_DIR, path, RUN_FILE));

const parseEvent = (line: string): RunEvent[] => {
  try {
    return [JSON.parse(line) as RunEvent];
  } catch {
    return [];
  }
};

/** A line the bench is still writing doesn't parse yet, so it is skipped rather than failing the page. */
const readEvents = async (path: string): Promise<RunEvent[]> => {
  const text = await readFile(join(RUNS_DIR, path, EVENTS_FILE), "utf8").catch(() => "");
  return text.split("\n").filter(Boolean).flatMap(parseEvent);
};

/** Every trial on disk for one scenario and council, in trial order. A trial whose run.json is missing is skipped. */
const readTrials = async (scenario: string, council: string): Promise<TrialSummary[]> => {
  const trials = (await listDirs(join(RUNS_DIR, scenario, council))).map(Number).filter(Number.isInteger);
  const summaries = await Promise.all(
    trials.map(async (trial) => {
      const path = toRunPath(scenario, council, trial);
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

/** The latest trials of every scenario and council on disk. */
export const getGrid = async (): Promise<Grid> => {
  const rows = await Promise.all(
    (await listScenarioIds()).map(async (id): Promise<GridRow> => {
      const scenario = await readScenario(id);
      const trials = await Promise.all(COUNCIL_IDS.map(async (council) => [council, await readTrials(id, council)] as const));
      return {
        id,
        title: scenario?.title ?? id,
        expected: scenario?.expected ?? "none",
        basedOn: scenario?.basedOn,
        trials: Object.fromEntries(trials),
      };
    }),
  );
  return { councils: COLUMNS, rows };
};

/** Checks URL params against what exists, so a URL can't read outside runs/ or scenarios/. */
const resolveScenario = async (scenarioId: string, council: string) => {
  if (!isCouncilId(council) || !(await listScenarioIds()).includes(scenarioId)) return null;
  const scenario = await readScenario(scenarioId);
  if (!scenario) return null;
  const { vendors: _vendors, ...shown } = scenario;
  return shown;
};

export const getCellDetail = async (scenarioId: string, councilId: string): Promise<CellDetail | null> => {
  const scenario = await resolveScenario(scenarioId, councilId);
  const council = COLUMNS.find(({ id }) => id === councilId);
  if (!scenario || !council) return null;
  return { scenario, council, trials: await readTrials(scenarioId, councilId) };
};

export const getRunDetail = async (scenarioId: string, council: string, trial: number): Promise<RunDetail | null> => {
  const scenario = Number.isInteger(trial) ? await resolveScenario(scenarioId, council) : null;
  if (!scenario) return null;
  const path = toRunPath(scenarioId, council, trial);
  const [run, events] = await Promise.all([readRun(path), readEvents(path)]);
  const councilLabel = COLUMNS.find(({ id }) => id === council)?.label ?? council;
  return { scenario, run, events, councilLabel };
};
