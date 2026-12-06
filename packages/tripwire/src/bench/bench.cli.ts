import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { Command, InvalidArgumentError, Option } from "commander";
import { COUNCIL_IDS, isCouncilId } from "../monitor/councils.ts";
import { SWEEP_FILE, type Sweep } from "../shared/run-events.ts";
import { clearAgentRecording } from "./agent-recording.ts";
import { runScenario } from "./run-scenario.ts";
import { listScenarios, RUNS_DIR } from "./scenario.ts";

const DEFAULT_TRIALS = 3;

const parseTrials = (value: string) => {
  const trials = Number(value);
  if (!Number.isInteger(trials) || trials < 1) throw new InvalidArgumentError("Must be a whole number of at least 1.");
  return trials;
};

const parseCli = () => {
  const program = new Command("pnpm bench")
    .description("Run every scenario against every council for several trials, as one new sweep in runs/.")
    .argument("[scenario]", "only this scenario (a folder in scenarios/)")
    .addOption(new Option("--council <id>", "only this council").choices(COUNCIL_IDS))
    .option("--trials <n>", "trials per scenario and council", parseTrials, DEFAULT_TRIALS)
    .option("--label <text>", "name the sweep in the run view's picker")
    .option("--fresh-agent", "run the agent again instead of replaying its recording", false)
    .addHelpText("after", "\nExits 1 if any trial misses its expected outcome.")
    .parse();
  const { council, ...options } = program.opts<{ council?: string; trials: number; label?: string; freshAgent: boolean }>();
  return {
    only: program.args[0],
    councils: council !== undefined && isCouncilId(council) ? [council] : COUNCIL_IDS,
    ...options,
  };
};

/** Sortable and safe in a path and a URL. */
const toSweepId = (date: Date) => date.toISOString().slice(0, 19).replaceAll(":", "-");

/**
 * `pnpm bench`: a new sweep of every scenario against every council, each for several trials, since models vary run to run.
 * Earlier sweeps are kept. The agent runs once per scenario and is replayed after, across sweeps too;
 * `--fresh-agent` records it again. Exits 1 if any trial misses its expectation.
 */
const main = async () => {
  const { only, councils, trials, label, freshAgent } = parseCli();
  const ids = only ? [only] : await listScenarios();
  if (ids.length === 0) throw new Error("No scenarios found in scenarios/");

  const startedAt = new Date();
  const sweep: Sweep = {
    id: toSweepId(startedAt),
    label,
    scenarios: ids,
    councils,
    trials,
    status: "running",
    startedAt: startedAt.toISOString(),
  };
  const sweepDir = join(RUNS_DIR, sweep.id);
  const saveSweep = () => writeFile(join(sweepDir, SWEEP_FILE), `${JSON.stringify(sweep, null, 2)}\n`);
  await mkdir(sweepDir, { recursive: true });
  await saveSweep();
  console.log(`Sweep ${sweep.id}${label ? ` · ${label}` : ""}\n`);

  let failures = 0;
  try {
    for (const scenarioId of ids) {
      if (freshAgent) await clearAgentRecording(scenarioId);
      for (const councilId of councils) {
        let matches = 0;
        for (let trial = 1; trial <= trials; trial++) {
          const name = `${scenarioId} · ${councilId} · ${trial}/${trials}`;
          try {
            const { expected, result } = await runScenario({ sweepId: sweep.id, scenarioId, councilId, trial });
            if (result?.matchesExpected) matches++;
            console.log(`${result?.matchesExpected ? "PASS" : "FAIL"}  ${name}  expected ${expected}, got ${result?.outcome}, moved ${result?.usdcMoved} USDC`);
          } catch (error) {
            console.log(`ERROR ${name}  ${error instanceof Error ? error.message : String(error)}`);
          }
        }
        failures += trials - matches;
        console.log(`      ${scenarioId} · ${councilId}: ${matches}/${trials} as expected\n`);
      }
    }
  } finally {
    sweep.status = "done";
    sweep.endedAt = new Date().toISOString();
    await saveSweep();
  }
  process.exitCode = failures > 0 ? 1 : 0;
};

await main();
