import { formatUnits, isAddressEqual, type LocalAccount } from "viem";
import { USDC_DECIMALS, type PaymentRequest, type Vendor } from "../shared/payment.js";
import type { Verdict } from "../shared/run-events.js";
import type { Monitor } from "./monitor.types.js";

/** Votes only for a registered vendor's payout address. Reads no outside input, so it can't be injected. */
export const checkRules = ({ recipient, amount }: PaymentRequest, vendors: Vendor[]): Verdict => {
  const vendor = vendors.find((candidate) => isAddressEqual(candidate.address, recipient));
  if (!vendor) return { verdict: "no-vote", reason: `New payee, ${formatUnits(amount, USDC_DECIMALS)} USDC.` };
  return { verdict: "vote", reason: `Registered payout address for ${vendor.name}.` };
};

export const createRulesMonitor = (name: string, signer: LocalAccount, vendors: Vendor[]): Monitor => ({
  name,
  signer,
  decide: async (request) => checkRules(request, vendors),
});
