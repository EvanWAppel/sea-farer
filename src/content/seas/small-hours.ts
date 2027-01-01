import {
  aboard,
  afterBattle,
  anchor,
  answer,
  canOffer,
  confess,
  contest,
  extra,
  first,
  handOver,
  onTalk,
  pass,
  poem,
  startPoem,
  valid,
} from "../../sim/seas/small-hours";
import type { SeaClaims, Speaker } from "../claiming";
import { spoken } from "../dialogue";
import * as W from "./small-hours-words";

const { asks, labels: L } = W;
function voice(name: string): Speaker {
  return { name, portrait: "", description: name };
}
const contacts = W.people.map(({ greetings, ...p }) => ({
  ...p,
  ...(p.island === "Lintel" ? { scene: W.frost, opening: W.frost } : {}),
}));
export const smallHours: SeaClaims = {
  sea: W.sea,
  former: W.former,
  contacts,
  colours: { plate: W.chart.blue, words: W.chart.gold },
  plate: {
    wash: W.chart.blue,
    ink: W.chart.gold,
    motifs: ["M-6 0H6M-3 -5L3 5M-3 5L3 -5", "M0 -5L1 -1L5 0L1 1L0 5L-1 1L-5 0L-1 -1Z"],
  },
  memories: Object.fromEntries(W.people.map((p) => [p.name, { greetings: p.greetings }])),
  first,
  beforeClaim: "always",
  aboard,
  activities: (game, _tools, here) => extra(game, here),
  canOffer,
  beforeLanding: "remember",
  onAnchor: anchor,
  onTalk,
  onAnswer: answer,
  onTick: pass,
  onBattle: afterBattle,
  valid,
  wares: { Tinder: ["lamp"] },
  problems: [
    {
      island: "Lintel",
      steps: [
        { scene: W.frost, text: asks.Peg, choices: [{ says: "Shut the door", next: 1 }] },
        {
          text: W.door,
          choices: [
            { says: W.verse, next: 2 },
            { says: "Beat Peg in verse", after: L.retry, next: 1 },
          ],
        },
        { text: W.retort, choices: [{ says: "Let Peg in", after: W.won }] },
      ],
    },
    {
      island: "Darn",
      steps: [
        {
          text: asks.Mittens,
          choices: [
            {
              says: "Put on the old coat and go in",
              after: W.tailor,
              picture: W.pictures.tailor,
              who: voice("The tailor"),
              next: 1,
            },
          ],
        },
        {
          text: "Have you found him? Send him out. And if you wanted to leave that old coat in there, I wouldn't say a word.",
          choices: [{ says: "Fetch the tailor out", after: W.coat, picture: W.pictures.tailor }],
        },
      ],
    },
    {
      island: "Coalhole",
      steps: [
        {
          text: asks["Mr. Switch"],
          instead: confess,
          choices: [{ says: L.biscuit, after: W.confessions.biscuit }],
        },
      ],
    },
    {
      island: "Pantry",
      steps: [
        { text: asks["Ma Grumble"], choices: [{ says: L.pantry, next: 1 }] },
        { text: L.sonList, instead: contest, choices: [{ says: L.pantry }] },
      ],
    },
    {
      island: "Log",
      steps: [
        { text: asks.Bertram, choices: [{ says: "What would help?", after: W.help, next: 1 }] },
        {
          where: { island: "Lintel" },
          scene: W.frost,
          text: W.field,
          speaker: voice(L.field),
          choices: [
            { says: L.pick, after: W.morning.join("\n"), unseen: true, morning: true, next: 2 },
          ],
        },
        { text: L.kiss, choices: [{ says: "Feed Bertram a handful", after: W.back, next: 3 }] },
        { text: L.stick, choices: [{ says: L.give, after: W.sledge, next: 4 }] },
        { text: W.presents, choices: [{ says: "Keep the rest", after: W.rest }] },
      ],
    },
    {
      island: "Nearly",
      steps: [
        {
          text: asks.Skrit,
          choices: [{ says: "Give him a colander. How many holes?", after: W.holes }],
        },
      ],
    },
    {
      island: "Spotless",
      steps: [
        { text: asks["Mrs. Tidy"], choices: [{ says: "Stand for inspection", next: 1 }] },
        {
          text: W.straw,
          scene:
            "Mrs. Tidy picks the messiest of your crew and opens them up with the good scissors. They're full of straw.",
          choices: [{ says: "Look inside", after: W.float, who: voice("One of the crew") }],
        },
      ],
    },
    {
      island: "Tinder",
      steps: [
        { text: asks.Ash, choices: [{ says: "Watch the goat", after: W.bed, next: 1 }] },
        {
          text: W.watch,
          speaker: voice(L.goat),
          choices: [{ says: "Sit on your hands", morning: true }],
        },
      ],
    },
  ],
  conflict: {
    island: "Flue",
    where: { sea: W.sea },
    speaker: { name: L.quay, ...W.quayPortrait },
    text: W.eight,
    turns: [spoken(L.switch, W.eight), spoken(L.grug, W.chimney)],
    prepare: (game, conflict, perks) => poem(game, perks) ?? conflict,
    choices: [
      {
        says: L.hand,
        as: "handed",
        after: W.bag,
        picture: W.pictures.sack,
        who: W.people[0],
        act: handOver,
      },
      { says: L.write, as: "forgiven", act: startPoem },
    ],
  },
  button: {
    at: "conflict",
    says: "BURN THE GOAT",
    result: "works",
    as: "goat",
    after: W.burn,
    picture: W.pictures.goat,
  },
  perks: {
    handed: {
      name: L.reward,
      does: "The monsters punish your enemies, and sometimes your crew.",
    },
    forgiven: {
      name: "Let Off",
      does: "Once in each sea, you’re let off a fine or a search. Beaten enemies keep some cargo.",
    },
  },
};
