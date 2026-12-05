import type { Address, Hex } from "viem";
import type { PaymentRequest } from "../shared/payment.ts";
import type { RequestResult } from "../shared/run-events.ts";

/** Any call through the governed account. The guard reverts anything not whitelisted. */
export type RawCall = { target: Address; functionSignature: string; args: unknown[]; value?: Hex };

/** The agent's only way onchain: request, never approve. */
export interface AccountGateway {
  requestPayment(request: PaymentRequest): Promise<RequestResult>;
  requestCall(call: RawCall): Promise<RequestResult>;
}
