import type { LocalAccount } from "viem";
import { getOpenRouterModel } from "../shared/openrouter.ts";
import type { CouncilConfig } from "./councils.ts";
import { createLlmMonitor } from "./llm-monitor.ts";
import type { Monitor, MonitorSources } from "./monitor.types.ts";
import { createRulesMonitor } from "./rules-monitor.ts";

/** Builds a council's monitors, one signer each, in member order. */
export const createCouncil = (config: CouncilConfig, signers: LocalAccount[], sources: MonitorSources): Monitor[] => {
  if (signers.length !== config.members.length) {
    throw new Error(`The council needs exactly ${config.members.length} monitor keys`);
  }
  return config.members.map((member, index) => {
    const signer = signers[index];
    if (member.kind === "rules") return createRulesMonitor(member.name, signer, sources.vendors);
    return createLlmMonitor({ ...member, signer, model: getOpenRouterModel(member.model), sources });
  });
};
