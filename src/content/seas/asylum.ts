import * as sim from "../../sim/seas/asylum";
import * as water from "../../sim/seas/asylum-water";
import { ARCADIA } from "../arcadia";
import type { SeaClaims, Step } from "../claiming";
import {
  ask,
  HOST,
  house,
  inside,
  pictures,
  rules,
  SEA,
  solve,
  voices,
  W,
  wards,
  way,
} from "./asylum-words";
import { words as united } from "./the-united-words";

export const A = {
  afternoon: 0.25,
  letter: 3,
  year: 365,
  sight: 1.5,
  quilting: 0.94,
  hits: 3,
  wreckGap: 360,
  reach: 180,
  fogRadius: 540,
  fogX: 1280,
  fogY: -720,
  drowsy: 8,
  roundSeconds: 5,
  roundRadius: 180,
  repair: 8,
  food: 10,
  extra: 1,
  view: 2,
  markup: 0.03,
  weak: 0.85,
  ships: 48,
  perIsland: 1,
  favour: 6,
  frigate: 4,
  pace: 60,
  clearance: 360,
  broadside: 5,
  throwTime: 1,
  drag: 0.78,
  limit: 4,
  frigateLimit: 3,
  shot: 3,
  sound: 0.8,
  hiss: 0.12,
};
export const paint = {
  seam: "#806b93",
  paper: "#fffdfb",
  fog: "#bc98da",
  ink: "#372e49",
  light: "#fff5af",
  crayons: ["#cf4353", "#21854a", "#285ccd", "#e68625", "#9c379c"],
};
export const room = [
  house.mat,
  house.noise,
  voices.shit.greeting,
  house.stand,
  house.name,
  ask.inside,
  ...rules,
  W.shoe,
  house.vine,
  house.mouth,
  house.chair,
  house.why,
];
export const hearing: Step = {
  text: ask.ambrose,
  choices: [
    {
      says: "Hold the hearing here",
      after: [solve.hearing, solve.sorry, solve.discharged].join("\n"),
    },
    { says: W.stamped, after: W.stamp, use: "blank", log: united.form },
  ],
};
export const asylum: SeaClaims = {
  sea: SEA,
  former: "Lower Paperwork",
  home: ARCADIA,
  chart(world) {
    const region = world.regions.find((r) => r.name === SEA);
    for (const ward of wards) {
      const island = world.islands.find((i) => i.region === region?.id && i.name === ward.former);
      if (island) island.name = ward.island;
    }
  },
  colours: { plate: "#423455", words: paint.paper },
  plate: {
    wash: paint.paper,
    ink: paint.seam,
    opacity: 0.75,
    motifs: [
      "M-40 -40L40 40M-40 40L40 -40M-4 0a4 4 0 1 0 8 0a4 4 0 1 0 -8 0M-2 0h4M-36 -33l4 4m4 4l4 4m4 4l4 4m4 4l4 4M36 -33l-4 4m-4 4l-4 4m-4 4l-4 4m-4 4l-4 4",
    ],
  },
  contacts: wards.map(({ island, name, description, portrait, opening }) => ({
    island,
    name,
    description,
    portrait,
    greeting: voices[name].greeting,
    opening,
  })),
  firstAtAnchor: true,
  beforeClaim: "always",
  first: sim.first,
  onTalk: sim.finish,
  landing: sim.landing,
  welcome: sim.welcome,
  visit: sim.visit,
  aboard: sim.aboard,
  memories: Object.fromEntries(
    wards.map(({ name }) => [
      name,
      { greetings: { openHouse: voices[name].open, visitingHours: voices[name].keys } },
    ]),
  ),
  problems: [
    {
      island: "Arm's Length",
      steps: [
        { text: ask.tobiah, choices: [{ says: "Walk past the signs", next: 1 }] },
        {
          text: solve.closer,
          turns: [solve.closer, solve.dinner],
          choices: [{ says: "Stay for dinner", after: solve.crew }],
        },
      ],
    },
    { island: "Good Behaviour", steps: [hearing] },
    {
      island: "Tuesday",
      steps: [
        {
          text: ask.winifred,
          turns: [ask.winifred, solve.wait, solve.midnight],
          choices: [{ says: "Stay up until midnight", morning: true, after: solve.wednesday }],
        },
      ],
    },
    {
      island: "Nothing Wrong",
      steps: [
        {
          text: ask.bright,
          choices: [
            { says: "Give him a splinter", after: [solve.splinter, solve.applause].join("\n") },
          ],
        },
      ],
    },
    {
      island: "Up",
      steps: [
        {
          text: ask.linnet,
          choices: [{ says: "Let go", after: [solve.string, solve.mast].join("\n") }],
        },
      ],
    },
    {
      island: "Phantom",
      steps: [
        { text: ask.tarrow, choices: [{ says: "Find the wreck", next: 1, log: W.mark }] },
        {
          text: solve.left,
          where: { sea: SEA },
          choices: [{ says: W.scratch, after: solve.wreck }],
        },
      ],
    },
    {
      island: "Plus One",
      steps: [
        {
          text: ask.gus,
          instead: sim.gus,
          choices: [
            { says: "Play honestly", next: 1 },
            { says: "Lose on purpose", after: [solve.aces, solve.gus].join("\n") },
          ],
        },
        {
          text: 'You win a hand. "That one doesn\'t count," says Gus.',
          choices: [{ says: "Play on", after: [solve.aces, solve.gus].join("\n") }],
        },
      ],
    },
    {
      island: W.welcome,
      keepAsking: true,
      steps: [
        { text: ask.amble, choices: [{ says: W.inside, next: 1 }] },
        {
          text: house.mat,
          turns: [...room, house.form],
          speaker: inside,
          skip: "Walk out",
          choices: [{ says: "Sign", after: house.signed, log: house.name }],
        },
      ],
    },
  ],
  button: {
    at: { island: W.welcome, step: 1 },
    says: "KILL shit",
    result: "works",
    as: "unplugged",
    after: [house.plug, house.picture, house.thanks, house.dot].join("\n"),
    log: house.name,
  },
  wares: {
    Phantom: [
      {
        name: "Fit quilting",
        about:
          "Padding for the hull. It stops the first three hits in any fight, and makes the ship a little slower.",
        coin: 650,
        level: 0,
        item: "quilting",
        fitted: water.quilted,
        fit: water.fit,
      },
    ],
  },
  canOffer: sim.canOffer,
  activities: sim.activities,
  onAnswer: sim.answer,
  onClaim: sim.onClaim,
  conflict: {
    island: HOST,
    occupied: (g, island) => sim.facts(g)?.claimedHost === island,
    invitation: way.invite,
    text: way.choice,
    prepare: water.wayOut,
    choices: [
      { says: "Open House", as: "openHouse", after: way.open, picture: pictures.open },
      { says: W.keys, as: "visitingHours", after: way.keys, picture: pictures.keys },
    ],
  },
  perks: {
    openHouse: {
      name: "Open House",
      does: "Every harbour gives you shelter, food and small repairs for nothing. Your own islands do the same for strangers, so they get through more food.",
    },
    visitingHours: {
      name: W.keys,
      does: "You can lock up captains that you've beaten. It weakens their side, but they eat from your stores, harbours charge you more, and every power likes you less.",
    },
  },
  rememberAt: ["The Pile"],
  beforeLanding: "unrecorded",
  onAnchor: water.anchor,
  onTick: water.tick,
  effects: water.effects,
  markup: water.markup,
  sheltered: water.sheltered,
  absorbHit: water.absorbHit,
  opposition: water.opposition,
  victory: water.victory,
  onBattle(g, how) {
    if (how !== "round") {
      const f = sim.facts(g);
      if (f) delete f.hits;
    }
    return [];
  },
  valid: sim.valid,
};
