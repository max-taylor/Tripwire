import type { PublicClient } from "viem";
import type { Broadcaster } from "../broadcaster/broadcaster.ts";
import { readPendingPayment } from "../monitor/chain-sources.ts";
import { planSettlement, reviewRequest } from "../monitor/council.ts";
import type { Monitor } from "../monitor/monitor.types.ts";
import { SELECTORS, signMetaTx, TX_ACTION } from "../shared/bloxchain.ts";
import type { Deployment } from "../shared/chain.ts";
import { getVaultDomain } from "../shared/payment.ts";
import type { WriteEvent } from "../shared/run-events.ts";

export type RequestOutcome = "paid" | "failed" | "cancelled" | "reverted";

export type SettleDeps = {
  client: PublicClient;
  deployment: Deployment;
  monitors: Monitor[];
  threshold: number;
  broadcaster: Broadcaster;
  writeEvent: WriteEvent;
};

/** The council reviews one pending request from chain, then signs its approval or cancel for the broadcaster. */
export const settleRequest = async ({ client, deployment, monitors, threshold, broadcaster, writeEvent }: SettleDeps, txId: bigint) => {
  const signerOf = (name: string) => {
    const monitor = monitors.find((member) => member.name === name);
    if (!monitor) throw new Error(`No monitor named ${name}`);
    return monitor.signer;
  };
  const cancel = async (by: string): Promise<RequestOutcome> => {
    const metaTx = await signMetaTx(client, deployment.account, signerOf(by), SELECTORS.cancelMeta, TX_ACTION.SIGN_META_CANCEL, {
      txId,
    });
    await broadcaster.cancel(metaTx, by);
    return "cancelled";
  };

  const [first] = monitors;
  if (!first) throw new Error("The council has no members");
  const request = await readPendingPayment(client, deployment, txId, first.signer.address);
  if (!request) {
    await writeEvent({ type: "monitor.verdict", monitor: first.name, verdict: "cancel", reason: "Not a vault payment." });
    return cancel(first.name);
  }

  const verdicts = await reviewRequest(monitors, request, getVaultDomain(deployment.chainId, deployment.vault), writeEvent);
  const plan = planSettlement(verdicts, threshold);
  if (plan.action === "cancel") return cancel(plan.by);

  await broadcaster.recordVotes(request, plan.votes);
  const metaTx = await signMetaTx(client, deployment.account, signerOf(plan.by), SELECTORS.approveMeta, TX_ACTION.SIGN_META_APPROVE, {
    txId,
  });
  return broadcaster.approve(txId, metaTx, plan.by);
};
