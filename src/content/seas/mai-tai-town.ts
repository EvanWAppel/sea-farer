import {
  business,
  collect,
  encounter,
  finish,
  finishEncounter,
  passTown,
  ready,
  tasters,
  validTown,
} from "../../sim/seas/mai-tai-town";
import type { SeaClaims } from "../claiming";
import { spoken } from "../dialogue";
import { DRIVES, REFITS } from "../drives";
import { guests, lines, outcomes, RESORT as R, TOWN, W } from "./mai-tai-words";

const [delphine, lenny] = guests;
export const maiTaiTown: SeaClaims = {
  sea: TOWN,
  former: "Nobody's Turn",
  contacts: guests,
  gifts: [W.stool, W.fruit],
  beforeLanding: "remember",
  colours: { plate: "#ffda96", words: "#163e48" },
  plate: {
    wash: "#ffe2ae",
    ink: "#9b4732",
    motifs: [
      // Bunting, a striped deckchair and the scalloped edge of a postcard.
      "M-26 -10 Q0 6 26 -10 M-21 -7 l2 10 6 -7 M-10 -3 l4 11 5 -10 M2 -2 l5 10 4 -11 M14 -4 l6 7 2 -10",
      "M-16 -17 L-3 8 15 6 M-12 -17 L1 7 M-8 -17 L5 7 M-4 -17 L9 6 M0 -17 L13 6 M-17 -17 H1 M-3 8 L2 17 M15 6 L-1 17 M-15 17 L4 4 M14 17 L-3 -6",
      "M-24 0 q6 12 12 0 t12 0 t12 0 t12 0",
    ],
  },
  beforeClaim: "ashore",
  first: {
    speaker: lenny.name,
    scene: "Lenny is drunk on the beach.",
    lines: ["See that forest on Lost Flip-Flop? Nobody gets out.", lenny.greeting],
  },
  memories: Object.fromEntries(
    guests.map((p) => [
      p.name,
      {
        greetings: { served: p.served, poured: p.poured },
        topics: { "Is Frunkle the abomination?": lines.weather },
      },
    ]),
  ),
  wares: {
    Checkout: [
      {
        name: "sun deck",
        drive: "solar",
        fittedFirst: true,
        level: REFITS.solar.level,
        coin: R.solar,
        about: DRIVES.solar.about,
      },
    ],
  },
  problems: [
    {
      island: "Lost Flip-Flop",
      steps: [
        {
          text: "Want the salt off the rim? Give me something else to hold.",
          choices: [{ says: "Buy Lenny another drink", costs: { coin: R.drink }, give: ["salt"] }],
        },
      ],
    },
    {
      island: "Checkout",
      steps: [
        {
          text: lines.clerk,
          scene: "A dead guest is lying on the ice.",
          turns: [lines.clerk, spoken("The dead guest", lines.guest)],
          choices: [
            { says: "Tell him he's dead", give: ["ice"] },
            { says: "Chip round him while he talks", give: ["ice"] },
          ],
        },
      ],
    },
    {
      island: "Little Umbrella",
      steps: [
        {
          text: lines.desmond,
          scene:
            "A small man steps out from under a paper umbrella. Last Call has spare barstools.",
          speaker: {
            name: "Big Desmond",
            description:
              "Big Desmond stands under a pink paper umbrella beside a thimble nearly his size.",
            portrait: "contacts/mai-tai-town/desmond.jpg",
          },
          choices: [
            {
              says: "Hand over the barstool",
              take: [W.stool],
              give: ["paper umbrella"],
              after: "Robbed you blind.",
            },
          ],
        },
      ],
    },
    {
      island: "Proof",
      steps: [
        { text: W.rum, choices: [{ says: W.taste("Bernard"), give: ["rum"] }], instead: tasters },
      ],
    },
    {
      island: "Sour Point",
      steps: [
        {
          text: "His bill runs to six pages.",
          choices: [{ says: "Pay Mr. Lime's bill", costs: { coin: R.bill }, give: ["lime"] }],
        },
      ],
    },
    {
      island: "Almond Joyless",
      steps: [
        {
          text: "Sit here for a minute. Try not to like it.",
          choices: [{ says: "Sit in silence", after: "…", unseen: true, give: ["almond syrup"] }],
        },
      ],
    },
    {
      island: "Encore",
      steps: [
        {
          skip: "Skip the song",
          text: "Hear me out and you can have the mint off my lapel. / Six verses. / Twelve verses. / The key changes. / All nineteen verses.",
          choices: [{ says: "Take the mint", give: ["mint"] }],
        },
      ],
    },
    {
      island: "Lounger",
      steps: [
        {
          text: "We worship that orange. It keeps us young. Bring us a grapefruit from Sour Point and we'll get younger.",
          choices: [
            {
              says: "Swap the grapefruit",
              take: [W.fruit],
              give: ["orange"],
              after: lines.younger,
            },
          ],
        },
      ],
    },
  ],
  conflict: {
    island: delphine.island,
    prepare: (game, conflict, _perks, shore) =>
      shore === conflict.island && ready(game) ? conflict : undefined,
    text: W.ready,
    choices: [
      { says: "Serve it", as: "served", after: delphine.served, picture: outcomes.served },
      {
        says: "Pour it out and say it needs something",
        as: "poured",
        after: delphine.poured,
        picture: outcomes.poured,
      },
    ],
  },
  button: {
    at: "conflict",
    says: "DRINK IT MYSELF",
    result: "kills",
    log: lines.died,
    after: lines.died,
    unseen: true,
    picture: outcomes.shaker,
  },
  perks: {
    served: {
      name: "Last Orders",
      does: "The guests go home. Strangers on the rim like you. The resort earns little.",
    },
    poured: {
      name: "On the House",
      does: "The party pays well. The crew is cheerful and slow to leave port.",
    },
  },
  business,
  onClaim: collect,
  onAnswer: finish,
  onTick: passTown,
  valid: validTown,
  aboard: encounter,
  onTalk: finishEncounter,
};
