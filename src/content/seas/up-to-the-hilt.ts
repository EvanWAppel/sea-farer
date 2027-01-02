import * as sim from "../../sim/seas/up-to-the-hilt";
import type { SeaClaims, Speech, Step } from "../claiming";
import {
  battleWhy,
  breath,
  doorsWhy,
  HILT,
  jiro,
  labels,
  locals,
  lords,
  memories,
  moments,
  noOffence,
  offence,
  pictures,
  print,
  rules,
  shop,
  storeroom,
  tune,
  words as w,
} from "./up-to-the-hilt-words";

export { breath, HILT, jiro, labels, noOffence, offence, print, rules, shop };

function confidence(text: string, says: string): Step {
  return {
    text,
    choices: [{ says }],
    instead: (g, id) => ({ text, choices: [{ says, ...sim.noteAfter(g, id) }] }),
  };
}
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
    // Hold the battle goes straight to the first umpire page without a reply.
    speaker:
      index === 0
        ? {
            name: lords.name,
            portrait: pictures.battle.path,
            description: pictures.battle.description,
          }
        : lords,
    hideButton: true,
    choices: index === 0 ? [a, hit, b] : index === 1 ? [a, b, hit] : [hit, a, b],
  };
});
function mail(why: Speech, truth: string) {
  const answers = [truth, "There was a war. Nobody died.", "It was nice."];
  return {
    why,
    letter: { lines: [w.letter], answers: answers.map((label) => ({ label, reply: [] })) },
    replies: answers.map((line) => [
      "I read your letter out to everybody. They made me read this part twice.",
      line,
    ]),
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
  speakers: [jiro],
  peaceful: true,
  landing: sim.landing,
  beforeClaim: "always",
  onTalk: sim.onTalk,
  visit: sim.visit,
  aboard: sim.aboard,
  canOffer: sim.canOffer,
  quest: sim.quest,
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
          text: "A proper declaration of war needs a list of eleven grievances. Lord Isobe has written down his shadow. Under that he's put 'melon', and crossed it out. Help him finish the list, and he'll give you the island.",
          choices: [{ says: "What about the melon?", next: 1 }],
        },
        {
          text: w.isobe.melon,
          choices: [{ says: "Does he ever ask how you are?", after: w.isobe.grievance, next: 2 }],
        },
        confidence(w.isobe.sword, "Finish the list"),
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
        confidence(w.hatano.caterer, labels.quiet),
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
          choices: [{ says: "Have Tome put the holes in", who: tune, after: w.tome.tune }],
        },
      ],
    },
  ],
  conflict: {
    island: shop.island,
    invitation: sim.invitation,
    speaker: storeroom,
    where: { island: shop.island },
    prepare: (g, initial) => sim.prepare(g, initial, contest),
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
      {
        says: "Open the doors",
        as: "doors",
        after: w.oribe.key,
        log: w.doors,
        picture: pictures.doors,
      },
      { says: "Hold the battle", as: "battle", defer: true, picture: pictures.battle },
    ],
  },
  button: { at: "conflict", says: "DRAW!", result: "refused", after: w.draw },
  memories,
  people: {
    doors: mail(
      doorsWhy,
      "They'd all pawned their swords, and each of them thought he was the only one. I showed them.",
    ),
    battle: mail(
      battleWhy,
      "They'd all pawned their swords, and each of them thought he was the only one. I didn't tell them.",
    ),
  },
  perks: {
    doors: {
      name: "Open Hand",
      does: "Captains are more likely to talk before they fight. But everybody can see exactly how strong you are.",
    },
    battle: {
      name: "Hand on the Hilt",
      does: "A ship about as strong as yours may back down without a fight. If she calls your bluff, your first shot is late.",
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
        about:
          "Out of pawn, and sharp. It helps your crew with boarding. The first two swords ever pawned aren't for sale.",
        level: rules.level,
        coin: rules.sword,
        available: sim.inStock,
        fitted: () => false,
        fit: sim.buySword,
      },
    ],
  },
};
