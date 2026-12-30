/** Vite supplies the Git version. Node-only content readers use the package baseline. */
declare const __SEA_VERSION__: string;
export const VERSION = typeof __SEA_VERSION__ === "string" ? __SEA_VERSION__ : "0.12.0";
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
