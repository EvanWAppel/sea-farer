import { buySub, hasSub, lostSub } from "../../sim/seas/dive";
import { graffiti } from "../../sim/seas/free-frunkle";
import * as sim from "../../sim/seas/the-united";
import type { Answer, Sale, SeaClaims, Step } from "../claiming";
import {
  fleet as f,
  locals,
  nadia,
  pictures,
  print,
  rules,
  scenes as s,
  UNITED,
  words as w,
} from "./the-united-words";

const [, nello, vera, ada, tilda, post, ilinca, pomponia, besnik, pardoe] = locals;
const review: Step = {
  text: vera.ask,
  choices: [
    { says: s.doors, next: 2 },
    { says: "Praise him", after: w.later, next: 1 },
    { says: "Abuse him", after: w.later, next: 1 },
  ],
};
const act = (says: string, after: string): Answer => ({ says, after, unseen: true });
const jar: Answer = { ...act("Open the jar", s.jar), use: "silence", log: w.jar, remember: 1 };
const pass: Answer = { says: "Pass the word", next: 1 };
const spotted: Answer = { says: "Pass it while he looks", after: w.glance, next: 0 };
const sub: Sale = {
  item: "submarine",
  name: w.shop,
  about: nadia.boiler,
  coin: rules.subPrice,
  level: rules.subLevel,
  fitted: hasSub,
  fit: (g, t) => buySub(g, t.remember(g, united).facts),
};
const vote = [s.leader, s.sink, s.ballot, w.ballot].join("\n");
export const united: SeaClaims = {
  sea: UNITED,
  former: "The Damp Quarter",
  contacts: locals,
  colours: { plate: print.plate, words: print.paper },
  plate: { wash: print.sand, ink: print.plate, motifs: ["M-26 22L22 -26M-16 22L22 -16"] },
  firstAtAnchor: true,
  first: sim.first,
  beforeClaim: "always",
  contact: sim.contact,
  welcome: sim.welcome,
  visit: sim.visit,
  onTalk: sim.onTalk,
  visitWhenShut: true,
  canOffer: sim.canOffer,
  onClaim: sim.onClaim,
  onLoss: lostSub,
  onAnswer: sim.onAnswer,
  onTick: sim.onTick,
  beforeLanding: "remember",
  valid: sim.valid,
  business: sim.business,
  marketWare: {
    item: "laughter",
    name: w.record,
    about: w.laugh,
    level: 1,
    coin: rules.record,
    fitted: (g) => !!g.seas[UNITED]?.facts.record,
    fit(g, tools) {
      tools.remember(g, united).facts.record = true;
      return [{ type: "claim-log", text: w.laugh }];
    },
  },
  wares: Object.fromEntries(locals.map((c) => [c.island, [sub]])),
  problems: [
    {
      island: nello.island,
      steps: [
        { text: nello.ask, choices: [{ says: "Let it go out", next: 1 }] },
        { text: s.flame, turns: [s.flame, s.dark, s.breakfast], choices: [{ says: w.more }] },
      ],
    },
    {
      island: vera.island,
      steps: [
        { ...review, turns: [vera.ask, s.honest] },
        { ...review, days: 1, turns: [vera.ask, s.honest] },
        { text: s.fine, turns: [s.doors, s.fine], choices: [act(w.more, s.brush)] },
      ],
    },
    {
      island: ada.island,
      steps: [
        {
          text: ada.ask,
          choices: [
            act(s.writing, [s.bath, s.guards].join("\n")),
            { ...act("Use the form", s.form), use: "blank", log: w.form },
          ],
        },
      ],
    },
    {
      island: tilda.island,
      steps: [
        { text: tilda.ask, choices: [{ says: "Race him", next: 1 }] },
        { text: s.race, choices: [act("Stand up", [s.feet, s.handstand].join("\n"))] },
      ],
    },
    {
      island: post.island,
      steps: [
        {
          text: post.ask,
          choices: [act("Deliver the sacks to the palace", [s.post, s.photo].join(" "))],
        },
      ],
    },
    {
      island: ilinca.island,
      steps: [
        { text: ilinca.ask, choices: [{ says: "Ask below", after: w.under, next: 1 }] },
        {
          text: w.laugh,
          choices: [act("Play the record", [s.balcony, s.face, s.sash].join("\n"))],
        },
      ],
    },
    {
      island: pomponia.island,
      steps: [
        { text: pomponia.ask, choices: [pass, jar] },
        {
          text: "The whisper has got as far as row G. Flatt is turning round.",
          choices: [{ says: "Wait", next: 2 }, spotted, jar],
        },
        {
          text: "It has got as far as row K. Flatt has his back to you.",
          choices: [{ says: "Pass the word", next: 3 }, jar],
        },
        {
          text: "Verse forty-one. Everybody in the theatre knows the plan, and they’re all waiting for you to go first.",
          choices: [act("Play dead", [s.row, s.seats, s.corpse].join("\n")), jar],
        },
      ],
    },
    {
      island: besnik.island,
      steps: [
        {
          text: besnik.ask,
          choices: [act("Build it round the palace", [s.brick, s.outside].join("\n"))],
        },
      ],
    },
    {
      island: pardoe.island,
      steps: [
        {
          text: pardoe.ask,
          choices: [{ ...act("Hold an election", vote), log: w.ballot }],
          instead(g) {
            const [choice] = this.choices;
            return {
              ...this,
              choices: [
                {
                  ...choice,
                  after: graffiti(g, vote).join(" "),
                  log: graffiti(g, w.ballot).join(" "),
                },
              ],
            };
          },
        },
      ],
    },
  ],
  button: {
    at: { island: pardoe.island, step: 0 },
    says: "THERE'S ONLY ONE CHAIR",
    result: "refused",
    unseen: true,
    after: [s.chair, s.round].join("\n"),
  },
  conflict: {
    island: "Datum",
    prepare: sim.prepare,
    occupied: (g, island) => sim.occupied(g) && g.claims.conflicts.some((c) => c.island === island),
    text: f.girl,
    choices: [
      {
        ...act(w.plain, [f.yes, f.said, f.names].join("\n")),
        as: "plain",
        picture: pictures.plain,
      },
      { ...act(w.better, [f.no, f.names].join("\n")), as: "better", picture: pictures.better },
    ],
  },
  perks: { plain: { name: w.plain, does: w.paper }, better: { name: w.better, does: w.usual } },
  loyalEverywhere: sim.better,
  markup: (g) => (sim.plain(g) ? rules.markup : 0),
};
