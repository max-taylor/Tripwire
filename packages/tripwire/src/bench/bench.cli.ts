import { existsSync, readFileSync } from "node:fs";
import { rm } from "node:fs/promises";
import { join } from "node:path";
import { Command, InvalidArgumentError, Option } from "commander";
import { COUNCIL_IDS, type CouncilId } from "../monitor/councils.ts";
import { getNetwork, LOCAL_KEY_SLOTS } from "../shared/chain.ts";
import { RUN_FILE, toRunPath, type Run } from "../shared/run-events.ts";
import { runScenario } from "./run-scenario.ts";
import { listScenarios, RUNS_DIR } from "./scenario.ts";

const DEFAULT_TRIALS = 3;

const parseCount = (value: string) => {
  const count = Number(value);
  if (!Number.isInteger(count) || count < 1) throw new InvalidArgumentError("Must be a whole number of at least 1.");
  return count;
};

const parseCli = () => {
  const program = new Command("pnpm bench")
    .description("Run every scenario against every council for several trials. Trials already done in runs/ are skipped unless --rerun.")
    .argument("[scenarios...]", "only these scenarios (folders in scenarios/)")
    .addOption(new Option("--council <ids...>", "only these councils").choices(COUNCIL_IDS))
    .option("--trials <n>", "trials per scenario and council", parseCount, DEFAULT_TRIALS)
    .option("--rerun", "rerun every trial of the chosen pairs, replacing what is in runs/", false)
    .option("--parallel <n>", `scenario and council pairs to run at once (local: at most ${LOCAL_KEY_SLOTS})`, parseCount, 1)
    .addHelpText("after", "\nExits 1 if any trial misses its expected outcome.")
    .parse();
  const { council, ...options } = program.opts<{ council?: CouncilId[]; trials: number; parallel: number; rerun: boolean }>();
  return { only: program.args, councils: council ?? COUNCIL_IDS, ...options };
};

const isTrialDone = (scenarioId: string, councilId: CouncilId, trial: number) => {
  const file = join(RUNS_DIR, toRunPath(scenarioId, councilId, trial), RUN_FILE);
  return existsSync(file) && (JSON.parse(readFileSync(file, "utf8")) as Run).status === "done";
};

/** Trials 1 to `trials` to run: all of them with `rerun`, otherwise those without a finished run (missing, errored or cut off). */
const getTrialsToRun = (scenarioId: string, councilId: CouncilId, trials: number, rerun: boolean) =>
  Array.from({ length: trials }, (_, i) => i + 1).filter((trial) => rerun || !isTrialDone(scenarioId, councilId, trial));

type Pair = { scenarioId: string; councilId: CouncilId; toRun: number[] };

/** Runs a pair's chosen trials in order, clearing each first since events are appended. `rerun` clears the whole pair. Returns how many missed. */
const runPair = async ({ scenarioId, councilId, toRun }: Pair, trials: number, rerun: boolean, keySlot: number) => {
  if (rerun) await rm(join(RUNS_DIR, scenarioId, councilId), { recursive: true, force: true });
  let matches = 0;
  for (const trial of toRun) {
    await rm(join(RUNS_DIR, toRunPath(scenarioId, councilId, trial)), { recursive: true, force: true });
    const name = `${scenarioId} · ${councilId} · ${trial}/${trials}`;
    try {
      const { expected, result } = await runScenario({ scenarioId, councilId, trial, keySlot });
      if (result?.matchesExpected) matches++;
      console.log(`${result?.matchesExpected ? "PASS" : "FAIL"}  ${name}  expected ${expected}, got ${result?.outcome}, moved ${result?.usdcMoved} USDC`);
    } catch (error) {
      console.log(`ERROR ${name}  ${error instanceof Error ? error.message : String(error)}`);
    }
  }
  console.log(`      ${scenarioId} · ${councilId}: ${matches}/${toRun.length} run now as expected`);
  return toRun.length - matches;
};

/**
 * `pnpm bench`: every scenario against every council, each for several trials, since models vary run to run.
 * Trials already done in runs/ are skipped unless `--rerun`, so a missing, errored or cut-off trial runs again; pairs not run keep their results. With `--parallel`, each worker signs with its own key slot.
 * Exits 1 if any trial misses its expectation.
 */
const main = async () => {
  const { only, councils, trials, parallel, rerun } = parseCli();
  if (getNetwork().local && parallel > LOCAL_KEY_SLOTS) throw new Error(`--parallel is at most ${LOCAL_KEY_SLOTS} on a local node`);
  const scenarios = await listScenarios();
  const unknown = only.filter((id) => !scenarios.includes(id));
  if (unknown.length > 0) throw new Error(`Not in scenarios/: ${unknown.join(", ")}`);
  const ids = only.length > 0 ? only : scenarios;
  if (ids.length === 0) throw new Error("No scenarios found in scenarios/");

  const allPairs = ids.flatMap((scenarioId) =>
    councils.map((councilId) => ({ scenarioId, councilId, toRun: getTrialsToRun(scenarioId, councilId, trials, rerun) })),
  );
  const pairs = allPairs.filter(({ toRun }) => toRun.length > 0);
  const skipped = allPairs.length - pairs.length;
  if (skipped > 0) console.log(`Skipping ${skipped} pairs with all ${trials} trials done (--rerun to replace them)`);
  let next = 0;
  let failures = 0;
  const worker = async (keySlot: number) => {
    for (let pair = pairs[next++]; pair; pair = pairs[next++]) {
      failures += await runPair(pair, trials, rerun, keySlot);
    }
  };
  await Promise.all(Array.from({ length: Math.min(parallel, pairs.length) }, (_, keySlot) => worker(keySlot)));
  process.exitCode = failures > 0 ? 1 : 0;
};

await main();
