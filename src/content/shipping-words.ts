export const SHIPPING = {
  loading: "Load at",
  returnHome: "Return home",
  returnTo: (place: string) => `Return to ${place}`,
  destination: "Port of call",
  noPickup: "Nothing",
  stock: "Island stores",
  manual: "Under direct command",
  paused: "Paused for a map order",
  replace: "This will replace the current order.",
} as const;
