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
    scene:
      "A man is lying on a towel on the beach, very drunk and very happy. He waves his glass at you.",
    lines: [
      "I'm Lenny. Welcome to Mai Tai Town. Nobody ever leaves. See that forest, over on Lost Flip-Flop? People go in there, and they don't come out at all.",
      lenny.greeting,
    ],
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
          text: "It's salt you're after? There's plenty on the rim of this glass, but I need something in this hand or I fall over. Buy me another drink to hold, and you can have the salt and the beach.",
          choices: [{ says: "Buy Lenny another drink", costs: { coin: R.drink }, give: ["salt"] }],
        },
      ],
    },
    {
      island: "Checkout",
      steps: [
        {
          text: lines.clerk,
          scene:
            "There's a block of ice beside the hotel desk. A dead guest is lying on it, talking.",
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
            "A very small man steps out from under a paper umbrella. Delphine has spare barstools, over at Last Call.",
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
              after: "Ha! Robbed you blind. Go on, take the umbrella. I'll be up here.",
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
          text: "You want Mr. Lime for a drink? He'd be honoured. But he can't check out until his hotel bill's paid, and it runs to six pages. He likes the minibar. Settle up, and you can have him and the grove.",
          choices: [{ says: "Pay Mr. Lime's bill", costs: { coin: R.bill }, give: ["lime"] }],
        },
      ],
    },
    {
      island: "Almond Joyless",
      steps: [
        {
          text: "You have come for our almond syrup. You may have it, and the island, if you will first sit with us in silence for one minute. Kindly do not enjoy it. We shall be watching your face.",
          choices: [{ says: "Sit in silence", after: "…", unseen: true, give: ["almond syrup"] }],
        },
      ],
    },
    {
      island: "Encore",
      steps: [
        {
          skip: "Skip the song",
          text: "Hear me out, right to the end, and you can have the mint off my lapel, and the stage with it. A one, a two. / Six verses. That was the bit where she leaves him. / Twelve verses. She's come back. She's only come back for her hat. / Here's the key change. I go up, and the dog next door joins in. / All nineteen verses. She's left again, and she's forgotten the hat. That's how you get another one. Here, take the mint. You've earned it.",
          choices: [{ says: "Take the mint", give: ["mint"] }],
        },
      ],
    },
    {
      island: "Lounger",
      steps: [
        {
          text: "You want our orange? We worship that orange. It keeps us young. But Bram on Sour Point has a grapefruit, and that'd make us *younger*. Bring us that, and you can have the orange and the pool.",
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
      does: "The guests have gone home and spoken well of you, so strangers all round the rim like you. The resort earns only a little.",
    },
    poured: {
      name: "On the House",
      does: "The party never stops, and the resort pays well. The crew is cheerful and slow to leave port.",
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
