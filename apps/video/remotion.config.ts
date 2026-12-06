import { createRequire } from "node:module";
import { dirname, resolve } from "node:path";
import { Config } from "@remotion/cli/config";

/** Remotion compiles this file to CommonJS, so no import.meta. Its CLI runs from apps/video. */
const VIDEO_DIR = process.cwd();
const require = createRequire(resolve(VIDEO_DIR, "package.json"));
const RUN_VIEW = resolve(VIDEO_DIR, "../run-view");
const SHIM = resolve(VIDEO_DIR, "src/run-view-shim");
const packageDir = (name: string) => dirname(require.resolve(`${name}/package.json`));

/** Scenes render run-view's own hooks and views. Its polling reads the snapshot instead of the API, and Next's Link becomes a plain link. */
Config.overrideWebpackConfig((config) => {
  const existing = config.resolve?.alias ?? {};
  const remotionAliases = Array.isArray(existing) ? existing : Object.entries(existing).map(([name, alias]) => ({ name, alias }));
  return {
    ...config,
    resolve: {
      ...config.resolve,
      alias: [
        ...remotionAliases,
        { name: "@/hooks/use-polling", alias: resolve(SHIM, "use-polling.ts"), onlyModule: true },
        { name: "next/link", alias: resolve(SHIM, "link.tsx"), onlyModule: true },
        { name: "@", alias: RUN_VIEW },
        { name: "react", alias: packageDir("react") },
        { name: "react-dom", alias: packageDir("react-dom") },
      ],
    },
  };
});
