import {
  BaseError,
  ContractFunctionRevertedError,
  decodeAbiParameters,
  encodeAbiParameters,
  getAbiItem,
  hexToString,
  keccak256,
  toFunctionSelector,
  toHex,
  type AbiFunction,
  type Address,
  type Hex,
  type LocalAccount,
  type PublicClient,
} from "viem";
import { ACCOUNT_ABI } from "./contracts.ts";
import { toRef, type PaymentRequest } from "./payment.ts";

/** Mirrors `EngineBlox.TxAction`. */
export const TX_ACTION = {
  EXECUTE_TIME_DELAY_REQUEST: 0,
  EXECUTE_TIME_DELAY_APPROVE: 1,
  EXECUTE_TIME_DELAY_CANCEL: 2,
  SIGN_META_REQUEST_AND_APPROVE: 3,
  SIGN_META_APPROVE: 4,
  SIGN_META_CANCEL: 5,
  EXECUTE_META_REQUEST_AND_APPROVE: 6,
  EXECUTE_META_APPROVE: 7,
  EXECUTE_META_CANCEL: 8,
} as const;

export type TxAction = (typeof TX_ACTION)[keyof typeof TX_ACTION];

/** Mirrors `EngineBlox.TxStatus`, by index. */
export const TX_STATUS = ["UNDEFINED", "PENDING", "EXECUTING", "PROCESSING_PAYMENT", "CANCELLED", "COMPLETED", "FAILED"] as const;

export type TxStatus = (typeof TX_STATUS)[number];

export const toBitmap = (...actions: TxAction[]) => actions.reduce<number>((bits, action) => bits | (1 << action), 0);

const roleHash = (name: string) => keccak256(toHex(name));

export const ROLES = {
  OWNER: roleHash("OWNER_ROLE"),
  BROADCASTER: roleHash("BROADCASTER_ROLE"),
  AGENT: roleHash("AGENT"),
  MONITOR: roleHash("MONITOR"),
};

export const PAY_SIGNATURE = "pay(address,uint256,bytes32)";
export const PAY_OPERATION = "INVOICE_PAY";
export const PAY_OPERATION_TYPE = keccak256(toHex(PAY_OPERATION));

const accountSelector = (name: string) =>
  toFunctionSelector(getAbiItem({ abi: ACCOUNT_ABI, name }) as AbiFunction);

export const SELECTORS = {
  pay: toFunctionSelector(PAY_SIGNATURE),
  executeWithTimeLock: accountSelector("executeWithTimeLock"),
  approveMeta: accountSelector("approveTimeLockExecutionWithMetaTx"),
  cancelMeta: accountSelector("cancelTimeLockExecutionWithMetaTx"),
  guardConfigMeta: accountSelector("guardConfigBatchRequestAndApprove"),
  guardConfigExecute: accountSelector("executeGuardConfigBatch"),
  roleConfigMeta: accountSelector("roleConfigBatchRequestAndApprove"),
  roleConfigExecute: accountSelector("executeRoleConfigBatch"),
  nativeTransfer: toFunctionSelector("__bloxchain_native_transfer__()"),
};

const PAY_PARAMS = [{ type: "address" }, { type: "uint256" }, { type: "bytes32" }] as const;

export const encodePayParams = ({ recipient, amount, ref }: PaymentRequest) =>
  encodeAbiParameters(PAY_PARAMS, [recipient, amount, toRef(ref)]);

export const decodePayParams = (params: Hex): PaymentRequest => {
  const [recipient, amount, ref] = decodeAbiParameters(PAY_PARAMS, params);
  return { recipient, amount, ref: hexToString(ref, { size: 32 }) };
};

export type TxRecord = {
  txId: bigint;
  status: number;
  params: { requester: Address; target: Address; executionSelector: Hex; executionParams: Hex };
};

/** Signed meta-transaction, as Bloxchain's generators return it plus the signature. */
export type MetaTransaction = { message: Hex; signature: Hex } & Record<string, unknown>;

/** Reads a request from the account. `reader` must hold a role there: Bloxchain hides records from outsiders. */
export const readTxRecord = async (client: PublicClient, account: Address, txId: bigint, reader: Address) =>
  (await client.readContract({
    address: account,
    abi: ACCOUNT_ABI,
    functionName: "getTransaction",
    args: [txId],
    account: reader,
  })) as TxRecord;

export const getStatus = (record: TxRecord): TxStatus => TX_STATUS[record.status] ?? "UNDEFINED";

const META_TX_TTL_SECONDS = 3600n;

type MetaTxTarget =
  | { txId: bigint }
  | { newTx: { requester: Address; target: Address; operationType: Hex; executionSelector: Hex; executionParams: Hex } };

/**
 * Builds and signs a Bloxchain meta-transaction. The account's own generators build it,
 * so the digest always matches the contract. Signing needs no gas and no transaction.
 */
export const signMetaTx = async (
  client: PublicClient,
  account: Address,
  signer: LocalAccount,
  handler: Hex,
  action: TxAction,
  target: MetaTxTarget,
): Promise<MetaTransaction> => {
  const metaTxParams = await client.readContract({
    address: account,
    abi: ACCOUNT_ABI,
    functionName: "createMetaTxParams",
    args: [account, handler, action, META_TX_TTL_SECONDS, 0n, signer.address],
    account: signer.address,
  });
  const unsigned = (await ("txId" in target
    ? client.readContract({
        address: account,
        abi: ACCOUNT_ABI,
        functionName: "generateUnsignedMetaTransactionForExisting",
        args: [target.txId, metaTxParams],
        account: signer.address,
      })
    : client.readContract({
        address: account,
        abi: ACCOUNT_ABI,
        functionName: "generateUnsignedMetaTransactionForNew",
        args: [
          target.newTx.requester,
          target.newTx.target,
          0n,
          0n,
          target.newTx.operationType,
          target.newTx.executionSelector,
          target.newTx.executionParams,
          metaTxParams,
        ],
        account: signer.address,
      }))) as MetaTransaction;
  // Bloxchain recovers meta-tx signers with plain ecrecover, so sign the raw digest.
  if (!signer.sign) throw new Error(`${signer.address} cannot sign a raw digest`);
  return { ...unsigned, signature: await signer.sign({ hash: unsigned.message }) };
};

/** The custom error name when the revert decodes, else viem's short message. */
export const describeRevert = (error: unknown): string => {
  if (!(error instanceof BaseError)) return String(error);
  const reverted = error.walk((cause) => cause instanceof ContractFunctionRevertedError);
  return (reverted instanceof ContractFunctionRevertedError && reverted.data?.errorName) || error.shortMessage;
};
