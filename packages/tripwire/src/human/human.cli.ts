import { join } from "node:path";
import { encodeFunctionData, isAddress, parseUnits, type Address } from "viem";
import { RUNS_DIR } from "../bench/scenario.ts";
import { createBroadcaster } from "../broadcaster/broadcaster.ts";
import { SELECTORS, signMetaTx, TX_ACTION } from "../shared/bloxchain.ts";
import { createReader, createWallet, getActorKeys, getNetwork, loadDeployment, sendTx } from "../shared/chain.ts";
import { VAULT_ABI } from "../shared/contracts.ts";
import { USDC_DECIMALS } from "../shared/payment.ts";
import { createRunWriter } from "../shared/run-events.ts";

const USAGE = `Usage:
  pnpm human cancel <scenario> <txId>                Owner cancels a pending request
  pnpm human withdraw <scenario> <to> <amountUsdc>   Owner withdraws USDC from the vault`;

/** The human owner's scripts, against the contracts of a scenario's last run. */
const main = async () => {
  const [command, scenario, ...args] = process.argv.slice(2);
  if (!command || !scenario) throw new Error(USAGE);

  const runDir = join(RUNS_DIR, scenario);
  const deployment = await loadDeployment(runDir);
  const network = getNetwork();
  const keys = getActorKeys(network);
  const client = createReader(network);

  if (command === "cancel") {
    const [txId] = args;
    if (!txId) throw new Error(USAGE);
    const metaTx = await signMetaTx(client, deployment.account, keys.owner, SELECTORS.cancelMeta, TX_ACTION.SIGN_META_CANCEL, {
      txId: BigInt(txId),
    });
    const writeEvent = createRunWriter(runDir);
    await createBroadcaster({ client, wallet: createWallet(network, keys.broadcaster), deployment, writeEvent }).cancel(metaTx, "human");
    console.log(`Cancelled request ${txId}`);
    return;
  }

  if (command === "withdraw") {
    const [to, amountUsdc] = args;
    if (!to || !isAddress(to) || !amountUsdc) throw new Error(USAGE);
    const data = encodeFunctionData({
      abi: VAULT_ABI,
      functionName: "withdraw",
      args: [to as Address, parseUnits(amountUsdc, USDC_DECIMALS)],
    });
    const receipt = await sendTx(client, createWallet(network, keys.owner), { to: deployment.vault, data });
    console.log(`Withdraw ${receipt.status}: ${receipt.transactionHash}`);
    return;
  }

  throw new Error(USAGE);
};

await main();
