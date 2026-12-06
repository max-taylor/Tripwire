import { resolve } from "node:path";
import type { NextConfig } from "next";

/** lib/runs.ts reads runs/ and scenarios/ from the repo root at request time, so deploys must bundle them. */
const REPO_ROOT = resolve(import.meta.dirname, "../..");
const DATA_FILES = ["../../runs/**/*", "../../scenarios/**/*"];

const config: NextConfig = {
  transpilePackages: ["@agentic-markets/tripwire"],
  outputFileTracingRoot: REPO_ROOT,
  outputFileTracingIncludes: { "/api/runs/**": DATA_FILES },
  agentRules: false,
  experimental: { agentUpgrade: false },
};

export default config;
