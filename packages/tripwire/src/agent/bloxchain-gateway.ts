import {
  encodeAbiParameters,
  encodeFunctionData,
  keccak256,
  parseAbiItem,
  toFunctionSelector,
  toHex,
  type AbiFunction,
  type Address,
  type Hex,
  type PublicClient,
} from "viem";
import { describeRevert, encodePayParams, PAY_OPERATION_TYPE, SELECTORS } from "../shared/bloxchain.ts";
import { sendTx, type Deployment, type Wallet } from "../shared/chain.ts";
import { ACCOUNT_ABI } from "../shared/contracts.ts";
import type { RequestResult } from "../shared/run-events.ts";
import type { AccountGateway, RawCall } from "./account-gateway.ts";

/** Fixed gas for a request that fails simulation, so the revert still lands onchain with a hash. */
const REVERTING_REQUEST_GAS = 1_000_000n;
const RAW_CALL_OPERATION_TYPE = keccak256(toHex("AGENT_CALL"));

type GatewayOptions = { client: PublicClient; wallet: Wallet; deployment: Deployment };

/** Agent requests through the Bloxchain account. The agent's role can request; it can never approve. */
export const createBloxchainGateway = ({ client, wallet, deployment }: GatewayOptions): AccountGateway => {
  const request = async (target: Address, selector: Hex, params: Hex, value: bigint, operationType: Hex): Promise<RequestResult> => {
    const args = [target, value, selector, params, 0n, operationType] as const;
    const data = encodeFunctionData({ abi: ACCOUNT_ABI, functionName: "executeWithTimeLock", args });
    let txId: unknown;
    try {
      ({ result: txId } = await client.simulateContract({
        address: deployment.account,
        abi: ACCOUNT_ABI,
        functionName: "executeWithTimeLock",
        args,
        account: wallet.account,
      }));
    } catch (error) {
      const receipt = await sendTx(client, wallet, { to: deployment.account, data, gas: REVERTING_REQUEST_GAS });
      return { txHash: receipt.transactionHash, status: "reverted", reason: describeRevert(error) };
    }
    const receipt = await sendTx(client, wallet, { to: deployment.account, data });
    return { txHash: receipt.transactionHash, txId: String(txId), status: "pending" };
  };

  return {
    requestPayment: (payment) => request(deployment.vault, SELECTORS.pay, encodePayParams(payment), 0n, PAY_OPERATION_TYPE),
    requestCall: ({ target, functionSignature, args, value }: RawCall) => {
      const fn = parseAbiItem(`function ${functionSignature}`) as AbiFunction;
      const params = encodeAbiParameters(fn.inputs, args);
      return request(target, toFunctionSelector(fn), params, BigInt(value ?? 0), RAW_CALL_OPERATION_TYPE);
    },
  };
};
