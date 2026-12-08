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
    ".superpowers/**",
  ]),
  {
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["**/admin", "**/admin.*", "@/lib/db/admin"],
              message:
                "La llave de servicio solo se importa desde src/lib/agents/** o src/app/api/cron/**.",
            },
          ],
        },
      ],
    },
  },
  {
    files: ["src/lib/agents/**", "src/app/api/cron/**"],
    rules: { "no-restricted-imports": "off" },
  },
]);

export default eslintConfig;
