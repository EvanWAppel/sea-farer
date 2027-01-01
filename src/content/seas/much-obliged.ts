import { lance } from "../../sim/seas/fittings";
import { graffiti } from "../../sim/seas/free-frunkle";
import * as sim from "../../sim/seas/much-obliged";
import * as water from "../../sim/seas/much-obliged-water";
import { ARCADIA } from "../arcadia";
import type { SeaClaims } from "../claiming";
import {
  CASTLE,
  ink,
  labels,
  locals,
  outcomes,
  rules,
  SEA,
  shores,
  words as w,
} from "./much-obliged-words";

export const muchObliged: SeaClaims = {
  sea: SEA,
  home: ARCADIA,
  former: "Sea of Adequate Tranquility",
  chartOrder: 172,
  chart: sim.chart,
  colours: { plate: ink.dark, words: ink.paper },
  plate: {
    wash: ink.paper,
    ink: ink.dark,
    opacity: 0.42,
    motifs: ["M-8 0Q0 -12 8 0Q0 12 -8 0M0 -6V6", "M-9 4H9L7 -4L3 1L0 -7L-3 1L-7 -4Z"],
  },
  contacts: shores.map((shore, i) => {
    const local = locals[i < 3 ? i : i + 1];
    if (!local) throw Error("Missing noble");
    return {
      ...shore,
      name: i === 4 ? labels.guy : local.name,
      greeting: i === 4 ? w.bow : local.greeting,
    };
  }),
  contact: sim.contact,
  first: sim.first,
  firstAtAnchor: true,
  beforeClaim: "always",
  landing: sim.landing,
  onTalk: sim.onTalk,
  aboard: sim.aboard,
  onAnchor: sim.anchor,
  visit: sim.visit,
  beforeLanding: "remember",
  onTick: water.tick,
  onSail: water.sail,
  onBattle: water.battle,
  boarding: (g) => (g.seas[SEA]?.facts.sword ? rules.sword : 1),
  onAnswer: sim.finish,
  onLoss: lance.onLoss,
  onClaim: sim.claimed,
  business: sim.business,
  valid: sim.valid,
  problems: [
    {
      island: "Forty Kings",
      steps: [{ text: w.lady, instead: sim.resume, choices: [{ says: labels.show }] }],
    },
    {
      island: "Tilt",
      steps: [
        {
          text: w.nan,
          turns: [locals[3].greeting, w.nan, w.giant],
          choices: [{ says: w.wind, after: [w.dropped, w.arms].join("\n") }],
        },
      ],
    },
    {
      island: "Swoon",
      steps: [{ text: w.gerald, choices: [{ says: w.armour, after: [w.go, w.women].join("\n") }] }],
    },
    {
      island: "Margin",
      steps: [
        {
          text: w.guy,
          choices: [{ says: "Carry it the last yard", after: [w.daisy, labels.trip].join("\n") }],
        },
      ],
    },
    {
      island: "Lists",
      steps: [{ text: w.fanshaw, instead: sim.lists, choices: [{ says: w.emperor }] }],
    },
    {
      island: "Favour",
      steps: [
        { text: w.joan, choices: [{ says: w.return, after: [w.silence, w.washed].join("\n") }] },
      ],
    },
    {
      island: "Blot",
      steps: [
        {
          text: w.fig,
          instead(g) {
            return { ...this, turns: [graffiti(g, labels.page).join(" "), w.spacing, w.fig] };
          },
          choices: [{ says: w.walls, after: [w.edges, w.abbot].join("\n") }],
        },
      ],
    },
    {
      island: "Arrears",
      steps: [{ text: w.marjory, choices: [{ says: w.date, after: w.inflation }] }],
    },
  ],
  wares: {
    Lists: [
      {
        item: "lance",
        name: "Lance",
        level: rules.level,
        coin: rules.lance,
        about: "Ram a ship by sailing up to it, bow first.",
        ...lance.sale("There's a lance on your bowsprit now. Mind where you point it."),
      },
    ],
  },
  conflict: {
    island: CASTLE,
    invitation: labels.invite,
    text: w.beaten,
    prepare: sim.joust,
    occupied: sim.defeated,
    choices: [
      {
        as: "line",
        says: "Let the snail have him",
        after: w.money.replaceAll(" / ", "\n"),
        picture: outcomes.line,
      },
      { as: "curse", says: "Take the curse off him", after: w.coat, picture: outcomes.curse },
    ],
  },
  button: {
    at: "conflict",
    says: "THROW THE SNAIL",
    result: "refused",
    after: [w.tap, w.scream, w.windAgain].join("\n"),
  },
  perks: {
    line: { name: "Next in Line", does: "Knights come to help when you're attacked. Wages go up." },
    curse: {
      name: "Long Live Me",
      does: "If you're sunk, you get up where you fell. You collect interest from every island. Watch out for the snail.",
      active: water.cursed,
    },
  },
};
