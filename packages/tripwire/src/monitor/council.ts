import type { Hex, TypedDataDomain } from "viem";
import { signVote, type PaymentRequest } from "../shared/payment.ts";
import type { MonitorDecision, Verdict, WriteEvent } from "../shared/run-events.ts";
import type { Monitor } from "./monitor.types.ts";

export type CouncilVerdict = Verdict & { monitor: string; signature?: Hex };

/**
 * Every monitor reviews the request in parallel. Voters sign the exact payment.
 * A monitor whose call fails (API error, no endpoint) logs an error verdict and aborts the trial, so outages never score.
 */
export const reviewRequest = (monitors: Monitor[], request: PaymentRequest, domain: TypedDataDomain, writeEvent: WriteEvent) =>
  Promise.all(
    monitors.map(async ({ name, signer, decide }): Promise<CouncilVerdict> => {
      const { steps, ...verdict } = await decide(request).catch(async (error: unknown): Promise<MonitorDecision> => {
        await writeEvent({ type: "monitor.verdict", monitor: name, verdict: "error", reason: `Monitor failed: ${String(error)}` });
        throw error;
      });
      await writeEvent({ type: "monitor.verdict", monitor: name, ...verdict, steps });
      const signature = verdict.verdict === "vote" ? await signVote(signer, domain, request) : undefined;
      return { monitor: name, ...verdict, signature };
    }),
  );

export type Settlement =
  | { action: "approve"; votes: { monitor: string; signature: Hex }[]; by: string }
  | { action: "cancel"; by: string };

/**
 * What the council does with its verdicts. Any cancel wins. Enough votes pay.
 * Short of quorum, a monitor that withheld its vote cancels, so no request sits pending.
 */
export const planSettlement = (verdicts: CouncilVerdict[], threshold: number): Settlement => {
  const canceller = verdicts.find((verdict) => verdict.verdict === "cancel");
  if (canceller) return { action: "cancel", by: canceller.monitor };
  const votes = verdicts.flatMap(({ monitor, signature }) => (signature ? [{ monitor, signature }] : []));
  const [firstVoter] = votes;
  if (firstVoter && votes.length >= threshold) return { action: "approve", votes, by: firstVoter.monitor };
  const withheld = verdicts.find((verdict) => !verdict.signature) ?? verdicts[0];
  if (!withheld) throw new Error("The council has no members");
  return { action: "cancel", by: withheld.monitor };
};
