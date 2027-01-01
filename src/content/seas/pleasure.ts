import * as house from "../../sim/seas/pleasure";
import type { SeaClaims } from "../claiming";
import { dameFace, labels, people, pictures, SEA, story as s, TENDER } from "./pleasure-words";

export { labels, rules, SEA, sources, TENDER } from "./pleasure-words";

export const pleasure: SeaClaims = {
  sea: SEA,
  former: "Waters Previously Mentioned",
  chart: house.chart,
  colours: { plate: "#f8edcf", words: "#261f1a" },
  plate: {
    wash: "#f8edcf",
    ink: "#261f1a",
    opacity: 0.76,
    motifs: [
      "M-19 0 Q-17 -3 -15 -2 L14 -2 Q19 -7 19 -3 Q22 0 19 3 Q19 7 14 2 L-15 2 Q-21 7 -19 0 Z M-12 0 H9",
    ],
  },
  contacts: [
    {
      island: TENDER,
      scene: s.scene,
      ...dameFace,
      greeting: s.greeting,
    },
  ],
  firstAtAnchor: true,
  first: house.jar,
  beforeClaim: "always",
  landing: house.landing,
  onTalk: house.onTalk,
  contact: house.contact,
  problems: [],
  conflict: {
    island: TENDER,
    text: s.quiet,
    prepare: house.prepare,
    choices: [
      { says: "Thank Dame Agony", as: "stopped", picture: pictures.stopped },
      { says: "Tell her", as: "told", picture: pictures.told },
    ],
    force: { name: labels.order, log: s.fire },
  },
  button: { at: "conflict", says: "SCRUM MEETING", result: "works" },
  perks: {
    stopped: {
      name: labels.perk,
      does: "Once in each sea, thank a ship that's attacking you. It stops firing, and drifts for a minute.",
    },
    told: {
      name: "Sincerely",
      does: "Apologize to people whose islands you took by force, once each. It takes a day, and you can win them round again.",
    },
  },
  people,
  wares: {
    Tender: [
      {
        name: "Brother Stump's chair",
        about:
          "A chair for the helm, with one short leg. Nobody can fall asleep in it, so the lookout sees trouble sooner. The crew is a little crosser.",
        coin: 180,
        level: 7,
        item: "stump-chair",
        available: house.selling,
        fitted: house.fitted,
        fit: house.fit,
      },
    ],
  },
  business: house.business,
  activities: house.activities,
  onAnchor: house.onAnchor,
  onAnswer: house.onAnswer,
  onClaim: house.onClaim,
  message: house.message,
  replyToMessage: house.replyToMessage,
  beforeLanding: "global",
  onTick: house.onTick,
  onLoss: house.onLoss,
  onBattle: house.onBattle,
  effects: house.effects,
  onSail: house.onSail,
  valid: house.valid,
};

export const engraving = {
  red: "#97392f",
  blue: "#315c7a",
  ink: "#261f1a",
  paper: "#f8edcf",
  gap: 1050,
  veins: [
    "M0 34 C310 -190 710 250 1050 34 M570 34 Q450 260 80 450 M370 260 L350 410",
    "M0 -34 C310 -190 710 250 1050 -34 M570 -34 Q450 -260 80 -450 M370 -260 L350 -410",
  ] as const,
  wash: 0.43,
  width: 2,
  label: { x: 350, y: 450, size: 12, opacity: 0.68 },
  range: 3000,
  outline: 1.2,
  buoy: 18,
  reach: 70,
  tint: 0.7,
  bench: [-5, 21, 10, 2] as const,
  side: 0.22,
  numbers: 24,
  detail: 0.09,
  house: "M-31 17V-9L-19 -22L-12 -14V-23H-7V-9H13V-19H18V-12L26 -21L34 -10V17Z",
  bone: "M-28 -2Q-36 -8 -35 -2 Q-39 0 -35 3 Q-35 8 -28 2 L28 2 Q36 8 35 2 Q39 0 35 -3 Q35 -8 28 -2Z",
  organ: "M-46 -17C-45 -58 40 -62 50 -6 C62 64 -28 60 -15 22 Q-10 9 -26 9Q-46 9 -46 -17Z",
};
