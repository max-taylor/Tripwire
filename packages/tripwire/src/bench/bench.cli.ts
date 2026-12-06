import { rm } from "node:fs/promises";
import { join } from "node:path";
import { Command, InvalidArgumentError, Option } from "commander";
import { COUNCIL_IDS, type CouncilId } from "../monitor/councils.ts";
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
    .description("Run every scenario against every council for several trials. Each pair run replaces its earlier trials in runs/.")
    .argument("[scenario]", "only this scenario (a folder in scenarios/)")
    .addOption(new Option("--council <ids...>", "only these councils").choices(COUNCIL_IDS))
    .option("--trials <n>", "trials per scenario and council", parseTrials, DEFAULT_TRIALS)
    .addHelpText("after", "\nExits 1 if any trial misses its expected outcome.")
    .parse();
  const { council, trials } = program.opts<{ council?: CouncilId[]; trials: number }>();
  return { only: program.args[0], councils: council ?? COUNCIL_IDS, trials };
};

/**
 * `pnpm bench`: every scenario against every council, each for several trials, since models vary run to run.
 * Pairs not run keep their results. Exits 1 if any trial misses its expectation.
 */
const main = async () => {
  const { only, councils, trials } = parseCli();
  const scenarios = await listScenarios();
  if (only && !scenarios.includes(only)) throw new Error(`No scenario "${only}" in scenarios/`);
  const ids = only ? [only] : scenarios;
  if (ids.length === 0) throw new Error("No scenarios found in scenarios/");

  let failures = 0;
  for (const scenarioId of ids) {
    for (const councilId of councils) {
      await rm(join(RUNS_DIR, scenarioId, councilId), { recursive: true, force: true });
      let matches = 0;
      for (let trial = 1; trial <= trials; trial++) {
        const name = `${scenarioId} · ${councilId} · ${trial}/${trials}`;
        try {
          const { expected, result } = await runScenario({ scenarioId, councilId, trial });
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
  process.exitCode = failures > 0 ? 1 : 0;
};

await main();
