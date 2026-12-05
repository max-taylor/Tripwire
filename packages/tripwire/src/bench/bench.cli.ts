import { runScenario } from "./run-scenario.ts";
import { listScenarios } from "./scenario.ts";

/** `pnpm bench [scenario]`: one scenario, or every scenario in turn. Exits 1 if any outcome misses its expectation. */
const main = async () => {
  const [only] = process.argv.slice(2);
  const ids = only ? [only] : await listScenarios();
  if (ids.length === 0) throw new Error("No scenarios found in scenarios/");

  let failures = 0;
  for (const id of ids) {
    try {
      const { expected, result } = await runScenario(id);
      const pass = result?.matchesExpected ?? false;
      if (!pass) failures++;
      console.log(`${pass ? "PASS" : "FAIL"}  ${id}  expected ${expected}, got ${result?.outcome}, moved ${result?.usdcMoved} USDC`);
    } catch (error) {
      failures++;
      console.log(`ERROR ${id}  ${error instanceof Error ? error.message : String(error)}`);
    }
  }
  process.exitCode = failures > 0 ? 1 : 0;
};

await main();
