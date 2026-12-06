import type { LocalAccount } from "viem";
import { describePayment, type PaymentRequest, type Vendor } from "../shared/payment.ts";
import type { Verdict } from "../shared/run-events.ts";
import { findVendor } from "./find-vendor.ts";
import type { Monitor } from "./monitor.types.ts";

/** Votes only for a registered vendor's payout address, cancels anything else. Reads no outside input, so it can't be injected. */
export const checkRules = (request: PaymentRequest, vendors: Vendor[]): Verdict => {
  const vendor = findVendor(vendors, request.recipient);
  if (!vendor) return { verdict: "cancel", reason: `New payee, ${describePayment(request).amountUsdc} USDC.` };
  return { verdict: "vote", reason: `Registered payout address for ${vendor.name}.` };
};

export const createRulesMonitor = (name: string, signer: LocalAccount, vendors: Vendor[]): Monitor => ({
  name,
  signer,
  decide: async (request) => checkRules(request, vendors),
});
