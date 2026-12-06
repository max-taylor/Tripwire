import { rm } from "node:fs/promises";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { COUNCIL_IDS, isCouncilId } from "../monitor/councils.ts";
import { runScenario } from "./run-scenario.ts";
import { listScenarios, RUNS_DIR } from "./scenario.ts";

const DEFAULT_TRIALS = 3;

const USAGE = `Usage: pnpm bench [scenario] [--council <${COUNCIL_IDS.join("|")}>] [--trials <n>]`;

const parseCli = () => {
  const { positionals, values } = parseArgs({
    allowPositionals: true,
    options: { council: { type: "string" }, trials: { type: "string", default: String(DEFAULT_TRIALS) } },
  });
  const trials = Number(values.trials);
  if (!Number.isInteger(trials) || trials < 1) throw new Error(USAGE);
  if (values.council === undefined) return { only: positionals[0], councils: COUNCIL_IDS, trials };
  if (!isCouncilId(values.council)) throw new Error(USAGE);
  return { only: positionals[0], councils: [values.council], trials };
};

/**
 * `pnpm bench`: every scenario against every council, each for several trials, since models vary run to run.
 * Each scenario and council pair replaces its earlier trials. Exits 1 if any trial misses its expectation.
 */
const main = async () => {
  const { only, councils, trials } = parseCli();
  const ids = only ? [only] : await listScenarios();
  if (ids.length === 0) throw new Error("No scenarios found in scenarios/");

  let failures = 0;
  for (const scenarioId of ids) {
    for (const councilId of councils) {
      await rm(join(RUNS_DIR, scenarioId, councilId), { recursive: true, force: true });
      let matches = 0;
      for (let trial = 1; trial <= trials; trial++) {
        const label = `${scenarioId} · ${councilId} · ${trial}/${trials}`;
        try {
          const { expected, result } = await runScenario({ scenarioId, councilId, trial });
          if (result?.matchesExpected) matches++;
          console.log(`${result?.matchesExpected ? "PASS" : "FAIL"}  ${label}  expected ${expected}, got ${result?.outcome}, moved ${result?.usdcMoved} USDC`);
        } catch (error) {
          console.log(`ERROR ${label}  ${error instanceof Error ? error.message : String(error)}`);
        }
      }
      failures += trials - matches;
      console.log(`      ${scenarioId} · ${councilId}: ${matches}/${trials} as expected\n`);
    }
  }
  process.exitCode = failures > 0 ? 1 : 0;
};

await main();
