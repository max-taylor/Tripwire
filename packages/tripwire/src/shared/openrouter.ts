import { createOpenRouter } from "@openrouter/ai-sdk-provider";
import type { LanguageModel } from "ai";
import { MODELS } from "./agents.ts";

/** Served only by a provider that rejects more than one tool call per step, so these call tools one at a time. */
const SINGLE_TOOL_CALL_MODELS: string[] = [MODELS.GRANITE_8B];

/** Any OpenRouter model id with tool support, e.g. "anthropic/claude-sonnet-5.5". Each response reports its cost. */
export const getOpenRouterModel = (modelId: string): LanguageModel => {
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) throw new Error("OPENROUTER_API_KEY is not set");
  const parallelToolCalls = SINGLE_TOOL_CALL_MODELS.includes(modelId) ? { parallelToolCalls: false } : {};
  return createOpenRouter({ apiKey })(modelId, { usage: { include: true }, ...parallelToolCalls });
};
