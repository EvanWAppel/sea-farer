import * as sim from "../../sim/seas/up-to-the-hilt";
import type { SeaClaims, Speech, Step } from "../claiming";
import { SEA_LEVELS } from "../levels";
import { TICKS_PER_SECOND } from "../tuning";
import { battleWhy, doorsWhy, locals, memories, moments, words as w } from "./up-to-the-hilt-words";

export const HILT = "Up to the Hilt";
export const [shop, offence, noOffence, breath] = locals;
export const jiro = { name: "Jiro", description: "At the gate", portrait: "" };
export const print = { land: "#c5d2d5", ink: "#18384c", seal: "#ae3029", outline: 4, stamp: 10 };
export const rules = {
  level: SEA_LEVELS[5],
  sword: 45,
  plenty: 30,
  few: 3,
  boarding: 0.05,
  talk: 0.4,
  match: 0.2,
  bluff: 0.35,
  day: 9 / 24,
  channel: 500,
  clear: 900,
  wait: 3 * TICKS_PER_SECOND,
  squall: 35 * TICKS_PER_SECOND,
  slow: 0.45,
};
export const labels = {
  ask: "Ask about the sword",
  quiet: "Keep it to yourself",
  light: "Lord Isobe has a cold. His light is on.",
  report: "Tell Lord Hatano his light is on",
  melon: "Lord Hatano sends a melon.",
  wrong: "Four thousand hands tighten and nobody breathes.",
  bow: "Bow first",
  blink: "The guards blink.",
  guards:
    "Guard boats from both sides block the channel and stare. Hold still until they blink, or bow first.",
  rain: "A squall comes straight down.",
  late: "They've called the bluff. No shooting this round.",
  gone: "They back down without a shot.",
  visitors: {
    doors: "The two lords are on holiday together. They bow to everybody, including the gulls.",
    battle:
      "Mrs. Oribe sits on the harbour wall with her shoes off, and tells Clara that she's in umbrellas.",
  },
  ferry: "The ferry for the battle.",
  prompt: "Prompt",
  nib: "Nib",
  arcadia: "Arcadia",
};
const notice = { name: "The ninth", description: "Redeemable", portrait: "" };
export const contest: Step[] = moments.map(({ text, right, wrong, after }, index) => {
  const miss = (says: string) => ({ says, after: labels.wrong, act: sim.retry });
  const hit = {
    says: right,
    after,
    ...(index === moments.length - 1 ? { as: "battle", log: w.end } : { act: sim.advance }),
  };
  const a = miss(wrong[0]),
    b = miss(wrong[1]);
  return {
    text,
    speaker: notice,
    hideButton: true,
    choices: index === 0 ? [a, hit, b] : index === 1 ? [a, b, hit] : [hit, a, b],
  };
});
function mail(why: Speech, truth: string) {
  const answers = [truth, "There was a war. Nobody died.", "It was nice."];
  return {
    why,
    letter: { lines: [w.letter], answers: answers.map((label) => ({ label, reply: [] })) },
    replies: answers.map((line) => ["I read it to everybody.", line]),
  };
}
export const upToTheHilt: SeaClaims = {
  sea: HILT,
  former: "The Buried Hand",
  chart: sim.chart,
  colours: { plate: print.ink, words: "#fff6de" },
  plate: {
    wash: "#82a6bd",
    ink: print.ink,
    opacity: 0.74,
    motifs: ["M4 0v55 M16 23v57 M28 9v36 M39 0v69 M51 32v40 M63 6v58 M75 0v28"],
  },
  contacts: locals,
  peaceful: true,
  landing: sim.landing,
  beforeClaim: "always",
  onTalk: sim.onTalk,
  visit: sim.visit,
  aboard: sim.aboard,
  canOffer: sim.canOffer,
  activities: sim.activities,
  onAnswer: sim.onAnswer,
  parley: sim.parley,
  honest: sim.honest,
  beforeFight: sim.beforeFight,
  lateShot: sim.lateShot,
  boarding: sim.boarding,
  onBattle: sim.onBattle,
  onSail: sim.onSail,
  onAnchor: sim.onAnchor,
  valid: sim.valid,
  problems: [
    {
      island: shop.island,
      steps: [
        {
          text: w.oribe.war,
          choices: [{ says: "What do you know?", after: w.oribe.knows, act: sim.asked }],
        },
      ],
    },
    {
      island: offence.island,
      steps: [
        {
          text: "A proper declaration of war needs eleven grievances. Lord Isobe has one.",
          choices: [{ says: "What about the melon?", next: 1 }],
        },
        {
          text: w.isobe.melon,
          choices: [{ says: "Does he ever ask how you are?", after: w.isobe.grievance, next: 2 }],
        },
        { text: w.isobe.sword, choices: [{ says: "Write it down" }] },
      ],
    },
    {
      island: noOffence.island,
      steps: [
        {
          text: w.hatano.apology,
          turns: [w.hatano.apology, w.hatano.sword],
          choices: [
            {
              says: "Weight the scabbard with lead shot",
              costs: { goods: { metal: 1 } },
              after: w.hatano.bow,
              next: 1,
            },
          ],
        },
        { text: w.hatano.caterer, choices: [{ says: labels.quiet }] },
      ],
    },
    {
      island: breath.island,
      steps: [
        {
          text: w.tome.stopping,
          choices: [{ says: "Ask Jiro to play", who: jiro, after: w.tome.guard, next: 1 }],
        },
        {
          text: w.tome.sword,
          speaker: jiro,
          choices: [{ says: "Have Tome put the holes in", who: breath, after: w.tome.tune }],
        },
      ],
    },
  ],
  conflict: {
    island: shop.island,
    where: { island: shop.island },
    prepare: sim.prepare,
    text: w.beach,
    turns: [
      w.note,
      w.racks,
      w.oribe.racks,
      w.oribe.reasons,
      w.tickets,
      w.tired,
      w.oribe.peace,
      w.beach,
    ],
    choices: [
      { says: "Open the doors", as: "doors", after: w.oribe.key, log: w.doors },
      { says: "Hold the battle", as: "battle", defer: true },
    ],
  },
  button: { at: "conflict", says: "DRAW!", result: "refused", after: w.draw },
  memories,
  people: {
    doors: mail(doorsWhy, "They'd all pawned their swords. I opened the doors."),
    battle: mail(battleWhy, "They'd all pawned their swords. I held the battle."),
  },
  perks: {
    doors: {
      name: "Open Hand",
      does: "Captains are more likely to talk first. Everybody can see exactly how strong you are.",
    },
    battle: {
      name: "Hand on the Hilt",
      does: "An even match may back down. If they call your bluff, your first shot is late.",
    },
  },
  wares: {
    [shop.island]: [
      {
        item: "pot",
        level: 1,
        coin: 5,
        name: "A pot",
        about: "It's for a friend.",
        gives: { fact: "pot", line: "It's for a friend." },
      },
      {
        item: "sword",
        name: "A real sword",
        about: "Out of pawn. Helps with boarding. The first two aren't for sale.",
        level: rules.level,
        coin: rules.sword,
        available: sim.inStock,
        fitted: () => false,
        fit: sim.buySword,
      },
    ],
  },
};
