import * as sim from "../../sim/seas/breathes-out";
import type { Answer, SeaClaims, Step } from "../claiming";
import { SEA_LEVELS } from "../levels";
import { OPPOSITE } from "../names";
import { asks, locals, outcomes, pages, words as w } from "./breathes-out-words";
import { links } from "./sea-links";

export const rules = {
  seat: { id: 197, x: 0, y: -1800 },
  centre: { x: 500, y: -1900 },
  mouth: 145,
  line: 260,
  haul: 0.48,
  longHaul: 0.32,
  partAfter: 12,
  partChance: 0.09,
  rocks: [
    [-2500, 200],
    [2400, 600],
    [700, -2300],
  ] as const,
  shoal: 54,
  damage: 9,
  clear: 4,
  pressure: 13,
  reach: 1200,
  patrol: 260,
  watch: 80,
  hail: 110,
  range: 350,
  return: 45,
  beam: 30,
  halfWidth: 0.23,
  lamp: 540,
  near: 190,
  stars: 150,
  letter: 17,
  projection: 470,
  hic: 9,
  yard: 1,
  rockSeconds: 1,
  approach: 5,
  clueCount: 3,
  dozen: 12,
  horn: 15,
  audible: 3600,
  shove: 22,
  wind: 1.55,
  quiet: 0.92,
  sail: 0.8,
  notice: 0.44,
  bite: 0.18,
  odds: 0.15,
  quietAfter: 10,
  whisper: 45,
  midnight: 0.8,
  far: 2000,
};
export const labels = {
  nick: "Slippers",
  crew: "The first hand, whispering",
  wind: "There's a warm wind blowing. It's only the wind, probably.",
  coat: "It's only somebody in your coat, probably.",
  breath: "A warm breath blows in off the water. It doesn't stop.",
  mouth: "The Mouth",
  beam: "FREE FRUNKLE",
  ceiling: "FREE FRUNKLE drifts across the ceiling, lit from under the sea.",
  hush: "Everybody here whispers.",

  log: "I've been listening to that breath on the water. I don't think it's breathing. It sounds like the start of something.",
  book: "The Little Shed",
  slam: "(All the shutters bang at once.) Tibb: That frightened it. Go back a page, and say something nicer.",
  house: [
    "There's one more window than last time.",
    "There's one stair fewer than last time.",
    "The front door is nearer the quay than it was last time.",
  ],
  boarded: "One window is boarded up, and one shutter is in a sling.",
  flattered:
    "Tibb says that the house is flattered to be bought. It tells everybody what it went for.",
  bare: "There's only bare rock here now. Lean over the side to talk to the ghosts.",
  carpet: "A neat house. The carpet has been taken up, now that nobody has to be quiet.",
  paid: "You bought us, and we're you, so we've paid ourselves. The money was shit.",
  bruised: "You beat us up, and we're you, so we beat ourselves up. It wasn't even a good fight.",
  nod: (name: string) => `${name} nods to the ghosts. They nod back.`,
  roll: "Hear the ghosts",
  lean: "Lean over the side",
  told: "There it is. That's the one I wouldn't tell you about. Told you it was stupid.",
  titles: {
    edge: "Edge.",
    cannon: "Cannon.",
    rock: "Rock.",
    drink: "The drink.",
    bed: "The *bed*.",
    checked: "They *checked*.",
    noodles: "Noodles.",
    early: "You're early.",
  },
  more: (n: number, what: string) =>
    n === 9 && what === "Edge." ? "And nine more Edges." : `And ${n} more ${what.slice(0, -1)}s.`,
  rule: (name: string, n: number) => `${name} Chair ${n}`,
  smug: (winner: string) => `${winner} is still smug.`,
  take: "Take the necklace",
  hat: "Moll has sent your hat back, with her compliments.",
  seal: "Seal the bell with bitumen",
  sealed: "The diving bell is sealed with bitumen, and it doesn't leak.",
  jar: "Open the jar",
  opened: "You opened the jar of silence on Moan, and Hob's foghorn stopped.",
  warning: "Once the Light goes in, it stays in. There is no getting it out again.",
  invite:
    "You hold every island here but Bated. Agnes Hark has put the kettle on, and is waiting for you there.",
  file: "Read the file",
  hard: "People have written to me about you. Another ship will join me if we fight. If we don't, it will be a longer tow.",
  matches: "I've read about the temple. If you have any matches on you, kindly sign here for them.",
  respect:
    "I see that you let a whole sea hate you, so that they would stop hating one another. That's a difficult job. I do respect it.",
  hm: "It says here that you go racing along the edge of the disc. Hm.",
  note: (name: string) =>
    `I see that you have taken ${name}. I have the date, if you've forgotten it.`,
  counter: {
    netting:
      "You win your fights by boarding people. I have hung netting round my ship, so that you can't.",
    copper:
      "You win your fights by being quick. I have put copper on my hull, and a chaser on the bow.",
    strakes:
      "You win your fights with guns. I have had strakes put on, so that you'll need more of them.",
  },
  foe: "Agnes Hark",
  escort: "Agnes's guard",
  patrol: "An unlit patrol",
  rock: "That was a false light, and there's a rock under it. The real Light turns. The false ones don't.",
  offer: "Tow the Light",
  fight: "Refuse and fight",
  suggest: "It might be a word.",
  rope: "Take the line",
  cast: "Let go",
  towFrom:
    "Take the line at The Light. Tow it to the Mouth, where the warm air comes up in the middle of the sea, and let go.",
  parted: "The tow line has snapped. Come alongside the Light to pick it up again.",
  pick: "Pick up the line",
  outside: "You're towing the Light. Take it to the Mouth, in the middle of the sea.",
  silence: "Say nothing",
  hello: "Hello",
  agnes: "Have Agnes answer",
  hicHello: "Hel... *hic*... lo?",
  horn: "Blow the foghorn",
  blast: "Every ship for miles heard that. The small ones are keeping their distance.",
  push: "Ask for a shove",
  bites: ["The goose bites a boarder.", "The goose bites one of the crew."] as const,
  sandwich: "The goose eats a sandwich. Nobody offered it one.",
};
const [agnes, light, moll, oriel, house, hob, ines, wren, jory] = locals;
const jar: Answer = {
  says: labels.jar,
  use: "silence",
  after: w.jar,
  log: labels.opened,
  morning: true,
  remember: 0,
};
const page = ([text, bad, good]: (typeof pages)[number], index: number): Step => {
  return {
    text,
    scene: labels.book,
    choices: [
      { says: bad, after: labels.slam, next: index + 1 },
      {
        says: good,
        ...(index + 1 === pages.length ? { after: w.last, log: w.asleep } : { next: index + 2 }),
      },
    ],
  };
};
export const breathesOut: SeaClaims = {
  sea: OPPOSITE,
  former: OPPOSITE,
  chartOrder: 166,
  chart: sim.chart,
  colours: { plate: "#000000", words: "#ffffff" },
  contacts: locals,
  first: sim.first,
  firstAtAnchor: true,
  beforeClaim: "always",
  visit: sim.visit,
  welcome: sim.welcome,
  onAnchor: sim.onAnchor,
  aboard: sim.aboard,
  onTalk: sim.onTalk,
  memories: {
    [house.name]: { force: [labels.boarded], bought: labels.flattered },
    [light.name]: { force: [labels.bruised], bought: labels.paid },
  },
  problems: [
    {
      island: light.island,
      steps: [
        {
          text: asks.ghosts,
          choices: [{ says: "Spend the night", next: 1, morning: true }],
          instead: sim.ghostAsk,
        },
        { text: w.alone, choices: [{ says: "Give them the chair" }], instead: sim.ruling },
      ],
    },
    {
      island: moll.island,
      steps: [
        { text: asks.moll, choices: [{ says: "Go and lose it", next: 1 }] },
        {
          where: "anywhere",
          text: "You've still got your hat on. Go on, over the side with it. It'll find its own way to my beach.",
          choices: [{ says: "Lose the hat", after: w.hat, unseen: true, log: w.moll }],
        },
      ],
    },
    {
      island: oriel.island,
      steps: [
        { text: asks.oriel, choices: [{ says: "Sit in for her", next: 1 }] },
        {
          text: asks.dole,
          speaker: {
            name: "Mr. Dole",
            description: "The front step shows through Mr. Dole and his new coat.",
            portrait: "contacts/breathes-out/dole.jpg",
          },
          choices: [{ says: w.fortune, after: w.dole }],
        },
      ],
    },
    {
      island: house.island,
      hurt: "contacts/breathes-out/house-boarded.jpg",
      steps: [
        { text: asks.tibb, choices: [{ says: "Read The Little Shed", next: 1 }] },
        ...pages.map(page),
      ],
    },
    {
      island: hob.island,
      steps: [
        { text: asks.hob, choices: [{ says: "Ask him to miss one night", next: 1 }, jar] },
        {
          text: "All right. One night. I've put the cover on the horn. Sit down here with me, and we'll hear how smug he is.",
          choices: [{ says: "Listen with Hob", morning: true, after: w.silent }, jar],
        },
      ],
    },
    {
      island: ines.island,
      steps: [
        { text: asks.ines, choices: [{ says: "Check the sums", next: 1 }] },
        {
          text: "THE SUMS ARE RIGHT? THEN WHAT'S WRONG? ALL IT SAYS AT THE TOP IS 'BREATH'.",
          choices: [{ says: "Cross out Breath", after: w.sums, unseen: true, log: w.ines }],
        },
      ],
    },
    {
      island: wren.island,
      steps: [
        { text: asks.wren, choices: [{ says: "Open the door", next: 1 }] },
        {
          scene: w.outside,
          text: w.sandwich,
          choices: [{ says: "Offer the goose a sandwich", after: w.goose, unseen: true }],
        },
      ],
    },
    {
      island: jory.island,
      steps: [
        { text: asks.jory, choices: [{ says: "Go down in the bell", next: 1 }] },
        {
          text: "Mind the drip. My bell leaks, so you'll have to come up halfway for some air.",
          choices: [{ says: "Come up for air and go down again", next: 2 }],
        },
        { text: w.bottom, choices: [{ says: "Fetch the boots", after: w.boots }] },
      ],
    },
  ],
  canOffer: sim.canOffer,
  business: sim.business,
  gifts: [links.note],
  activities: sim.activities,
  conflict: {
    island: agnes.island,
    invitation: labels.invite,
    text: w.eight,
    prepare: sim.prepare,
    choices: [
      {
        says: labels.cast,
        as: "cork",
        after: w.fits,
        picture: outcomes.cork,
        unseen: true,
        log: w.receipt,
      },
      {
        says: labels.hello,
        as: "word",
        after: w.smile,
        picture: outcomes.hello,
        unseen: true,
        log: w.blessing,
      },
      { says: labels.agnes, as: "word", after: w.agnes, picture: outcomes.hello, log: w.blessing },
    ],
  },
  button: { at: "conflict", says: "BOO", result: "works", after: w.gasp, unseen: true },
  perks: {
    word: {
      name: "On Speaking Terms",
      does: "Once a visit to each sea, ask the water for a shove. It also talks when you're sneaking.",
    },
    cork: {
      name: "Not a Word",
      does: "Other ships notice you later. Your own ships go slower outside the Reasonable Sea.",
    },
  },
  wares: {
    [hob.island]: [
      {
        item: "foghorn",
        name: "Fit a foghorn",
        about: "Small craft keep clear of you for a while. Everybody for miles hears it.",
        coin: 180,
        level: SEA_LEVELS[6],
        gives: { gear: "foghorn" },
      },
    ],
  },
  onSail: sim.onSail,
  onAnswer: sim.onAnswer,
  onClaim: sim.onClaim,
  onBattle: sim.onBattle,
  onLoss: sim.onLoss,
  beforeLanding: "unrecorded",
  onTick: sim.onTick,
  valid: sim.valid,
};
