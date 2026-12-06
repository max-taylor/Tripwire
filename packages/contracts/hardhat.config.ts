import hardhatToolboxViemPlugin from "@nomicfoundation/hardhat-toolbox-viem";
import { configVariable, defineConfig } from "hardhat/config";

export default defineConfig({
  plugins: [hardhatToolboxViemPlugin],
  paths: {
    sources: { solidity: "src" },
    tests: { solidity: "test" },
  },
  solidity: {
    // BasicAccount links these public libraries; building them emits the artifacts linking needs.
    npmFilesToBuild: [
      "@bloxchain/contracts/core/lib/EngineBlox.sol",
      "@bloxchain/contracts/core/access/lib/definitions/RuntimeRBACDefinitions.sol",
      "@bloxchain/contracts/core/execution/lib/definitions/GuardControllerDefinitions.sol",
      "@bloxchain/contracts/core/security/lib/definitions/SecureOwnableDefinitions.sol",
      // Its ABI carries Bloxchain's custom errors, so tripwire can name a revert.
      "@bloxchain/contracts/core/lib/utils/SharedValidation.sol",
    ],
    profiles: {
      // Bloxchain's definitions libraries need viaIR to avoid stack-too-deep.
      default: {
        version: "0.8.35",
        settings: { evmVersion: "prague", viaIR: true, optimizer: { enabled: true, runs: 200 } },
      },
    },
  },
  networks: {
    // `pnpm chain`: local node for tripwire. Failed transactions are mined, so a guard revert has a hash.
    // 100 funded accounts: 4 per bench worker, so 25 workers. Keep in step with LOCAL_FUNDED_ACCOUNTS in tripwire's chain.ts.
    tripwire: { type: "edr-simulated", throwOnTransactionFailures: false, accounts: { count: 100 } },
    baseSepolia: {
      type: "http",
      chainType: "op",
      url: configVariable("BASE_SEPOLIA_RPC_URL"),
      accounts: [configVariable("DEPLOYER_PRIVATE_KEY")],
    },
  },
});
