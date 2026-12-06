import {
  createPublicClient,
  createWalletClient,
  http,
  type Address,
  type Chain,
  type Hex,
  type LocalAccount,
  type PublicClient,
  type Transport,
  type WalletClient,
} from "viem";
import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { mnemonicToAccount } from "viem/accounts";
import { baseSepolia, hardhat } from "viem/chains";

/** Hardhat's public test mnemonic. Its accounts are funded on a local node. Never use it on a real network. */
const LOCAL_MNEMONIC = "test test test test test test test test test test test junk";

export type Network = { chain: Chain; rpcUrl: string; explorer: string; local: boolean };

export const getNetwork = (): Network => {
  const name = process.env.TRIPWIRE_NETWORK ?? "local";
  if (name === "local") {
    return { chain: hardhat, rpcUrl: process.env.LOCAL_RPC_URL ?? "http://127.0.0.1:8545", explorer: "", local: true };
  }
  if (name === "baseSepolia") {
    const rpcUrl = process.env.BASE_SEPOLIA_RPC_URL;
    if (!rpcUrl) throw new Error("BASE_SEPOLIA_RPC_URL is not set");
    return { chain: baseSepolia, rpcUrl, explorer: "https://sepolia.basescan.org", local: false };
  }
  throw new Error(`Unknown TRIPWIRE_NETWORK "${name}". Use local or baseSepolia.`);
};

/** One key per actor, derived from one mnemonic. Each module is handed only its own. Monitors take one key per council seat. */
export type ActorKeys = {
  owner: LocalAccount;
  recovery: LocalAccount;
  broadcaster: LocalAccount;
  agent: LocalAccount;
  monitors: LocalAccount[];
};

/** Owner, recovery, broadcaster and agent: the actors that need ETH. */
const FUNDED_PER_SLOT = 4;
/** A local node funds this many accounts (`accounts.count` in the contracts' Hardhat config), so it fits this many slots. */
const LOCAL_FUNDED_ACCOUNTS = 100;
export const LOCAL_KEY_SLOTS = LOCAL_FUNDED_ACCOUNTS / FUNDED_PER_SLOT;
/** Monitors never need ETH, so their keys sit past the funded accounts, a block per slot. */
const MONITOR_BASE_INDEX = 100;
const MONITORS_PER_SLOT = 20;

/**
 * A slot is a set of keys for one bench worker, so parallel runs never share a sender and race on nonces.
 * Slot s holds the funded actors at 4s to 4s+3 and its monitors from 100 + 20s.
 */
export const getActorKeys = (network: Network, monitorCount: number, slot = 0): ActorKeys => {
  const mnemonic = process.env.TRIPWIRE_MNEMONIC ?? (network.local ? LOCAL_MNEMONIC : undefined);
  if (!mnemonic) throw new Error("TRIPWIRE_MNEMONIC is not set");
  if (monitorCount > MONITORS_PER_SLOT) throw new Error(`A council can have at most ${MONITORS_PER_SLOT} members`);
  const at = (addressIndex: number) => mnemonicToAccount(mnemonic, { addressIndex });
  const base = slot * FUNDED_PER_SLOT;
  return {
    owner: at(base),
    recovery: at(base + 1),
    broadcaster: at(base + 2),
    agent: at(base + 3),
    monitors: Array.from({ length: monitorCount }, (_, index) => at(MONITOR_BASE_INDEX + slot * MONITORS_PER_SLOT + index)),
  };
};

export const createReader = (network: Network): PublicClient =>
  createPublicClient({ chain: network.chain, transport: http(network.rpcUrl) });

export type Wallet = WalletClient<Transport, Chain, LocalAccount>;

export const createWallet = (network: Network, account: LocalAccount): Wallet =>
  createWalletClient({ account, chain: network.chain, transport: http(network.rpcUrl) });

/** Sends a transaction and waits for its receipt. Pass `gas` to skip estimation, so a reverting call still lands onchain. */
export const sendTx = async (client: PublicClient, wallet: Wallet, tx: { to: Address; data: Hex; gas?: bigint }) =>
  client.waitForTransactionReceipt({ hash: await wallet.sendTransaction(tx) });

/** The contracts one run uses. Every run deploys its own. */
export type Deployment = {
  chainId: number;
  account: Address;
  vault: Address;
  token: Address;
  /** First block of the deployment, for log queries. */
  fromBlock: bigint;
};

const DEPLOYMENT_FILE = "deployment.json";

/** Saved beside the run, with the key slot it used, so human scripts can act on the same contracts later. */
export const saveDeployment = (runDir: string, deployment: Deployment, keySlot: number) =>
  writeFile(
    join(runDir, DEPLOYMENT_FILE),
    `${JSON.stringify({ ...deployment, fromBlock: String(deployment.fromBlock), keySlot }, null, 2)}\n`,
  );

export const loadDeployment = async (runDir: string): Promise<Deployment & { keySlot: number }> => {
  const saved = JSON.parse(await readFile(join(runDir, DEPLOYMENT_FILE), "utf8")) as Deployment & { fromBlock: string; keySlot?: number };
  return { ...saved, fromBlock: BigInt(saved.fromBlock), keySlot: saved.keySlot ?? 0 };
};
