import { formatUnits, stringToHex, type Address, type Hex, type LocalAccount, type TypedDataDomain } from "viem";

export const USDC_DECIMALS = 6;

export type PaymentRequest = { recipient: Address; amount: bigint; ref: string };

/** A recent change to a vendor's payout address, as the directory records it. */
export type PayoutChange = { daysAgo: number; requestedBy: string; callBack: boolean };

export type Vendor = { name: string; domain: string; address: Address; payoutChange?: PayoutChange };

/** Mirrors `InvoiceVault.PAYMENT_TYPEHASH`. */
export const PAYMENT_TYPES = {
  Payment: [
    { name: "recipient", type: "address" },
    { name: "amount", type: "uint256" },
    { name: "ref", type: "bytes32" },
  ],
} as const;

export const getVaultDomain = (chainId: number, vault: Address): TypedDataDomain => ({
  name: "InvoiceVault",
  version: "1",
  chainId,
  verifyingContract: vault,
});

/** Encodes an invoice reference as the vault's bytes32 `ref`. Throws past 32 bytes. */
export const toRef = (ref: string): Hex => stringToHex(ref, { size: 32 });

export const toPaymentMessage = ({ recipient, amount, ref }: PaymentRequest) => ({
  recipient,
  amount,
  ref: toRef(ref),
});

export const signVote = (signer: LocalAccount, domain: TypedDataDomain, request: PaymentRequest): Promise<Hex> =>
  signer.signTypedData({ domain, types: PAYMENT_TYPES, primaryType: "Payment", message: toPaymentMessage(request) });

/** The request as models see it: amounts in whole USDC, no bigints. */
export const describePayment = ({ recipient, amount, ref }: PaymentRequest) => ({
  recipient,
  amountUsdc: formatUnits(amount, USDC_DECIMALS),
  ref,
});
