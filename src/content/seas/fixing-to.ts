import { patch } from "../../sim/seas/fittings";
import * as porch from "../../sim/seas/fixing-to";
import { activities, unfinished } from "../../sim/seas/fixing-to-rewards";
import { leak, message, reply, sail, tick } from "../../sim/seas/fixing-to-water";
import type { SeaClaims } from "../claiming";
import {
  harlan,
  minePicture,
  nobodyPicture,
  OURS,
  porchFace,
  purl,
  rules,
  SEA,
  second,
  THEIRS,
  W,
  why,
} from "./fixing-to-words";

function people(i: 0 | 1) {
  const [question, ...options] = why[i];
  const reply = i === 0 ? W.visitors : W.soup;
  return {
    why: {
      speaker: purl,
      lines: [question],
      answers: options.map((label) => ({ label, reply: [] })),
    },
    letter: { lines: [W.letter], answers: W.post.map((label) => ({ label, reply: [] })) },
    replies: W.post.map(() => [reply]),
  };
}

export const fixingTo: SeaClaims = {
  sea: SEA,
  former: "The Leaning Sea",
  chart(world) {
    const region = world.regions.find((r) => r.name === SEA);
    if (!region) throw Error(SEA);
    for (const island of world.islands.filter((i) => i.region === region.id)) {
      if (island.name === "Somebody's Orchard") island.name = OURS;
      if (island.name === "Warm Spoon") island.name = THEIRS;
    }
  },
  colours: { plate: "#253965", words: "#fff2c9" },
  plate: {
    wash: "#162753",
    ink: "#ffe9af",
    opacity: 0.48,
    motifs: [
      "M-40 -40H40V40H-40Z M-35 -35L35 35M35 -35L-35 35",
      "M0 -40L40 0L0 40L-40 0Z M-8 0Q0 -24 8 0Q0 24 -8 0Z",
    ],
  },
  contacts: [
    {
      island: OURS,
      ...porchFace(harlan),
      greeting: W.helloH,
      scene: W.seat,
    },
    {
      island: THEIRS,
      ...porchFace(purl),
      greeting: W.helloP,
      scene: W.porch,
    },
  ],
  peaceful: true,
  welcome: porch.welcome,
  visit: porch.book,
  landing: porch.landing,
  beforeClaim: "always",
  aboard: porch.aboard,
  onTalk: porch.onTalk,
  onAnchor: porch.onAnchor,
  onSail: sail,
  onTick: tick,
  message,
  replyToMessage: reply,
  leak,
  memories: {
    [purl]: {
      force: [W.force],
      grudge: W.grudge,
      bought: W.bought,
      amends: { label: W.board, lines: [W.amends] },
      greetings: { doubt: W.mineP, corrected: W.nobodyP },
      second: { doubt: { lines: [second[1][0]] }, corrected: { lines: [second[1][1]] } },
    },
    [harlan]: {
      greetings: { doubt: W.mineH, corrected: W.nobodyH },
      second: { doubt: { lines: [second[0][0]] }, corrected: { lines: [second[0][1]] } },
    },
  },
  problems: [{ island: THEIRS, steps: [porch.chair()] }],
  canOffer: (g) => !g.seas[SEA]?.facts.oiled,
  business: porch.business,
  conflict: {
    island: OURS,
    occupied: (g, id) => g.seas?.[SEA]?.facts?.priorHost === id,
    where: { island: OURS },
    invitation: W.invitation,
    text: W.whose,
    choices: [
      { says: W.mineLabel, as: "doubt", after: W.rhyme, picture: minePicture },
      { says: W.nobodyLabel, as: "corrected", after: W.six, picture: nobodyPicture },
    ],
    prepare: porch.meeting,
  },
  onAnswer: porch.onAnswer,
  onLoss: patch.onLoss,
  onClaim: porch.onClaim,
  onSolved: porch.solved,
  unfinished,
  activities,
  button: {
    at: "conflict",
    says: W.drink,
    result: "works",
    unseen: true,
    after: [W.take, W.holeTwo].join("\n"),
    log: W.log,
  },
  perks: {
    doubt: { name: W.doubt, does: W.doesDoubt },
    corrected: { name: W.correct, does: W.doesCorrect },
  },
  whyAt: THEIRS,
  people: { doubt: people(0), corrected: people(1) },
  effects(g, effects) {
    const f = g.seas[SEA]?.facts;
    if (f?.board === g.called) effects.speed *= rules.boardSpeed;
    if (f?.rudder === g.called) effects.turn = 0;
  },
  wares: {
    [OURS]: [
      {
        level: rules.patchLevel,
        coin: rules.patchCoin,
        item: "quilt",
        name: W.patch,
        about: W.about,
        available: (g) => !!g.seas[SEA]?.facts.safe,
        ...patch.sale(W.fitted),
      },
    ],
  },
  valid: porch.valid,
};
