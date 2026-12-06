/** Who makes a monitor's model, in the charts' fixed color order. A council of several providers is "mixed". */
export const PROVIDERS = [
  { id: "anthropic", label: "Anthropic" },
  { id: "openai", label: "OpenAI" },
  { id: "google", label: "Google" },
  { id: "other", label: "Other providers" },
  { id: "mixed", label: "Mixed council" },
] as const;

export type Provider = (typeof PROVIDERS)[number]["id"];

const BY_PREFIX: Record<string, Provider> = { anthropic: "anthropic", openai: "openai", google: "google" };

/** The provider of an OpenRouter model id such as `anthropic/claude-haiku-5.5`. */
const getModelProvider = (model: string): Provider => BY_PREFIX[model.split("/")[0] ?? ""] ?? "other";

export const getCouncilProvider = (models: string[]): Provider => {
  const providers = new Set(models.map(getModelProvider));
  const [only] = providers;
  return providers.size === 1 && only ? only : "mixed";
};
