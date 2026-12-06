import { createOpenRouter } from "@openrouter/ai-sdk-provider";
import type { LanguageModel } from "ai";

/** Any OpenRouter model id with tool support, e.g. "anthropic/claude-sonnet-5.5". Each response reports its cost. */
export const getOpenRouterModel = (modelId: string): LanguageModel => {
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) throw new Error("OPENROUTER_API_KEY is not set");
  return createOpenRouter({ apiKey })(modelId, { usage: { include: true } });
};
