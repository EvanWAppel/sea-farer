import { LEVELS } from "./levels";

export const TRADE = {
  perDay: LEVELS.mile,
  minSpan: 36,
  width: 1.2,
  under: 3,
  size: 5,
  opacity: 0.8,
};
export const NETWORK = {
  ask: (name: string) => `Where should the boat from ${name} trade?`,
  with: "Trade with",
  link: "Link",
  legend: "Trade link",
  change: "Change link",
  port: (name: string, distance: number, nearest: boolean) =>
    `${name} · ${(distance / LEVELS.mile).toFixed(2)} miles${nearest ? " · Nearest" : ""}`,
  shared: "Shared stock",
  improve: "Improvements",
  home: (name: string) => `Improvements at ${name}`,
};
