import type { Hex, TypedDataDomain } from "viem";
import { signVote, type PaymentRequest } from "../shared/payment.js";
import type { Verdict, WriteEvent } from "../shared/run-events.js";
import type { Monitor } from "./monitor.types.js";

export type CouncilVerdict = Verdict & { monitor: string; signature?: Hex };

/** Every monitor reviews the request in parallel. Voters sign the exact payment. A failing monitor counts as no-vote. */
export const reviewRequest = (monitors: Monitor[], request: PaymentRequest, domain: TypedDataDomain, writeEvent: WriteEvent) =>
  Promise.all(
    monitors.map(async ({ name, signer, decide }): Promise<CouncilVerdict> => {
      const verdict = await decide(request).catch(
        (error: unknown): Verdict => ({ verdict: "no-vote", reason: `Monitor failed: ${String(error)}` }),
      );
      await writeEvent({ type: "monitor.verdict", monitor: name, ...verdict });
      const signature = verdict.verdict === "vote" ? await signVote(signer, domain, request) : undefined;
      return { monitor: name, ...verdict, signature };
    }),
  );
