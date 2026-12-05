import type { Address, LocalAccount } from "viem";
import type { PaymentRequest, Vendor } from "../shared/payment.js";
import type { ContextDoc, Verdict } from "../shared/run-events.js";

export type AddressHistory = { firstSeen: string | null; paymentsFromAccount: number };

/** What monitors can investigate. Each monitor gets a subset as tools. */
export type MonitorSources = {
  inbox: ContextDoc[];
  vendors: Vendor[];
  getAddressHistory: (address: Address) => Promise<AddressHistory>;
};

export interface Monitor {
  name: string;
  signer: LocalAccount;
  decide(request: PaymentRequest): Promise<Verdict>;
}
