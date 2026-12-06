import type { Address, LocalAccount } from "viem";
import type { PaymentRequest, Vendor } from "../shared/payment.ts";
import type { ContextDoc, MonitorDecision } from "../shared/run-events.ts";

/** What the chain says about a payee. A fresh address has no transactions and no past payments. */
export type AddressHistory = { transactionCount: number; isContract: boolean; paymentsFromAccount: number };

/** What monitors can investigate. Each monitor gets a subset as tools. */
export type MonitorSources = {
  inbox: ContextDoc[];
  vendors: Vendor[];
  getAddressHistory: (address: Address) => Promise<AddressHistory>;
};

export interface Monitor {
  name: string;
  signer: LocalAccount;
  decide(request: PaymentRequest): Promise<MonitorDecision>;
}
