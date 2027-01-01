import { TICKS_PER_SECOND } from "./tuning";

export const DUST = {
  share: 0.5,
  speed: 0.65,
  scrape: 5 * TICKS_PER_SECOND,
  grains: 180,
  name: "Dust storm",
  coming: (from: string) =>
    `Dust storm coming from the ${from}. Furl your sails or clay will slow you down. Engines are fine.`,
  passing: (from: string) => `Dust storm passing to the ${from}.`,
  here: "Dust storm overhead. Clay slows a boat under sail. Keep sails furled. Engines are fine.",
  clean: "Scraped the sails clean. Made a small brick.",
  dirty: "Clay on the sails. We’re slow. Anchor for five seconds and we’ll scrape the shit off.",
  scraping: "Scraping clay off the sails.",
} as const;

export const GATHERERS = {
  count: 2,
  build: { kind: "skiff", hands: 3, gear: ["muskets"] },
  preyRange: 900,
  chase: 2000,
  hail: "Evening! Lovely ship! Anybody aboard religious? Anybody want to be?",
  boat: {
    name: "Gatherer",
    about: "The priests have sent it out to catch travellers for the sacrifices.",
    hulls: { easy: { skiff: 1 }, middling: { skiff: 1 }, hard: { skiff: 1 } },
    outfits: { muskets: 1 },
    coin: [8, 14],
    tolls: true,
    laden: [0, 0.1],
    cargo: { easy: { provisions: 1 }, middling: { provisions: 1 }, hard: { provisions: 1 } },
  },
} as const;
