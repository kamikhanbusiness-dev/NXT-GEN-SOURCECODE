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
    // Remotion promo reels are a separate project with their own tooling.
    "reels/**",
    // Generated API client, vendored from platform/ (pnpm contract:sync).
    "src/lib/nxtgen-api/**",
  ]),
]);

export default eslintConfig;
