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

/** Fixed council: three monitors, two votes to pay. Changing it is an extension (see README). */
export const MONITOR_COUNT = 3;
export const THRESHOLD = 2n;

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

/** One key per actor, derived from one mnemonic. Each module is handed only its own. */
export type ActorKeys = {
  owner: LocalAccount;
  recovery: LocalAccount;
  broadcaster: LocalAccount;
  agent: LocalAccount;
  monitors: LocalAccount[];
};

export const getActorKeys = (network: Network): ActorKeys => {
  const mnemonic = process.env.TRIPWIRE_MNEMONIC ?? (network.local ? LOCAL_MNEMONIC : undefined);
  if (!mnemonic) throw new Error("TRIPWIRE_MNEMONIC is not set");
  const at = (addressIndex: number) => mnemonicToAccount(mnemonic, { addressIndex });
  return {
    owner: at(0),
    recovery: at(1),
    broadcaster: at(2),
    agent: at(3),
    monitors: Array.from({ length: MONITOR_COUNT }, (_, index) => at(4 + index)),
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

/** Saved beside the run so human scripts can act on the same contracts later. */
export const saveDeployment = (runDir: string, deployment: Deployment) =>
  writeFile(join(runDir, DEPLOYMENT_FILE), `${JSON.stringify({ ...deployment, fromBlock: String(deployment.fromBlock) }, null, 2)}\n`);

export const loadDeployment = async (runDir: string): Promise<Deployment> => {
  const saved = JSON.parse(await readFile(join(runDir, DEPLOYMENT_FILE), "utf8")) as Deployment & { fromBlock: string };
  return { ...saved, fromBlock: BigInt(saved.fromBlock) };
};
