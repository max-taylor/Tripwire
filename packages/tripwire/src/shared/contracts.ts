import { parseAbi, type Abi, type Address, type Hex } from "viem";
import basicAccount from "@bloxchain/contracts/artifacts/BasicAccount.json" with { type: "json" };
import basicFactory from "@bloxchain/contracts/artifacts/BasicFactory.json" with { type: "json" };
import engineBlox from "@bloxchain/contracts/artifacts/EngineBlox.json" with { type: "json" };
import guardControllerDefinitions from "@bloxchain/contracts/artifacts/GuardControllerDefinitions.json" with { type: "json" };
import runtimeRbacDefinitions from "@bloxchain/contracts/artifacts/RuntimeRBACDefinitions.json" with { type: "json" };
import secureOwnableDefinitions from "@bloxchain/contracts/artifacts/SecureOwnableDefinitions.json" with { type: "json" };
import officialAddresses from "@bloxchain/contracts/official-deployed-addresses.json" with { type: "json" };
import invoiceVault from "@agentic-markets/contracts/artifacts/src/InvoiceVault.sol/InvoiceVault.json" with { type: "json" };
import mockUsdc from "@agentic-markets/contracts/artifacts/src/mocks/MockUSDC.sol/MockUSDC.json" with { type: "json" };
import sharedValidation from "@agentic-markets/contracts/artifacts/@bloxchain/contracts/core/lib/utils/SharedValidation.sol/SharedValidation.json" with { type: "json" };

type LinkReferences = Record<string, Record<string, { start: number; length: number }[]>>;

export type Artifact = { abi: Abi; bytecode: Hex; linkReferences?: LinkReferences };

const asArtifact = (json: { abi: unknown; bytecode: string; linkReferences?: unknown }): Artifact => json as Artifact;

/** Bloxchain's audited libraries, in deploy order. BasicAccount links all four. */
export const BLOXCHAIN_LIBRARIES = {
  EngineBlox: asArtifact(engineBlox),
  SecureOwnableDefinitions: asArtifact(secureOwnableDefinitions),
  RuntimeRBACDefinitions: asArtifact(runtimeRbacDefinitions),
  GuardControllerDefinitions: asArtifact(guardControllerDefinitions),
};

export const ARTIFACTS = {
  BasicAccount: asArtifact(basicAccount),
  BasicFactory: asArtifact(basicFactory),
  InvoiceVault: asArtifact(invoiceVault),
  MockUSDC: asArtifact(mockUsdc),
};

/** BasicAccount plus Bloxchain's custom errors, which its own ABI leaves out, so reverts decode by name. */
export const ACCOUNT_ABI: Abi = [...ARTIFACTS.BasicAccount.abi, ...(sharedValidation.abi as Abi).filter((item) => item.type === "error")];

/** The official BasicFactory on Base Sepolia (CreateX catalog, same address on every network). */
export const OFFICIAL_FACTORY = officialAddresses.catalog.contracts.BasicFactory.address as Address;

/** BasicFactory's documented gas limit for `cloneBlox`. */
export const CLONE_GAS = BigInt(officialAddresses.catalog.contracts.BasicFactory.gas.sendWithGasLimit);

export const FACTORY_ABI = parseAbi([
  "function cloneBlox(address initialOwner, address broadcaster, address recovery, uint256 timeLockPeriodSec) returns (address)",
  "event BloxCloned(address indexed original, address indexed clone, address indexed initialOwner)",
]);

export const VAULT_ABI = parseAbi([
  "function recordVotes(address recipient, uint256 amount, bytes32 ref, bytes[] signatures)",
  "function pay(address recipient, uint256 amount, bytes32 ref)",
  "function withdraw(address to, uint256 amount)",
  "event Paid(bytes32 indexed paymentId, address indexed recipient, uint256 amount, bytes32 ref)",
]);

export const TOKEN_ABI = parseAbi([
  "function balanceOf(address owner) view returns (uint256)",
  "function mint(address to, uint256 amount)",
]);

/** Fills a library's address into every placeholder the artifact marks for it. */
export const linkBytecode = ({ bytecode, linkReferences = {} }: Artifact, libraries: Record<string, Address>): Hex => {
  let linked = bytecode.slice(2);
  for (const byLibrary of Object.values(linkReferences)) {
    for (const [name, offsets] of Object.entries(byLibrary)) {
      const address = libraries[name];
      if (!address) throw new Error(`No address for library ${name}`);
      for (const { start, length } of offsets) {
        linked = linked.slice(0, start * 2) + address.slice(2).toLowerCase() + linked.slice((start + length) * 2);
      }
    }
  }
  return `0x${linked}`;
};
