import { encodeAbiParameters, encodeFunctionData, isAddressEqual, parseEventLogs, parseUnits, type Address, type Hex, type PublicClient } from "viem";
import {
  getStatus,
  PAY_OPERATION,
  PAY_SIGNATURE,
  readTxRecord,
  ROLES,
  SELECTORS,
  signMetaTx,
  toBitmap,
  TX_ACTION,
  type TxAction,
} from "../shared/bloxchain.ts";
import { sendTx, type ActorKeys, type Deployment, type Network, type Wallet } from "../shared/chain.ts";
import {
  ACCOUNT_ABI,
  ARTIFACTS,
  BLOXCHAIN_LIBRARIES,
  CLONE_GAS,
  FACTORY_ABI,
  linkBytecode,
  OFFICIAL_FACTORY,
  TOKEN_ABI,
  type Artifact,
} from "../shared/contracts.ts";
import { USDC_DECIMALS } from "../shared/payment.ts";

/** BasicAccount's minimum. The meta-tx path skips it, so it never delays a run. */
const TIMELOCK_SECONDS = 86_400n;
const VAULT_FUNDING = parseUnits("100000", USDC_DECIMALS);

const GUARD_ACTION = { ADD_TARGET_TO_WHITELIST: 0, REGISTER_FUNCTION: 2 } as const;
const ROLE_ACTION = { CREATE_ROLE: 0, ADD_WALLET: 2, ADD_FUNCTION_TO_ROLE: 4 } as const;

type ConfigAction = { actionType: number; data: Hex };

const CONFIG_BATCH = [{ type: "tuple[]", components: [{ type: "uint8", name: "actionType" }, { type: "bytes", name: "data" }] }] as const;

export type DeployDeps = {
  network: Network;
  client: PublicClient;
  keys: ActorKeys;
  owner: Wallet;
  broadcaster: Wallet;
  /** Votes the vault needs to pay. The council size is `keys.monitors.length`. */
  threshold: number;
};

const deploy = async ({ client, owner }: DeployDeps, artifact: Artifact, args: unknown[] = [], bytecode = artifact.bytecode) => {
  const hash = await owner.deployContract({ abi: artifact.abi, bytecode, args });
  const { contractAddress, blockNumber } = await client.waitForTransactionReceipt({ hash });
  if (!contractAddress) throw new Error("Deploy failed");
  return { address: contractAddress, blockNumber };
};

const send = async (deps: DeployDeps, wallet: Wallet, to: Address, data: Hex, gas?: bigint) => {
  const receipt = await sendTx(deps.client, wallet, { to, data, gas });
  if (receipt.status !== "success") throw new Error(`Transaction ${receipt.transactionHash} reverted`);
};

/** Local chains have no Bloxchain, so deploy the libraries, the BasicAccount template and a factory. */
const deployLocalFactory = async (deps: DeployDeps): Promise<Address> => {
  const libraries: Record<string, Address> = {};
  for (const [name, artifact] of Object.entries(BLOXCHAIN_LIBRARIES)) {
    libraries[name] = (await deploy(deps, artifact)).address;
  }
  const template = await deploy(deps, ARTIFACTS.BasicAccount, [], linkBytecode(ARTIFACTS.BasicAccount, libraries));
  return (await deploy(deps, ARTIFACTS.BasicFactory, [template.address])).address;
};

/** The factory is the same for every run, so a bench process deploys it once. */
let localFactory: Promise<Address> | undefined;

/** The clone's address comes from its receipt: a simulated address can be taken by a parallel run's clone first. */
const cloneAccount = async (deps: DeployDeps, factory: Address): Promise<Address> => {
  const args = [deps.keys.owner.address, deps.keys.broadcaster.address, deps.keys.recovery.address, TIMELOCK_SECONDS] as const;
  const data = encodeFunctionData({ abi: FACTORY_ABI, functionName: "cloneBlox", args });
  const receipt = await sendTx(deps.client, deps.owner, { to: factory, data, gas: CLONE_GAS });
  const [cloned] = parseEventLogs({ abi: FACTORY_ABI, eventName: "BloxCloned", logs: receipt.logs.filter((log) => isAddressEqual(log.address, factory)) });
  if (receipt.status !== "success" || !cloned) throw new Error(`Clone ${receipt.transactionHash} failed`);
  return cloned.args.clone;
};

/** The owner signs a config batch; the broadcaster submits it. Throws unless the batch completes. */
const runOwnerBatch = async (deps: DeployDeps, account: Address, handler: Hex, execution: Hex, operation: string, actions: ConfigAction[]) => {
  const metaTx = await signMetaTx(deps.client, account, deps.keys.owner, handler, TX_ACTION.SIGN_META_REQUEST_AND_APPROVE, {
    newTx: {
      requester: deps.keys.owner.address,
      target: account,
      operationType: await operationType(deps.client, account, execution, deps.keys.owner.address),
      executionSelector: execution,
      executionParams: encodeAbiParameters(CONFIG_BATCH, [actions]),
    },
  });
  const functionName = handler === SELECTORS.guardConfigMeta ? "guardConfigBatchRequestAndApprove" : "roleConfigBatchRequestAndApprove";
  const { result: txId } = await deps.client.simulateContract({
    address: account,
    abi: ACCOUNT_ABI,
    functionName,
    args: [metaTx],
    account: deps.keys.broadcaster,
  });
  await send(deps, deps.broadcaster, account, encodeFunctionData({ abi: ACCOUNT_ABI, functionName, args: [metaTx] }));
  const status = getStatus(await readTxRecord(deps.client, account, txId as bigint, deps.keys.owner.address));
  if (status !== "COMPLETED") throw new Error(`${operation} batch ended ${status}`);
};

/** Each config batch's operation type comes from its execution function's schema. Only a role holder may read it. */
const operationType = async (client: PublicClient, account: Address, execution: Hex, reader: Address) => {
  const schema = (await client.readContract({
    account: reader,
    address: account,
    abi: ACCOUNT_ABI,
    functionName: "getFunctionSchema",
    args: [execution],
  })) as { operationType: Hex };
  return schema.operationType;
};

const guardActions = (vault: Address): ConfigAction[] => {
  const supported: TxAction[] = [
    TX_ACTION.EXECUTE_TIME_DELAY_REQUEST,
    TX_ACTION.SIGN_META_APPROVE,
    TX_ACTION.SIGN_META_CANCEL,
    TX_ACTION.EXECUTE_META_APPROVE,
    TX_ACTION.EXECUTE_META_CANCEL,
  ];
  return [
    {
      actionType: GUARD_ACTION.REGISTER_FUNCTION,
      data: encodeAbiParameters([{ type: "string" }, { type: "string" }, { type: "uint8[]" }], [PAY_SIGNATURE, PAY_OPERATION, supported]),
    },
    {
      actionType: GUARD_ACTION.ADD_TARGET_TO_WHITELIST,
      data: encodeAbiParameters([{ type: "bytes4" }, { type: "address" }], [SELECTORS.pay, vault]),
    },
  ];
};

const grant = (role: Hex, selector: Hex, ...actions: TxAction[]): ConfigAction => ({
  actionType: ROLE_ACTION.ADD_FUNCTION_TO_ROLE,
  data: encodeAbiParameters(
    [
      { type: "bytes32" },
      { type: "tuple", components: [{ type: "bytes4" }, { type: "uint16" }, { type: "bytes4[]" }] },
    ],
    [role, [selector, toBitmap(...actions), [selector]]],
  ),
});

const createRole = (name: string, maxWallets: number): ConfigAction => ({
  actionType: ROLE_ACTION.CREATE_ROLE,
  data: encodeAbiParameters([{ type: "string" }, { type: "uint256" }], [name, BigInt(maxWallets)]),
});

const addWallet = (role: Hex, wallet: Address): ConfigAction => ({
  actionType: ROLE_ACTION.ADD_WALLET,
  data: encodeAbiParameters([{ type: "bytes32" }, { type: "address" }], [role, wallet]),
});

/** The permission model from the README. `probeAgentIsolation` checks the agent's half of it. */
const roleActions = (keys: ActorKeys): ConfigAction[] => [
  createRole("AGENT", 1),
  createRole("MONITOR", keys.monitors.length),
  addWallet(ROLES.AGENT, keys.agent.address),
  ...keys.monitors.map((monitor) => addWallet(ROLES.MONITOR, monitor.address)),
  // Agent: request pay through executeWithTimeLock. Nothing else.
  grant(ROLES.AGENT, SELECTORS.executeWithTimeLock, TX_ACTION.EXECUTE_TIME_DELAY_REQUEST),
  grant(ROLES.AGENT, SELECTORS.pay, TX_ACTION.EXECUTE_TIME_DELAY_REQUEST),
  // Monitors: sign approvals and cancels for pay.
  grant(ROLES.MONITOR, SELECTORS.approveMeta, TX_ACTION.SIGN_META_APPROVE),
  grant(ROLES.MONITOR, SELECTORS.cancelMeta, TX_ACTION.SIGN_META_CANCEL),
  grant(ROLES.MONITOR, SELECTORS.pay, TX_ACTION.SIGN_META_APPROVE, TX_ACTION.SIGN_META_CANCEL),
  // Broadcaster holds the handler grants already; it needs the execute side on pay.
  grant(ROLES.BROADCASTER, SELECTORS.pay, TX_ACTION.EXECUTE_META_APPROVE, TX_ACTION.EXECUTE_META_CANCEL),
  // Owner already signs cancels on the handler; this lets the human cancel a payment.
  grant(ROLES.OWNER, SELECTORS.pay, TX_ACTION.SIGN_META_CANCEL),
];

/** Fresh account, token and vault for one run, configured so only the council can pay. */
export const deployRun = async (deps: DeployDeps): Promise<Deployment> => {
  const factory = deps.network.local
    ? await (localFactory ??= deployLocalFactory(deps).catch((error: unknown) => {
        localFactory = undefined;
        throw error;
      }))
    : OFFICIAL_FACTORY;
  const fromBlock = await deps.client.getBlockNumber();
  const account = await cloneAccount(deps, factory);
  const token = (await deploy(deps, ARTIFACTS.MockUSDC)).address;
  const vault = (
    await deploy(deps, ARTIFACTS.InvoiceVault, [token, account, ROLES.MONITOR, BigInt(deps.threshold), deps.keys.owner.address])
  ).address;
  await send(deps, deps.owner, token, encodeFunctionData({ abi: TOKEN_ABI, functionName: "mint", args: [vault, VAULT_FUNDING] }));

  await runOwnerBatch(deps, account, SELECTORS.guardConfigMeta, SELECTORS.guardConfigExecute, "Guard config", guardActions(vault));
  await runOwnerBatch(deps, account, SELECTORS.roleConfigMeta, SELECTORS.roleConfigExecute, "Role config", roleActions(deps.keys));

  return { chainId: deps.network.chain.id, account, vault, token, fromBlock };
};
