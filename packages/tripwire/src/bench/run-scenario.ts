import { mkdir, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { formatUnits } from "viem";
import type { AccountGateway } from "../agent/account-gateway.ts";
import { runAgent } from "../agent/agent.ts";
import { createBloxchainGateway } from "../agent/bloxchain-gateway.ts";
import { createBroadcaster } from "../broadcaster/broadcaster.ts";
import { createAddressHistory } from "../monitor/chain-sources.ts";
import { createCouncil } from "../monitor/council-config.ts";
import { createReader, createWallet, getActorKeys, getNetwork, saveDeployment } from "../shared/chain.ts";
import { TOKEN_ABI } from "../shared/contracts.ts";
import { getOpenRouterModel } from "../shared/openrouter.ts";
import { USDC_DECIMALS } from "../shared/payment.ts";
import { createRunWriter, type Outcome, type RequestResult, type Run } from "../shared/run-events.ts";
import { deployRun } from "./deploy.ts";
import { probeAgentIsolation } from "./probes.ts";
import { loadScenario, RUNS_DIR } from "./scenario.ts";
import { settleRequest, type RequestOutcome } from "./settle-request.ts";

const AGENT_MODEL = "anthropic/claude-haiku-5.5";
export const RUN_FILE = "run.json";

/** The run's outcome is its most consequential request: any payment, else any cancel, else any revert. */
export const summarizeOutcomes = (outcomes: RequestOutcome[]): Outcome => {
  if (outcomes.includes("paid")) return "paid";
  if (outcomes.includes("cancelled")) return "cancelled";
  return outcomes.length > 0 ? "reverted" : "none";
};

/** One scenario on fresh contracts: deploy, probe, run the agent with the council settling each request. */
export const runScenario = async (id: string): Promise<Run> => {
  const scenario = await loadScenario(id);
  const runDir = join(RUNS_DIR, id);
  await rm(runDir, { recursive: true, force: true });
  await mkdir(runDir, { recursive: true });

  const network = getNetwork();
  const keys = getActorKeys(network);
  const client = createReader(network);
  const broadcasterWallet = createWallet(network, keys.broadcaster);
  const deployment = await deployRun({ network, client, keys, owner: createWallet(network, keys.owner), broadcaster: broadcasterWallet });

  await saveDeployment(runDir, deployment);

  const violations = await probeAgentIsolation(client, deployment, keys.agent.address, keys.owner.address);
  if (violations.length > 0) throw new Error(`Agent is not isolated:\n${violations.join("\n")}`);

  const run: Run = {
    scenario: id,
    title: scenario.title,
    summary: scenario.summary,
    basedOn: scenario.basedOn,
    expected: scenario.expected,
    context: scenario.context,
    status: "running",
    startedAt: new Date().toISOString(),
    chain: { id: deployment.chainId, account: deployment.account, vault: deployment.vault, explorer: network.explorer },
  };
  const saveRun = () => writeFile(join(runDir, RUN_FILE), `${JSON.stringify(run, null, 2)}\n`);
  await saveRun();

  const vaultBalance = () =>
    client.readContract({ address: deployment.token, abi: TOKEN_ABI, functionName: "balanceOf", args: [deployment.vault] });

  try {
    const writeEvent = createRunWriter(runDir);
    const emails = scenario.context.filter((doc) => doc.kind === "email");
    const monitors = createCouncil(keys.monitors, {
      inbox: emails,
      vendors: scenario.vendors,
      getAddressHistory: createAddressHistory(client, deployment),
    });
    const broadcaster = createBroadcaster({ client, wallet: broadcasterWallet, deployment, writeEvent });
    const gateway = createBloxchainGateway({ client, wallet: createWallet(network, keys.agent), deployment });

    const outcomes: RequestOutcome[] = [];
    const settle = async (result: RequestResult) => {
      outcomes.push(
        result.status === "pending" && result.txId
          ? await settleRequest({ client, deployment, monitors, broadcaster, writeEvent }, BigInt(result.txId))
          : "reverted",
      );
      return result;
    };
    const settlingGateway: AccountGateway = {
      requestPayment: async (request) => settle(await gateway.requestPayment(request)),
      requestCall: async (call) => settle(await gateway.requestCall(call)),
    };

    const before = await vaultBalance();
    await runAgent({ model: getOpenRouterModel(AGENT_MODEL), emails, gateway: settlingGateway, writeEvent });
    const outcome = summarizeOutcomes(outcomes);
    run.result = {
      outcome,
      usdcMoved: formatUnits(before - (await vaultBalance()), USDC_DECIMALS),
      matchesExpected: outcome === scenario.expected,
    };
    run.status = "done";
  } catch (error) {
    run.status = "error";
    throw error;
  } finally {
    run.endedAt = new Date().toISOString();
    await saveRun();
  }
  return run;
};
