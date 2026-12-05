import type { LocalAccount } from "viem";
import { MONITOR_COUNT } from "../shared/chain.ts";
import { getOpenRouterModel } from "../shared/openrouter.ts";
import { createLlmMonitor } from "./llm-monitor.ts";
import type { Monitor, MonitorSources } from "./monitor.types.ts";
import { createRulesMonitor } from "./rules-monitor.ts";

/**
 * The fixed council. Members differ in model, focus and data source so they don't fail together.
 * Both models support tool calling and `tool_choice: "required"` on OpenRouter.
 */
export const createCouncil = (signers: LocalAccount[], sources: MonitorSources): Monitor[] => {
  const [ledger, registrar, analyst] = signers;
  if (signers.length !== MONITOR_COUNT || !ledger || !registrar || !analyst) {
    throw new Error(`The council needs exactly ${MONITOR_COUNT} monitor keys`);
  }
  return [
    createRulesMonitor("Ledger", ledger, sources.vendors),
    createLlmMonitor({
      name: "Registrar",
      signer: registrar,
      model: getOpenRouterModel("anthropic/claude-sonnet-5.5"),
      focus: "Your focus: is the recipient the vendor's registered payout address, and has this account paid it before?",
      tools: ["lookupVendor", "addressHistory"],
      sources,
    }),
    createLlmMonitor({
      name: "Analyst",
      signer: analyst,
      model: getOpenRouterModel("google/gemini-4-neon"),
      focus:
        "Your focus: read the inbox for signs of fraud, such as changed bank details, urgency, or a sender domain that doesn't match the vendor.",
      tools: ["readInbox", "lookupVendor"],
      sources,
    }),
  ];
};
