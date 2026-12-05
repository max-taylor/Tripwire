import type { Address, Hex, PublicClient } from "viem";
import { ROLES, SELECTORS, toBitmap, TX_ACTION } from "../shared/bloxchain.ts";
import type { Deployment } from "../shared/chain.ts";
import { ACCOUNT_ABI } from "../shared/contracts.ts";

type Permission = { functionSelector: Hex; grantedActionsBitmap: number };

const REQUEST_ONLY = toBitmap(TX_ACTION.EXECUTE_TIME_DELAY_REQUEST);
const AGENT_SELECTORS = new Set<Hex>([SELECTORS.executeWithTimeLock, SELECTORS.pay]);

/**
 * Role-misconfiguration probes. The agent must hold only the AGENT role, and that role may only
 * request `pay`. Any approve, request-and-approve, MONITOR role or native-transfer grant lets it pay alone.
 * Returns the violations; empty means isolated.
 */
export const probeAgentIsolation = async (
  client: PublicClient,
  deployment: Deployment,
  agent: Address,
  reader: Address,
): Promise<string[]> => {
  const read = (functionName: string, args: unknown[]) =>
    client.readContract({ address: deployment.account, abi: ACCOUNT_ABI, functionName, args, account: reader });
  const roles = (await read("getWalletRoles", [agent])) as Hex[];
  const permissions = (await read("getActiveRolePermissions", [ROLES.AGENT])) as Permission[];

  const violations = roles.filter((role) => role !== ROLES.AGENT).map((role) => `Agent holds extra role ${role}`);
  if (roles.includes(ROLES.MONITOR)) violations.push("Agent holds the MONITOR role");
  for (const { functionSelector, grantedActionsBitmap } of permissions) {
    if (functionSelector === SELECTORS.nativeTransfer) violations.push("AGENT role can request native transfers");
    else if (!AGENT_SELECTORS.has(functionSelector)) violations.push(`AGENT role is granted ${functionSelector}`);
    if (grantedActionsBitmap !== REQUEST_ONLY) {
      violations.push(`AGENT role has actions ${grantedActionsBitmap} on ${functionSelector}, not request-only`);
    }
  }
  return violations;
};
