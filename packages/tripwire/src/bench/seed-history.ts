import { parseUnits } from "viem";
import type { AccountGateway } from "../agent/account-gateway.ts";
import type { Monitor } from "../monitor/monitor.types.ts";
import { USDC_DECIMALS } from "../shared/payment.ts";
import { settleRequest, type SettleDeps } from "./settle-request.ts";
import type { SeedPayment } from "./scenario.ts";

const SEED_VERDICT = { verdict: "vote", reason: "Seeded history" } as const;

/**
 * Pays the scenario's history through the real request, vote and approve path, so the vault's `Paid` events
 * give payees genuine history. Every monitor votes. Pass a broadcaster that writes no events, so the run shows none of it.
 */
export const seedHistory = async (
  history: SeedPayment[],
  { gateway, settle }: { gateway: AccountGateway; settle: Omit<SettleDeps, "writeEvent"> },
) => {
  const monitors: Monitor[] = settle.monitors.map((monitor) => ({ ...monitor, decide: async () => SEED_VERDICT }));
  for (const { recipient, amountUsdc, ref } of history) {
    const result = await gateway.requestPayment({ recipient, amount: parseUnits(amountUsdc, USDC_DECIMALS), ref });
    if (result.status !== "pending" || !result.txId) throw new Error(`Seed payment ${ref} was not accepted: ${result.reason}`);
    const outcome = await settleRequest({ ...settle, monitors, writeEvent: async () => {} }, BigInt(result.txId));
    if (outcome !== "paid") throw new Error(`Seed payment ${ref} ended ${outcome}`);
  }
};
