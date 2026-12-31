/** Harvesting in the Reasonable Sea. Tune against the ordinary band values. */
export const LOCAL_HARVEST = { patience: 2, strikeChance: 0.5 } as const;
export const SAFE_HARVEST = "Safe";

export const HARVEST_ORDER = {
  tip: "Click a resource to anchor and keep harvesting.",
  stop: "Stop harvesting",
  warning: "Something is waking",
  risk: "Further harvesting risks a strange trade.",
  sailing: "Sailing to harvest",
  waiting: "Waiting for regrowth",
  full: "Waiting for hold space",
  shut: "Waiting for the site to reopen",
  working: "Harvesting",
  remaining: (left: number, max: number) => `Stock · ${left} / ${max}`,
} as const;
