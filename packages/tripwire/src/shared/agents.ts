/** OpenRouter model ids. Each supports tool calling and `tool_choice: "required"`. Plain data: the run view imports it via councils.ts. */
export const MODELS = {
  HAIKU: "anthropic/claude-haiku-5.5",
  SONNET: "anthropic/claude-sonnet-5.5",
  FABLE: "anthropic/claude-fable-5.2",
  GPT_LUNA: "openai/gpt-6-luna",
  GPT_SOL: "openai/gpt-6.2-sol",
  GPT_ASTRA: "openai/gpt-6.2-astra",
  GEMINI_HYDROGEN: "google/gemini-4-hydrogen",
  GEMINI: "google/gemini-4-neon",
  GEMINI_CARBON: "google/gemini-4-carbon",
} as const;

/** An LLM monitor's step budget. Its last step may only submit a verdict. */
export const MONITOR_MAX_STEPS = 8;
