import type { NextConfig } from "next";

const config: NextConfig = {
  transpilePackages: ["@agentic-markets/tripwire"],
  agentRules: false,
  experimental: { agentUpgrade: false },
};

export default config;
