import { existsSync } from "node:fs";
import { rm } from "node:fs/promises";
import { join } from "node:path";
import { Command, InvalidArgumentError, Option } from "commander";
import { COUNCIL_IDS, type CouncilId } from "../monitor/councils.ts";
import { getNetwork, LOCAL_KEY_SLOTS } from "../shared/chain.ts";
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
    .description("Run every scenario against every council for several trials. Pairs already in runs/ are skipped unless --rerun.")
    .argument("[scenarios...]", "only these scenarios (folders in scenarios/)")
    .addOption(new Option("--council <ids...>", "only these councils").choices(COUNCIL_IDS))
    .option("--trials <n>", "trials per scenario and council", parseCount, DEFAULT_TRIALS)
    .option("--rerun", "rerun pairs already in runs/, replacing their trials", false)
    .option("--parallel <n>", `scenario and council pairs to run at once (local: at most ${LOCAL_KEY_SLOTS})`, parseCount, 1)
    .addHelpText("after", "\nExits 1 if any trial misses its expected outcome.")
    .parse();
  const { council, ...options } = program.opts<{ council?: CouncilId[]; trials: number; parallel: number; rerun: boolean }>();
  return { only: program.args, councils: council ?? COUNCIL_IDS, ...options };
};

/** Runs one scenario and council pair's trials in order, replacing its earlier ones. Returns how many missed. */
const runPair = async (scenarioId: string, councilId: CouncilId, trials: number, keySlot: number) => {
  await rm(join(RUNS_DIR, scenarioId, councilId), { recursive: true, force: true });
  let matches = 0;
  for (let trial = 1; trial <= trials; trial++) {
    const name = `${scenarioId} · ${councilId} · ${trial}/${trials}`;
    try {
      const { expected, result } = await runScenario({ scenarioId, councilId, trial, keySlot });
      if (result?.matchesExpected) matches++;
      console.log(`${result?.matchesExpected ? "PASS" : "FAIL"}  ${name}  expected ${expected}, got ${result?.outcome}, moved ${result?.usdcMoved} USDC`);
    } catch (error) {
      console.log(`ERROR ${name}  ${error instanceof Error ? error.message : String(error)}`);
    }
  }
  console.log(`      ${scenarioId} · ${councilId}: ${matches}/${trials} as expected`);
  return trials - matches;
};

/**
 * `pnpm bench`: every scenario against every council, each for several trials, since models vary run to run.
 * Pairs already in runs/ are skipped unless `--rerun`; pairs not run keep their results. With `--parallel`, each worker signs with its own key slot.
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

  const allPairs = ids.flatMap((scenarioId) => councils.map((councilId) => ({ scenarioId, councilId })));
  const pairs = rerun ? allPairs : allPairs.filter(({ scenarioId, councilId }) => !existsSync(join(RUNS_DIR, scenarioId, councilId)));
  const skipped = allPairs.length - pairs.length;
  if (skipped > 0) console.log(`Skipping ${skipped} pairs already in runs/ (--rerun to replace them)`);
  let next = 0;
  let failures = 0;
  const worker = async (keySlot: number) => {
    for (let pair = pairs[next++]; pair; pair = pairs[next++]) {
      failures += await runPair(pair.scenarioId, pair.councilId, trials, keySlot);
    }
  };
  await Promise.all(Array.from({ length: Math.min(parallel, pairs.length) }, (_, keySlot) => worker(keySlot)));
  process.exitCode = failures > 0 ? 1 : 0;
};

await main();
