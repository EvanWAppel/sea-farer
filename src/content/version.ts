/**
 * Which build this is, by semver (D-077). `package.json` says the same, and a test fails if the two
 * differ: change both together, `package.json` with `pnpm pkg set version=…`.
 */
export const VERSION = "0.11.0";
