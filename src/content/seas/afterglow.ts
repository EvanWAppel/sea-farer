import {
  answerHere,
  atSwitch,
  canOffer,
  fitLead,
  hasLead,
  landing,
  onLanding,
  passHere,
  validHere,
  welcome,
} from "../../sim/seas/afterglow";
import { gone } from "../../sim/seas/guests";
import type { Answer, SeaClaims, Speaker } from "../claiming";
import { spoken } from "../dialogue";
import { SEA_LEVELS } from "../levels";
import { things } from "./things";
export const SEA = "The Afterglow";
export const HOST = "Well Away";
export const PILE = "The Pile";
export const A = {
  afternoon: 0.25,
  casserole: 30,
  exposure: 8,
  water: 345,
  sickness: 0.75,
  lining: 0.95,
  seen: 1.5,
  distrust: 5,
  wary: 3,
  glow: 4,
  chase: {
    lead: 215,
    wary: 335,
    speed: 62,
    throwing: 5,
    reach: 100,
    distance: 1600,
    directions: 36,
    gap: 35,
    debris: 65,
    drag: 0.72,
    delay: 1.5,
  },
};
export const PRINT = {
  wash: "#71dfd2",
  ink: "#143139",
  orange: "#ff9e41",
  paper: "#fff9e8",
  glow: "#dcff4b",
  rain: "#137a9b",
  size: 14,
  fade: 1.8,
  halo: 48,
  minZoom: 0.29,
  white: "#ffffff",
  sick: "Scrap-sickness",
  figure: (n: number) => `Fig. ${n}`,
  scale: "not to scale",
  chairs: "Chairs",
  anchor: "Anchor",
  target: "Plongar",
  larger: 1.15,
};
export const locals = [
  {
    island: "Well Away",
    former: "The Other Hill",
    name: "Plongar the Relentless",
    portrait: "contacts/afterglow/plongar.jpg",
    description:
      "Plongar the Relentless flinches inside the double bunker, a gaff through his padded coat.",
    scene: "A bunker inside a bunker, as far from everything as it could be put",
    greeting:
      "Who's that? Is it sharp? Are you sharp? Stand over there. Further. There's a second fucking bunker, stand in that.",
    wary: "Are you sharp? Stand over there.",
    warm: "Stand over there. Further.",
    off: "I could die of anything now. Stairs. A cough. They've got a thing called choking, have you heard about this? Soup. I had soup this morning and I held the rail the whole time.",
    on: "Nothing can get me! I went outside! I stood there with my arms out, and I said, go on, then! And I saw a bird, and I came straight back in.",
    bang: "I felt that in the inner bunker. The good bunker. I'd just got my feet up. Was it for me? Has it gone? Is there another one? Where are my fucking eyebrows?",
  },
  {
    island: "The Pile",
    former: "The Breathing Tooth",
    name: "Teen Wibble",
    portrait: "contacts/afterglow/wibble.jpg",
    description: "Teen Wibble scowls beside the half-buried machine, her coat hanging behind her.",
    scene: "Old machinery, half buried, humming one note",
    greeting:
      "I can build an engine out of a bucket. I can't find one switch. Don't help. You've got the face of somebody who helps.",
    wary: "Don't help. You've got the face of somebody who helps.",
    warm: "I can build an engine out of a bucket.",
    off: "Hear that? No. Nor do I. Eleven years of that hum, and I hated every minute, and last night I caught myself doing it. Out loud. Same note. Now it's just me in here. Fuck.",
    on: "Still on. I know where the switch is now. That's worse. I look at it. It looks at me. I hung my coat somewhere else, and now I can't find the coat.",
    bang: "You set that off on purpose? I've just swept. Idiot.",
  },
  {
    island: "Peer Review",
    former: "The Other Ear",
    name: "Dr. Fennimore and Dr. Fennimore",
    portrait: "contacts/afterglow/fennimores.jpg",
    description:
      "Dr. Fennimore and Dr. Fennimore share one lab coat and glare across the dividing line.",
    scene: "A laboratory with a line painted down the middle",
    greeting:
      "Welcome to my laboratory. My laboratory. He's a growth. I'm a growth? I had the hat first, you prick.",
    wary: "I'm a growth? I had the hat first, you prick.",
    warm: "Welcome to my laboratory.",
    off: "We predicted this. I predicted this. He predicted a flood.",
    on: "A control group at last! We're the control group. Then who the fuck is in control?",
    bang: "Fascinating. Total loss of brow. Yours went first. Write that down.",
  },
  {
    island: "Elbow",
    former: "The Breathing Choir",
    name: "Nev",
    portrait: "contacts/afterglow/nev.jpg",
    description: "Nev studies the red mitten on his fourth arm. The other three wear green.",
    scene: "A glove shop that sells them in fours",
    greeting: "Three of these are mine. That one just turned up. Don't lend it money.",
    wary: "Don't lend it money.",
    warm: "Three of these are mine. That one just turned up.",
    off: "I've planted beans. It's good soil now, it's hardly blue at all. That's three of us planting, and one digging them up to fucking look.",
    on: "It's taken up the fiddle. I've not. So I hold the fiddle. It did a slow one last night, and I had to ask it for the handkerchief, and it passed it to me. I don't know what we are any more.",
    bang: "It's been feeling round my face for an hour. I said, they're gone, mate. It went back and looked again. It's grieving. It liked the left one.",
  },
  {
    island: "Late",
    former: "The Smiling Engine",
    name: "Mr. Quill",
    portrait: "contacts/afterglow/quill.jpg",
    description: "Mr. Quill glows faintly behind stacks of papers at his desk.",
    scene: "A street of offices, all open, all staffed by the dead",
    greeting: "Good morning. Please take a number. I'm afraid I'm dead, but I can see you at ten.",
    wary: "Please take a number.",
    warm: "Good morning. I'm afraid I'm dead, but I can see you at ten.",
    off: "I understand that I may now retire. I have asked for the form. I am the person who issues the form. I have told myself that it will be six to eight weeks, and I must say that I took it rather badly.",
    on: "Nineteen years and four days. There is talk of a clock. They asked me what I would like engraved on it, and I said that the time would be sufficient.",
    bang: "We felt a slight draught. The eyebrows have been entered under sundries.",
  },
  {
    island: "Lid",
    name: "Doreen",
    portrait: "contacts/afterglow/doreen.jpg",
    description: "Doreen peers from under the round lid of her shelter in a field.",
    scene: "One round hatch in a field",
    greeting: "Password! There isn't one! That's how I know you're a fucking liar!",
    wary: "That's how I know you're a fucking liar!",
    warm: "Password! There isn't one!",
    off: "There's a daisy. Right by the hatch. I'd got tins down there with daisies on, so I'd remember. I went down for thirty years, and it's doing fine without me, the smug little shit.",
    on: "It's fucking horrible out here. It's raining, and the rain's warm, and there's a dead man in my garden who says he's my postman. I've put a chair out.",
    bang: "I go outside for one week.",
  },
  {
    island: "Scuttle",
    former: "The Unfinished Choir",
    name: "Reg",
    portrait: "contacts/afterglow/reg.jpg",
    description: "Reg, a cockroach in a suit, beams over a tidy stack of forms.",
    scene: "A very small, very clean office",
    greeting:
      "Have you considered what would become of your crew if you died? Here, nothing. They'd see you at breakfast. Sign at the bottom.",
    wary: "Sign at the bottom.",
    warm: "They'd see you at breakfast.",
    off: "People may now die! I've sold eleven policies since lunch. A gentleman shook my hand, and then another of my hands. My father sold door to door here for forty years and never once had a claim. Forgive me, I'm a little moved.",
    on: "Another year without a claim that counts. I go round and I tell them that it could happen to anybody, and they look at me so kindly. I do worry that I'm a confidence trick.",
    bang: "I never had eyebrows. I don't like to say anything. But I have noticed who's asking me for advice.",
  },
  {
    island: "Tick",
    former: "The Buried Hill",
    name: "Ida",
    portrait: "contacts/afterglow/ida.jpg",
    description:
      "Ida stares wide-eyed above a ticking meter as signs point in opposite directions.",
    scene: "Signs saying DANGER, all pointing at each other",
    greeting:
      "Don't move! It's ticking! It was ticking before you came! It's been ticking since I fucking got it!",
    wary: "Don't move! It's ticking!",
    warm: "It was ticking before you came!",
    off: "Nothing's dangerous. I've gone round and checked. I licked a bit. I've put up signs that say FINE. I don't know what to do with my shoulders.",
    on: "That bit glows, that bit glows, and don't lick that. But that's all right, you can see it, it's just sat there glowing. It's the ticking I couldn't stand. Otherwise, lovely. It's ten past four.",
    bang: "It was bang on three. I've got a clock, I know that now. I wrote it down. Best bang we've ever had, everybody says so, and I was on the fucking toilet.",
  },
  {
    island: "Dud",
    former: "The Smiling Well",
    name: "Norman",
    portrait: "contacts/afterglow/norman.jpg",
    description: "Norman, a nervous bomb in a bow tie, faces the microphone on the crater stage.",
    scene: "A crater with nothing wrong with it, and a stage",
    greeting:
      "Oh, God, people. Hello. I'm a bomb. I had that written down, and it still came out wrong.",
    wary: "Oh, God, people.",
    warm: "Hello. I'm a bomb.",
    off: "It's nice and quiet. They've got a blackbird in. Good room, this. I lie here and I think about the acoustics. You could really fill a room like this.",
    on: "I do a bit in the evenings now. I just say 'boom'. There's a lady at the front who always puts her hands over her ears. They're very kind about it.",
    bang: "Did you SEE me? Did you fucking SEE me? Was I loud? I felt loud. I want to go again!",
  },
];
export const lines = {
  greeting: "The welcoming committee",
  together: {
    name: "Teen Wibble and Plongar the Relentless",
    description: "Teen Wibble stands by the switch while Plongar recoils in the bunker doorway.",
    portrait: "contacts/afterglow/wibble-and-plongar.jpg",
  },
  plongar: (s: string) => spoken("Plongar", s),
  wibble: (s: string) => spoken("Teen Wibble", s),
  wait: "Wait all afternoon",
  run: "Run",
  welcome: "Wuuuuuh... welcome. Sorry. It's a long word.",
  casserole:
    "It's a casserole. We saw your sail on Monday, so we put it on. Don't ask what's in it. We don't know either. It's been lovely not knowing.",
  late: "Two hours later. Wuuuuuuh.",
  missed: "You just missed them. They were ever so nice. They dripped on everything.",
  caught: "There... you are. It's gone... cold. It was... cold.",
  coat: "That's my coat. That's my coat hook. I put it there so I'd remember. Eleven years. I've been cold. Don't say anything. If you say anything I'll sue you.",
  switch:
    "Right. It goes up for on and down for off. That's the whole of it. Any idiot could do it, and I've been stood next to it for eleven years. I'm not touching it. I only came in here to get out of the rain.",
  warn: "If you want an engine, want it now. No hum, no cores. I can't knit you one.",
  closed: "All gone. You switched off the shop, you idiot.",
  plea: "Don't you touch that switch! I've died once! It was shit! I didn't even get to finish my—",
  flee: "I'm not running! I've got somewhere to be! It's away! This is just how fast I fucking live!",
  throw: "Have the chairs! Have the anchor! Have the cook! No, sorry, he's good, give him back!",
  escaped: "By the time you have turned round he is back in the bunker, and both doors are shut.",
  puffed:
    "All right! All right. I'm puffed. I've not been puffed since I was alive, it's fucking awful. Take the blessing. Take the pilot. Mind the gaff, it's load-bearing.",
  again: "Chase Plongar",
  sign: "Sign the promise to leave it on",
  twice: "Sign it again",
  ruling: [
    "Plongar the Relentless, dead.",
    "Plongar the Relentless, alive.",
    "Plongar the Relentless, pending.",
  ],
  frunkle: "FREE FRUNKLE",
  larger: "A slightly larger crater. Norman is in one piece.",
  glowing: (name: string) => `${name} · glowing`,
  green: (name: string) => `${name} got up again. Glows a little.`,
  water: "Glowing water",
  rain: "Warm rain",
  core: "Nuclear power",
  risk: (what: string) => `${what}. Scrap-sickness in a few seconds.`,
  ill: "Scrap-sickness. The crew glows, and we're slower. Rest at a harbour.",
  rested: "The crew has rested. The glow is gone.",
  lined: "Lead lining fitted. The crew is safe.",
  debris: "Watch the chairs and the anchor. Somebody's picked up the cook.",
};
export const committee = {
  name: lines.greeting,
  portrait: "contacts/afterglow/committee.jpg",
  description: "The welcoming committee glows green in the rain. A woman holds out a casserole.",
};

export function withoutBrows(face: Speaker) {
  return {
    name: face.name,
    portrait: face.portrait.replace(".jpg", "-bare.jpg"),
    description: `${face.description} The eyebrows are gone.`,
  };
}

const appeal = "I demand an appeal! He's always been like this. I was there.";
const wrong = "That's a hymn! That's what they'd want me to think!";
const shut = {
  path: "outcomes/afterglow/shut.jpg",
  description: "Rain splashes on Doreen's tightly shut hatch beside a single daisy.",
};
const audience = {
  name: "The crew",
  description: "Two of the crew whisper in the audience at Dud.",
  portrait: "contacts/afterglow/crew.jpg",
};
const norman = {
  name: "Norman",
  description: "Norman, a nervous bomb in a bow tie, faces the microphone on the crater stage.",
  portrait: "contacts/afterglow/norman.jpg",
};
const quill = {
  name: "Mr. Quill",
  description: "Mr. Quill glows faintly behind stacks of papers at his desk.",
  portrait: "contacts/afterglow/quill.jpg",
};
const punctual = "He was punctual.";
const bottle: Answer = {
  says: things.open,
  after: things.norman,
  who: norman,
  use: "bottle",
  log: things.opened,
  remember: 0,
};
const nerves =
  "Hello. I'm Norman. I'm a bomb. ...That was it! That was the whole fucking thing! I did it!";
const dash =
  "A dash. Of course. It doesn't say that he's finished, and it doesn't say that he hasn't. It's so respectful. I shall be using it for everybody.";
const glow = A.glow;

export const afterNorman = {
  off: {
    path: "outcomes/afterglow/off-bare.jpg",
    description:
      "Wibble watches Plongar speed away from the lowered switch, both without eyebrows.",
  },
  on: {
    path: "outcomes/afterglow/on-bare.jpg",
    description: "Wibble stares at the raised switch and Plongar beams, both without eyebrows.",
  },
};
const switchOff = {
  says: "Switch it off",
  picture: {
    path: "outcomes/afterglow/off.jpg",
    description: "Beside the lowered switch, Wibble watches Plongar speed away in his boat.",
  },
  as: "off",
  defer: true,
  after:
    "The hum stops. Nobody had noticed that it was a hum. Somewhere a door bangs, twice, and then a boat starts.",
  unseen: true,
};
const leaveOn = {
  says: "Leave it on",
  picture: {
    path: "outcomes/afterglow/on.jpg",
    description:
      "Wibble stares at the raised switch while Plongar beams and hugs himself above the gaff.",
  },
  who: {
    name: "Plongar the Relentless",
    description:
      "Plongar the Relentless flinches inside the double bunker, a gaff through his padded coat.",
    portrait: "contacts/afterglow/plongar.jpg",
  },
  as: "on",
  after:
    "You'd do that? For me? You had your hand on it. I could see you through the keyhole, I've got a keyhole for it. Nobody's ever not killed me before. Here's your blessing. Here's a pilot. He's dead too, but he's got a fucking wonderful sense of direction.",
};
export const beforeAsylum = {
  "Do you like it here?":
    "It's poisoned, it hums, and nobody's asked me to do a floor in eleven years. It's the best place I've ever lived. No, this is my cheerful face.",
  "Where did you live before?":
    "With a friend. 'As long as you need,' she said. Then there was a list. Then there was a list on the back of the list.",
  "What happened?":
    "I asked her a question. Next thing, I'm on the step with a spanner and one shoe. I'm better off. Everybody says so. I'd still like the fucking shoe.",
};
export const afterglow: SeaClaims = {
  sea: SEA,
  former: "Where It Goes",
  contacts: locals,
  islets: [{ name: "Lid", nick: "The Hatch", x: -600, y: -500, radius: 100 }],
  colours: { plate: PRINT.orange, words: PRINT.ink },
  plate: {
    wash: PRINT.wash,
    ink: PRINT.ink,
    motifs: [
      "M-9 0a9 9 0 1 0 18 0a9 9 0 1 0 -18 0M-4 -3v2M4 -3v2M-4 2q4 6 8 0M0 9v9M-8 13h16M-5 24l5 -6 5 6",
      "M-10 -6h12v-6l11 12 -11 12v-6h-12z",
    ],
  },
  first: {
    speaker: lines.greeting,
    scene: "A horde comes out of the haze.",
    lines: [
      "Wuuuuuh. Wuuuuuuuuh.",
      "The crew. There's hundreds of the bastards! And they're doing about one mile an hour!",
    ],
    answers: [
      { label: lines.wait, reply: [lines.welcome, lines.casserole, lines.late] },
      {
        label: lines.run,
        reply: ["Behind you, without any hurry at all, they walk into the sea."],
      },
    ],
  },
  landing,
  onTalk: onLanding,
  beforeClaim: "quiet",
  canOffer,
  beforeLanding: "global",
  onTick: passHere,
  onAnswer: answerHere,
  valid: validHere,
  welcome,
  memories: Object.fromEntries(
    locals.map((p) => [
      p.name,
      {
        topics: {
          "What happened here?": "the thing",
          ...(p.island === PILE
            ? {
                "What's the catch?":
                  "You'll glow a bit. You'll feel like shit. Ida does a lining. Did I mention I'm not liable?",
                ...beforeAsylum,
              }
            : {}),
        },
        greetings: { off: p.off, on: p.on },
      },
    ]),
  ),
  wares: {
    [PILE]: [
      {
        drive: "nuclear",
        fittedFirst: true,
        name: "Fit a nuclear engine",
        level: 0,
        coin: 1800,
        goods: { glow },
        available: (g) => !g.seas[SEA]?.facts.off,
        about: `Also costs ${glow} glow. It goes for ever, it eats nothing, and I don't know why. Don't lick it. Somebody always fucking licks it. Without a lead lining the crew gets scrap-sickness. The ship shows at night.`,
      },
    ],
    Tick: [
      {
        item: "lining",
        name: "Fit a lead lining",
        coin: 350,
        level: SEA_LEVELS[4],
        about: "Keeps out scrap-sickness. A little slower.",
        fitted: hasLead,
        fit: fitLead,
      },
    ],
  },
  problems: [
    {
      island: PILE,
      steps: [
        {
          text: "It's a switch. It turns things off. I put it there. I can strip this machine down with my eyes shut, I've had it in nine hundred bits, I've labelled them, and I've had the whole north side of the island up. I made a map to it. Guess what I can't fucking find.",
          choices: [{ says: "Look behind the coat", after: lines.coat }],
        },
      ],
    },
    {
      island: "Peer Review",
      steps: [
        {
          text: "Read mine first. His has a drawing of me in it. It's not a kind drawing.",
          choices: [
            { says: "Accept the left paper", after: appeal, next: 0 },
            { says: "Accept the right paper", after: appeal, next: 0 },
            {
              says: "Reject both papers",
              after:
                "'Unconvincing'? Unconvincing? Who is this arsehole? I've never agreed with you more. Get the big pen.",
            },
          ],
        },
      ],
    },
    {
      island: "Elbow",
      steps: [
        {
          text: "It wants something. I woke up, and it was sat up in bed without me. It's been writing me notes, and leaving them in the other glove. It's got lovely handwriting, the shit. I can't talk to it, it goes limp. You have a word. I'll look the other way. I'll hum.",
          choices: [{ says: "Ask the fourth arm", next: 1 }],
        },
        {
          speaker: {
            name: "The fourth arm",
            description: "The fourth arm slides a note across the counter with its red mitten.",
            portrait: "contacts/afterglow/fourth-arm.jpg",
          },
          text: "SUNDAYS OFF. ONE GLOVE, GOOD ONE. HE STOPS CALLING ME 'THAT'.",
          choices: [
            {
              says: "Shake on it",
              who: {
                name: "Nev",
                description:
                  "Nev studies the red mitten on his fourth arm. The other three wear green.",
                portrait: "contacts/afterglow/nev.jpg",
              },
              after:
                "You shook its hand? It let you? Nineteen years we've shared a shoulder. It's never let me shake its hand.",
            },
          ],
        },
      ],
    },
    {
      island: "Late",
      steps: [
        {
          text: "I have sent nineteen invitations, one for each year. Everyone replied that they would see me at work. And they did, and they said good morning, and nobody brought a flower. I do not want a fuss. I should like somebody to say that I was punctual, and I should like to be there.",
          choices: [
            { says: "Hold the funeral in working hours", next: 1 },
            {
              ...bottle,
              who: quill,
              after: things.quill,
              next: 1,
            },
          ],
        },
        {
          scene: "The rest of Late has come.",
          speaker: {
            name: "The mourners",
            description: "Three smiling mourners glow in the street outside the offices at Late.",
            portrait: "contacts/afterglow/mourners.jpg",
          },
          text: punctual,
          instead: (g) =>
            gone(g, "quill") ? { text: punctual, choices: [{ says: "Go on" }] } : undefined,
          choices: [
            {
              says: "Let him say a few words",
              who: quill,
              after:
                "I shall be brief. I was born, I was prompt, and I have prepared some slides. This is my desk. This is my desk from the side. There will be time for questions, as none of us has anywhere to be.",
              log: "A mourner, in the fourth hour. He's got a lot to say, for a dead man. I'm dead as well, and I'm fucking exhausted.",
            },
          ],
        },
      ],
    },
    {
      island: "Lid",
      steps: [
        {
          text: "I'm not coming out till I hear the all-clear! They said, go down, shut the lid, and you'll hear the tune! Well, I've got tins till Thursday, and I've read the book, and he did it, it was the vicar! How does it go? How should I know how it fucking goes? You've got a mouth! Try some!",
          choices: [
            { says: "Try a hymn", after: wrong, picture: shut, next: 0 },
            { says: "Try a march", after: wrong, picture: shut, next: 0 },
            {
              says: "The barmaid's face isn't as rosy as her ass",
              picture: {
                path: "outcomes/afterglow/all-clear.jpg",
                description: "Doreen pops up through the open hatch, grinning out at the rain.",
              },
              after:
                "This was always my favorite drinking song as a kid! Well, this is shit. It was all lawn, this. Who's that? Is he dead? He's waving. Who's had my shed?",
            },
          ],
        },
      ],
    },
    {
      island: "Scuttle",
      steps: [
        {
          text: "I have been selling life insurance here for twenty-six years, and I have had one claim. One! And it's him, and he sent it in himself. Is he dead? He's got a gaff through him. He offered me a biscuit. And then there's box nine, last words. He began some. I can't submit half a sentence. I've asked him, and he goes a funny colour.",
          choices: [
            { says: "Dead", next: 1 },
            { says: "Alive", next: 2 },
            { says: "Pending", next: 3 },
          ],
        },
        ...lines.ruling.map((text, remember) => ({
          text,
          choices: [{ says: "Put a dash in box nine", after: dash, remember }] as const,
        })),
      ],
    },
    {
      island: "Tick",
      steps: [
        {
          text: "It's never stopped. Not once. I got it for my birthday, and it was ticking in the box. I've moved house fourteen times. I've moved towards things, to see. Wherever I go, there's something terrible right there. You're not from here. Would you look at it for me? I daren't turn it over.",
          choices: [
            {
              says: "Tell her it's a clock",
              after: "So when it goes off every morning at seven... nobody was fucking dying?",
            },
            {
              says: "Wind it",
              after:
                "It's gone louder! What did you do? It sounds ever so sure of itself. ...I feel better, actually. I don't know why.",
            },
          ],
        },
      ],
    },
    {
      island: "Dud",
      steps: [
        {
          text: "All my brothers went off first time. Big lads. You should have heard them, you could hear them from here. I got as far as the ground, and everybody was looking, and I thought, what do I do with my face? I've been lying here ever since, with a stage round me. They built it to be nice. I just want to do it once in front of people and not be sick.",
          choices: [
            { says: "Take a breath", next: 1 },
            { says: "They're waiting", next: 2 },
            bottle,
          ],
        },
        {
          speaker: audience,
          text: "He's quieter.",
          choices: [
            {
              says: "Close your eyes",
              after: "(He is snoring. It is a large, metallic snore.)",
              next: 0,
              unseen: true,
            },
            { says: "You're on", after: nerves, who: norman },
            bottle,
          ],
        },
        {
          speaker: audience,
          text: "He's ticking.",
          choices: [
            { says: "Take your time", after: nerves, who: norman },
            {
              says: "Louder",
              who: norman,
              after: "Oh, I'm ticking. Am I ticking? Is that Ida? Tell me that's Ida.",
              next: 0,
            },
            bottle,
          ],
        },
      ],
    },
  ],
  conflict: {
    island: HOST,
    where: { sea: SEA },
    prepare: atSwitch,
    text: lines.plea,
    choices: [switchOff, leaveOn],
  },
  button: {
    says: "YOU CAN DO IT, NORMAN",
    picture: {
      path: "outcomes/afterglow/norman.jpg",
      description:
        "Norman grins in his bigger crater while Plongar stares up at his missing eyebrows.",
    },
    unseen: true,
    at: "conflict",
    result: "works",
    after: [
      "It is the most beautiful thing that anybody here has ever seen. Then the dust settles, and it all looks exactly the same.",
      spoken(
        audience.name,
        "Has anybody else... oh, you as well. Oh, that's not a good look on you, Captain.",
      ),
    ].join("\n"),
  },
  perks: {
    off: { name: "All Clear", does: "Plongar's blessing. Gardens grow where glow used to be." },
    on: { name: "Second Wind", does: "Plongar's blessing. Each lost hand gets up once." },
  },
};
