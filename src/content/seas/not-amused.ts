import * as local from "../../sim/seas/not-amused";
import type { SeaClaims } from "../claiming";
import {
  enoch,
  flint,
  grieve,
  hurts,
  later,
  letter,
  names,
  notices,
  pictures,
  queen,
  rules,
  SEA,
  words as w,
  why,
} from "./not-amused-words";

const pip = {
  name: w.pip,
  portrait: "contacts/not-amused/pip.jpg",
  description: "Pip, a boy of nine in a black coat and white collar, bites his lip on the quay.",
};

function amends(name: keyof typeof hurts, label: string) {
  const { force, won } = hurts[name];
  return { force: [force], amends: { label, costs: { coin: 25 }, lines: [won] } };
}
function second(lines: readonly [string, string], speaker: string) {
  return { public: { speaker, lines: [lines[0]] }, private: { speaker, lines: [lines[1]] } };
}
function mail(side: 1 | 2) {
  const open = side === 1;
  const news = open
    ? "A boy called Pip came to Arcadia on a school trip. He got the giggles at the statue, and they had to take him away."
    : "A Miss Grieve came to Arcadia, alone, for one afternoon. She asked me if I had a cupboard. I said that she could use the one with the coats in it, and she came out looking much better.";
  return {
    why: {
      speaker: w.pip,
      scene: w.quay,
      lines: [why[0][side]],
      answers: why.slice(1).map((row) => ({ label: row[0], reply: [row[side]] })),
    },
    letter: {
      lines: ["Is it true that there's a place where nobody's allowed to laugh?", letter],
      answers: [
        {
          label: "Tell her straight",
          reply: [
            open
              ? "It was true. Then the Queen laughed at a funeral, and so did everybody else, and now they're allowed."
              : "They aren't allowed to, no. Something happened at Composure, and I can't tell you what.",
          ],
        },
        {
          label: "Leave something out",
          reply: [
            open
              ? "They laugh now. They weren't allowed to before."
              : "They don't laugh in public, no.",
          ],
        },
        { label: "Say it was nice", reply: ["It was nice."] },
      ],
    },
    replies: [open ? [news] : ["Oh. I did want to know.", news], [news], [news]],
  };
}
export const notAmused: SeaClaims = {
  sea: SEA,
  speakers: [pip],
  former: "The Expected Hill",
  chartOrder: 176,
  chart: local.chart,
  colours: { plate: rules.ink, words: rules.paper },
  plate: {
    wash: rules.paper,
    ink: rules.ink,
    opacity: 0.74,
    motifs: [
      "M-13 12Q0 9 13 12M-3 11Q2 4 0-9Q4 3 3 11M-14 8Q-14-14 1-10Q15-11 14 9M-11 6Q-10-8 0-10Q11-9 11 5M-7 4Q-6-7 0-10Q8-6 7 4M-4 0L0-10L4 0",
      "M-8 0Q0-2 8 0M-5 3H4",
    ],
  },
  contacts: [
    {
      island: "Composure",
      name: names.Composure,
      description:
        "Queen Honoria sits in black beside Gravy, a stuffed terrier in a big black bow.",
      portrait: "contacts/not-amused/honoria.jpg",
      greeting: queen.greeting,
    },
    {
      island: "Crape",
      name: names.Crape,
      description:
        "Enoch Sallow rests his black hands on the dye vat. A yellow sheep peeks round the corner.",
      portrait: "contacts/not-amused/enoch.jpg",
      greeting: "Good afternoon, and I'm sorry for your loss.",
    },
    {
      island: "Long Face",
      name: names["Long Face"],
      description: "Miss Grieve looks over her glasses as rows of pupils practise looking solemn.",
      portrait: "contacts/not-amused/grieve.jpg",
      greeting: "Chins down, girls, we have a visitor.",
    },
    {
      island: "Hold Still",
      name: names["Hold Still"],
      description:
        "Septimus Flint peers out from under the camera cloth. King Wilf pulls faces in the photographs.",
      portrait: "contacts/not-amused/flint.jpg",
      greeting:
        "Don't move. Don't breathe. You've walked into the middle of a photograph, and I've only counted to nine.",
    },
  ],
  memories: {
    [names.Composure]: {
      greetings: { public: queen.public, private: queen.private },
      second: second(later.queen, names.Composure),
    },
    [names.Crape]: amends("Enoch Sallow", "Bring back the yellow wool"),
    [names["Long Face"]]: {
      ...amends("Miss Grieve", "Go back to the school"),
      second: second(later.pip, w.pip),
    },
    [names["Hold Still"]]: {
      ...amends("Septimus Flint", "Sit for eleven seconds"),
      second: second(later.flint, names["Hold Still"]),
    },
  },
  beforeClaim: "always",
  landing: local.landing,
  onTalk: local.onTalk,
  welcome: local.welcome,
  visit: local.visit,
  people: { public: mail(1), private: mail(2) },
  problems: [
    {
      island: "Crape",
      steps: [
        {
          text: enoch.sheep,
          choices: [
            {
              says: "Take the sheep",
              next: 1,
              give: [w.yellow],
              log: "Take the yellow sheep to any island you hold. Arcadia will do.",
            },
          ],
        },
        {
          text: w.ashore,
          where: "anywhere",
          instead: local.deliver,
          choices: [{ says: w.sheepHere, take: [w.yellow], picture: pictures.sheep }],
        },
      ],
    },
    {
      island: "Long Face",
      steps: [
        {
          text: grieve.pip,
          choices: [
            { says: "Take Pip past the last buoy", next: 1, give: [w.pip], picture: pictures.buoy },
          ],
        },
        {
          where: "anywhere",
          scene: notices.buoy,
          text: w.hat,
          // Taking Pip has no reply. The first page beyond the buoy shows the scene.
          speaker: {
            name: pip.name,
            portrait: pictures.buoy.path,
            description: pictures.buoy.description,
          },
          choices: [
            {
              says: "Let Pip laugh",
              after: grieve.laugh,
              picture: pictures.buoy,
              next: 2,
              log: "Pip laughed for an hour. Take him home to Long Face.",
            },
          ],
        },
        {
          text: grieve.back,
          choices: [
            { says: "Bring Pip home", take: [w.pip], after: grieve.home, picture: pictures.buoy },
          ],
        },
      ],
    },
    {
      island: "Hold Still",
      steps: [
        {
          text: flint.task,
          choices: [
            { says: "The medals", after: flint.wrong, next: 0 },
            { says: "He's looking out of the picture", after: flint.found },
          ],
        },
      ],
    },
  ],
  canOffer: local.canOffer,
  activities: local.activities,
  onAnswer: local.answer,
  conflict: {
    island: "Composure",
    invitation: w.tea,
    prepare: local.prepare,
    text: w.voice,
    choices: [
      { says: w.service, as: "public", after: queen.right, picture: pictures.service },
      { says: w.door, as: "private", after: queen.right, log: w.private, picture: pictures.door },
    ],
  },
  button: {
    at: "conflict",
    says: "LET OFF THE OTHER ONE",
    result: "refused",
    after: w.anthem,
    picture: pictures.anthem,
    unseen: true,
  },
  perks: {
    public: {
      name: "Comic Relief",
      does: "Your crews cheer up quickly after anything bad. Threats and demands work less well, because people have heard about the dog.",
    },
    private: {
      name: "Discreet",
      does: "Once in each new place, somebody tells you a price that they shouldn't. You can't tell anybody what happened at Composure.",
    },
  },
  wares: {
    Crape: [
      {
        name: w.sails,
        item: "black-sails",
        coin: 250,
        level: 1,
        about: `${enoch.sails} They make the ship slower. Patrols and toll-takers let you pass until you fire.`,
        fit: (g, t) => local.fit(g, t, notAmused),
        fitted: local.owned,
      },
    ],
  },
  effects: local.effects,
  onAnchor: local.anchor,
  onSail: local.sail,
  onTick: local.salute,
  valid: local.valid,
};
