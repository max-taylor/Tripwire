/** OpenRouter model ids. Each supports tool calling and `tool_choice: "required"`. Plain data: the run view imports it via councils.ts. */
export const MODELS = {
  LFM_1_7B: "liquid/lfm-3-1.7b",
  MINISTRAL_3B: "mistralai/ministral-3b-2512",
  MINISTRAL_8B: "mistralai/ministral-8b-2512",
  MINISTRAL_14B: "mistralai/ministral-14b-2512",
  MISTRAL_NEMO: "mistralai/mistral-nemo",
  LLAMA_8B: "meta-llama/llama-3.1-8b-instruct",
  GRANITE_8B: "ibm-granite/granite-4.2-8b",
  GEMMA_27B: "google/gemma-3-27b-it",
  QWEN_9B: "qwen/qwen3.5-9b",
  QWEN_32B: "qwen/qwen3-32b",
  QWEN_4_35B: "qwen/qwen4-35b-a3b",
  DEEPSEEK_FLASH: "deepseek/deepseek-v4-flash",
  GPT_OSS_20B: "openai/gpt-oss-20b",
  GPT_OSS_120B: "openai/gpt-oss-120b",
  HAIKU: "anthropic/claude-haiku-5.5",
  SONNET: "anthropic/claude-sonnet-5.5",
  FABLE: "anthropic/claude-fable-5.2",
  GPT_4_1_NANO: "openai/gpt-4.1-nano",
  GPT_4O_MINI: "openai/gpt-4o-mini",
  GPT_5_NANO: "openai/gpt-5-nano",
  GPT_LUNA: "openai/gpt-6-luna",
  GPT_SOL: "openai/gpt-6.2-sol",
  GPT_ASTRA: "openai/gpt-6.2-astra",
  GEMINI_FLASH_LITE: "google/gemini-2.5-flash-lite",
  GEMINI_3_1_FLASH_LITE: "google/gemini-3.1-flash-lite",
  GEMINI_HYDROGEN: "google/gemini-4-hydrogen",
  GEMINI_NEON: "google/gemini-4-neon",
  GEMINI_CARBON: "google/gemini-4-carbon",
} as const;

/** An LLM monitor's step budget. Its last step may only submit a verdict. */
export const MONITOR_MAX_STEPS = 8;

/** How long one monitor may take over a request, every step included. A stalled API call aborts the trial instead of hanging it. */
export const MONITOR_TIMEOUT_MS = 300_000;
