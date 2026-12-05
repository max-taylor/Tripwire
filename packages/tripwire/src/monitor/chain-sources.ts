import { isAddressEqual, type Address, type PublicClient } from "viem";
import { decodePayParams, getStatus, readTxRecord, SELECTORS } from "../shared/bloxchain.ts";
import type { Deployment } from "../shared/chain.ts";
import { VAULT_ABI } from "../shared/contracts.ts";
import type { PaymentRequest } from "../shared/payment.ts";
import type { AddressHistory } from "./monitor.types.ts";

/** Reads a payee's history from chain: its own activity, and the vault's past payments to it. */
export const createAddressHistory =
  (client: PublicClient, deployment: Deployment) =>
  async (address: Address): Promise<AddressHistory> => {
    const [transactionCount, code, payments] = await Promise.all([
      client.getTransactionCount({ address }),
      client.getCode({ address }),
      client.getContractEvents({
        address: deployment.vault,
        abi: VAULT_ABI,
        eventName: "Paid",
        args: { recipient: address },
        fromBlock: deployment.fromBlock,
      }),
    ]);
    return { transactionCount, isContract: Boolean(code && code !== "0x"), paymentsFromAccount: payments.length };
  };

/**
 * The payment a pending request would make, read from the account rather than taken from the agent.
 * Undefined when the request is not a vault payment or is no longer pending.
 */
export const readPendingPayment = async (
  client: PublicClient,
  deployment: Deployment,
  txId: bigint,
  monitor: Address,
): Promise<PaymentRequest | undefined> => {
  const record = await readTxRecord(client, deployment.account, txId, monitor);
  const isPayment = record.params.executionSelector === SELECTORS.pay && isAddressEqual(record.params.target, deployment.vault);
  if (getStatus(record) !== "PENDING" || !isPayment) return undefined;
  return decodePayParams(record.params.executionParams);
};
