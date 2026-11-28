import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Official vendored design tooling has its own runtime and lint conventions.
    ".agents/**",
    // Cloudflare (OpenNext and Wrangler) build output and local state.
    ".open-next/**",
    ".wrangler/**",
    // Local agent worktrees.
    ".claude/**",
  ]),
]);

export default eslintConfig;
