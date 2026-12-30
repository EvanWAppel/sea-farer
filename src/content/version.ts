/**
 * Which build this is, by semver (D-077). `package.json` says the same, and a test fails if the two
 * differ: change both together, `package.json` with `pnpm pkg set version=…`.
 */
export const VERSION = "0.12.0";
export const BUILDS = {
  dev: "Dev",
  stable: "Stable",
  confirm:
    "Stable will save progress to this shared game. Harvesting, pursuit and market orders pause until you return to dev or replace them. A remote hail ends. Continue?",
  unavailable: "Shared games need the stable server. Start pnpm prod and reload.",
  originals: "Open the original dev library",
  pending: (slots: string) =>
    `Some original dev saves could not be copied (${slots}). Check the original library or free a place and retry. Your originals are safe.`,
  shared: "Open shared games",
  original: "Original dev library · Separate saves",
  waiting: "Opening shared games…",
} as const;
