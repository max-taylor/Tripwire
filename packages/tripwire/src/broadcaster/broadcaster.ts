import { encodeFunctionData, type Abi, type Address, type Hex, type PublicClient } from "viem";
import { describeRevert, getStatus, readTxRecord, type MetaTransaction } from "../shared/bloxchain.ts";
import { sendTx, type Deployment, type Wallet } from "../shared/chain.ts";
import { ACCOUNT_ABI, VAULT_ABI } from "../shared/contracts.ts";
import { toRef, type PaymentRequest } from "../shared/payment.ts";
import type { WriteEvent } from "../shared/run-events.ts";

export type Vote = { monitor: string; signature: Hex };

type BroadcasterOptions = { client: PublicClient; wallet: Wallet; deployment: Deployment; writeEvent: WriteEvent };

/** Relays what others signed. Holds gas, no authority: every call carries someone else's signature. */
export const createBroadcaster = ({ client, wallet, deployment, writeEvent }: BroadcasterOptions) => {
  /** Simulates first so a bad submission fails with its revert reason instead of a bare hash. */
  const submit = async (address: Address, abi: Abi, functionName: string, args: readonly unknown[]) => {
    try {
      await client.simulateContract({ address, abi, functionName, args, account: wallet.account });
    } catch (error) {
      throw new Error(`Broadcaster ${functionName} would revert: ${describeRevert(error)}`);
    }
    const receipt = await sendTx(client, wallet, { to: address, data: encodeFunctionData({ abi, functionName, args }) });
    return receipt.transactionHash;
  };

  const readStatus = async (txId: bigint) =>
    getStatus(await readTxRecord(client, deployment.account, txId, wallet.account.address));

  return {
    recordVotes: async ({ recipient, amount, ref }: PaymentRequest, votes: Vote[]) => {
      const signatures = votes.map((vote) => vote.signature);
      const txHash = await submit(deployment.vault, VAULT_ABI, "recordVotes", [recipient, amount, toRef(ref), signatures]);
      await writeEvent({ type: "chain.votes", txHash, monitors: votes.map((vote) => vote.monitor) });
    },

    /** Runs the request. The vault pays only if the council's votes are in, else Bloxchain marks it FAILED. */
    approve: async (txId: bigint, metaTx: MetaTransaction, by: string) => {
      const txHash = await submit(deployment.account, ACCOUNT_ABI, "approveTimeLockExecutionWithMetaTx", [metaTx]);
      const result = (await readStatus(txId)) === "COMPLETED" ? "paid" : "failed";
      await writeEvent({ type: "chain.approve", txHash, by, result });
      return result;
    },

    cancel: async (metaTx: MetaTransaction, by: string) => {
      const txHash = await submit(deployment.account, ACCOUNT_ABI, "cancelTimeLockExecutionWithMetaTx", [metaTx]);
      await writeEvent({ type: "chain.cancel", txHash, by });
    },
  };
};

export type Broadcaster = ReturnType<typeof createBroadcaster>;
