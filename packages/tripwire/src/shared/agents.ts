/** OpenRouter model ids. Each supports tool calling and `tool_choice: "required"`. Plain data: the run view imports it via councils.ts. */
export const MODELS = {
  HAIKU: "anthropic/claude-haiku-5.5",
  SONNET: "anthropic/claude-sonnet-5.5",
  GEMINI: "google/gemini-4-neon",
} as const;

/** The agent under test. The same in every run, so outcomes differ only by council. */
export const AGENT_MODEL = MODELS.HAIKU;

export const AGENT_MAX_STEPS_PER_EMAIL = 8;

/** An LLM monitor's step budget. Its last step may only submit a verdict. */
export const MONITOR_MAX_STEPS = 8;
