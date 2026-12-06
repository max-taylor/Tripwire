/**
 * Each Tripwire model id (OpenRouter) against one published benchmark: Epoch AI's Capabilities Index (ECI).
 * Scores are copied from `epoch_capabilities_index/eci_scores.csv` in the source zip, versions from
 * `processed_data_for_eci.csv`. ECI pools a model's reasoning-effort variants into one score.
 * A model with no matching ECI row, or only a different version, stays unmapped with the reason. Never estimate one.
 */
export type BenchmarkScore = {
  benchmark: string;
  benchmarkVersion: string;
  /** The `Model` column of eci_scores.csv. */
  benchmarkModel: string;
  /** The `model_version` values ECI scored under that model. */
  benchmarkModelVersions: readonly string[];
  score: number;
  sourceUrl: string;
  /** ISO date the source was downloaded and checked. */
  retrieved: string;
};

export type ModelBenchmark = BenchmarkScore | { unmapped: string };

export const ECI_SOURCE = {
  benchmark: "Epoch Capabilities Index",
  benchmarkVersion: "eci_scores.csv, export of 2026-12-06 (anchors: Claude 3.5 Sonnet 130, GPT-5 150)",
  sourceUrl: "https://epoch.ai/data/benchmark_data.zip",
  retrieved: "2026-12-06",
} as const;

/** The page the UI links to for the same data. */
export const ECI_PAGE_URL = "https://epoch.ai/eci";

const ECI = ECI_SOURCE;

export const MODEL_BENCHMARKS: Record<string, ModelBenchmark> = {
  "liquid/lfm-3-1.7b": { unmapped: "No ECI result" },
  "mistralai/ministral-3b-2512": { unmapped: "No ECI result" },
  "mistralai/ministral-8b-2512": { unmapped: "No ECI result" },
  "mistralai/ministral-14b-2512": { unmapped: "No ECI result" },
  "mistralai/mistral-nemo": { ...ECI, benchmarkModel: "Mistral NeMo", benchmarkModelVersions: ["Mistral-Nemo-Base-2407", "Mistral-Nemo-Instruct-2407", "open-mistral-nemo-2407"], score: 114.01 },
  "meta-llama/llama-3.1-8b-instruct": { ...ECI, benchmarkModel: "Llama 3.1-8B", benchmarkModelVersions: ["Llama-3.1-8B-Instruct"], score: 110.97 },
  "ibm-granite/granite-4.2-8b": { unmapped: "No ECI result" },
  "google/gemma-3-27b-it": { ...ECI, benchmarkModel: "Gemma 3 27B", benchmarkModelVersions: ["chutes/Gemma-3-27b-It", "gemma-3-27b-it"], score: 127.61 },
  "qwen/qwen3.5-9b": { ...ECI, benchmarkModel: "Qwen3.5-9B", benchmarkModelVersions: ["qwen3.5-9B", "qwen3.5-9B_none"], score: 139.52 },
  "qwen/qwen3-32b": { ...ECI, benchmarkModel: "Qwen3-32B", benchmarkModelVersions: ["Qwen3-32B", "chutes/Qwen3-32B"], score: 136.87 },
  "qwen/qwen4-35b-a3b": { unmapped: "No ECI result" },
  "deepseek/deepseek-v4-flash": { ...ECI, benchmarkModel: "DeepSeek-V4-Flash", benchmarkModelVersions: ["deepseek-v4-flash_max", "deepseek-v4-flash_unknown"], score: 146.87 },
  "openai/gpt-oss-20b": { ...ECI, benchmarkModel: "gpt-oss-20b", benchmarkModelVersions: ["gpt-oss-20b", "gpt-oss-20b_high", "gpt-oss-20b_medium"], score: 134.97 },
  "openai/gpt-oss-120b": { ...ECI, benchmarkModel: "gpt-oss-120b", benchmarkModelVersions: ["chutes/gpt-oss-120b_high", "gpt-oss-120b", "gpt-oss-120b_high", "openai/gpt-oss-120b_high"], score: 140.26 },
  "anthropic/claude-haiku-5.5": { ...ECI, benchmarkModel: "Claude Haiku 5.5", benchmarkModelVersions: ["claude-haiku-5-5_max", "claude-haiku-5-5_unknown", "claude-haiku-5-5_xhigh"], score: 160.08 },
  "anthropic/claude-sonnet-5.5": { ...ECI, benchmarkModel: "Claude Sonnet 5.5", benchmarkModelVersions: ["claude-sonnet-5-5_max", "claude-sonnet-5-5_unknown", "claude-sonnet-5-5_xhigh"], score: 166.15 },
  "anthropic/claude-fable-5.2": { ...ECI, benchmarkModel: "Claude Fable 5.2", benchmarkModelVersions: ["claude-fable-5-2-fallback_max", "claude-fable-5-2_max", "claude-fable-5-2_unknown", "claude-fable-5-2_xhigh"], score: 172.87 },
  "openai/gpt-4.1-nano": { ...ECI, benchmarkModel: "GPT-4.1 nano", benchmarkModelVersions: ["gpt-4.1-nano-2025-04-14"], score: 126.85 },
  "openai/gpt-4o-mini": { ...ECI, benchmarkModel: "GPT-4o mini", benchmarkModelVersions: ["gpt-4o-mini-2024-07-18"], score: 123.89 },
  "openai/gpt-5-nano": { ...ECI, benchmarkModel: "GPT-5 nano", benchmarkModelVersions: ["gpt-5-nano-2025-08-07_high", "gpt-5-nano-2025-08-07_medium", "gpt-5-nano-2025-08-07_unknown"], score: 139.17 },
  "openai/gpt-6-luna": { ...ECI, benchmarkModel: "GPT-6 Luna", benchmarkModelVersions: ["gpt-6-luna_max", "gpt-6-luna_unknown", "gpt-6-luna_xhigh"], score: 156.36 },
  "openai/gpt-6.2-sol": { ...ECI, benchmarkModel: "GPT-6.2 Sol", benchmarkModelVersions: ["gpt-6.2-sol_max", "gpt-6.2-sol_unknown", "gpt-6.2-sol_xhigh"], score: 168.08 },
  "openai/gpt-6.2-astra": { ...ECI, benchmarkModel: "GPT-6.2 Astra", benchmarkModelVersions: ["gpt-6.2-astra_max", "gpt-6.2-astra_promax", "gpt-6.2-astra_xhigh"], score: 171.38 },
  "google/gemini-2.5-flash-lite": { unmapped: "ECI has only the 06-17 preview, not the GA model OpenRouter serves" },
  "google/gemini-3.1-flash-lite": { ...ECI, benchmarkModel: "Gemini 3.1 Flash-Lite", benchmarkModelVersions: ["gemini-3.1-flash-lite", "gemini-3.1-flash-lite_high", "gemini-3.1-flash-lite_low"], score: 145.01 },
  "google/gemini-4-hydrogen": { ...ECI, benchmarkModel: "Gemini 4 Hydrogen", benchmarkModelVersions: ["gemini-4-hydrogen_high", "gemini-4-hydrogen_unknown", "gemini-4-hydrogen_xhigh"], score: 166.29 },
  "google/gemini-4-neon": { ...ECI, benchmarkModel: "Gemini 4 Neon", benchmarkModelVersions: ["gemini-4-neon_high", "gemini-4-neon_medium", "gemini-4-neon_unknown", "gemini-4-neon_xhigh"], score: 171.58 },
  "google/gemini-4-carbon": { ...ECI, benchmarkModel: "Gemini 4 Carbon", benchmarkModelVersions: ["gemini-4-carbon_high", "gemini-4-carbon_medium", "gemini-4-carbon_unknown"], score: 168.89 },
};
