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
      "Who's that? Is it sharp? Are you sharp? Stand over there. Further. I've got a second bunker inside this one, and I'm not afraid to fucking use it.",
    wary: "Show me your hands. Now show me your pockets. No, don't reach in them!",
    warm: "Oh, it's you. You can come in as far as the first door. Wipe your feet, I could slip.",
    off: "You turned the machine off, and now I could die of anything. Stairs. A cough. They've got a thing called choking, have you heard about this? Soup. I had soup this morning and I held the rail the whole time.",
    on: "The machine's still on, so nothing can get me! I went outside! I stood there with my arms out, and I said, go on, then! And I saw a bird, and I came straight back in.",
    bang: "I felt that bomb in the inner bunker. That's the good bunker. I'd just got my feet up. Was it for me? Has it gone? Is there another one? Where are my fucking eyebrows?",
  },
  {
    island: "The Pile",
    former: "The Breathing Tooth",
    name: "Teen Wibble",
    portrait: "contacts/afterglow/wibble.jpg",
    description: "Teen Wibble scowls beside the half-buried machine, her coat hanging behind her.",
    scene: "A huge old machine, half buried in the scrap that's come off it",
    greeting:
      "I can build an engine out of a bucket. I can't find one off switch. Don't help. You've got the face of somebody who helps.",
    wary: "Don't touch anything. I know where it all is. Nearly all. Don't fucking touch it.",
    warm: "Oh, good, it's you. Hold this. No, not by the hot end.",
    off: "Hear that? No. Nor do I. That machine hummed for eleven years, and I hated every minute. Last night I caught myself humming it. Out loud. Same note. Now it's just me in here. Fuck.",
    on: "The machine's still on, and I know where the switch is now. That's worse. I look at it. It looks at me. I hung my coat somewhere else, and now I can't find the coat.",
    bang: "You set that bomb off on purpose? I'd just swept. I'd just fucking swept.",
  },
  {
    island: "Peer Review",
    former: "The Other Ear",
    name: "Dr. Fennimore and Dr. Fennimore",
    portrait: "contacts/afterglow/fennimores.jpg",
    description:
      "Dr. Fennimore and Dr. Fennimore share one lab coat and glare across the dividing line.",
    scene:
      "A laboratory with a line painted down the middle, and a lab coat with two heads coming out of it",
    greeting:
      "I'm Dr. Fennimore. Welcome to my laboratory. No, I'm Dr. Fennimore, and it's my laboratory. He's a growth. A growth? I had this body first, you prick.",
    wary: "Don't cross the line on the floor. Do cross it, he hates that.",
    warm: "Come in! Stand on my side. No, come and stand on my side. My side's got a chair.",
    off: "The gardens came back, just as we predicted. Just as I predicted. He predicted a flood.",
    on: "You left the machine on, so we've got a control group at last! We're the control group. Then who the fuck is in control?",
    bang: "Fascinating. One bomb, and a total loss of eyebrows. Yours went first. Write that down.",
  },
  {
    island: "Elbow",
    former: "The Breathing Choir",
    name: "Nev",
    portrait: "contacts/afterglow/nev.jpg",
    description: "Nev studies the red mitten on his fourth arm. The other three wear green.",
    scene: "A glove shop that sells them in fours",
    greeting: "Three of these arms are mine. That one just turned up. Don't lend it money.",
    wary: "Check your pockets before you go. If there's anything missing, I didn't take it. The arm took it.",
    warm: "Did you see that? My spare arm just waved at you. Nineteen years, and it's never fucking waved at me.",
    off: "I've planted beans. It's good soil, now the machine's off. It's hardly blue at all. That's three arms planting, and one digging them up again to fucking look.",
    on: "My fourth arm's taken up the fiddle. I haven't, so I just have to hold the thing. It played a slow one last night, and I had to ask it for the handkerchief, and it passed it to me. I don't know what we are any more.",
    bang: "That bomb had my eyebrows off, and my fourth arm's been feeling round my face for an hour. I said, they're gone, mate. It went back and looked again. It's grieving. It liked the left one.",
  },
  {
    island: "Late",
    former: "The Smiling Engine",
    name: "Mr. Quill",
    portrait: "contacts/afterglow/quill.jpg",
    description: "Mr. Quill glows faintly behind stacks of papers at his desk.",
    scene: "A street of offices, all open, all staffed by the dead",
    greeting: "Good morning. Please take a number. I'm afraid I'm dead, but I can see you at ten.",
    wary: "Please take a number. Please also return the one that you took last time.",
    warm: "Good morning. I have put your file at the top of the pile. I have never done that before, and I had to sit down.",
    off: "Now that the machine is off, I understand that I may retire. I have asked for the form. I am the person who issues the form. I have told myself that it will be six to eight weeks, and I must say that I took it rather badly.",
    on: "I have now been dead for nineteen years and four days, and I have not missed a day of work. There is talk of giving me a clock. They asked me what I would like engraved on it, and I said that the time would be sufficient.",
    bang: "We felt a slight draught when the bomb went off. The missing eyebrows have been entered under sundries.",
  },
  {
    island: "Lid",
    name: "Doreen",
    portrait: "contacts/afterglow/doreen.jpg",
    description: "Doreen peers from under the round lid of her shelter in a field.",
    scene: "One round hatch in a field",
    greeting: "Password! There isn't one! That's how I know you're a fucking liar!",
    wary: "Go away! I'm not in! I've been not in for thirty years!",
    warm: "I know that knock! Do it again! Go on, I don't get many!",
    off: "There's a daisy. Right by my hatch. I had tins down there with daisies on, so I'd remember what they looked like. Thirty years I was underground, and it's doing fine without me, the smug little shit.",
    on: "It's fucking horrible out here. It's raining, and the rain's warm, and there's a dead man in my garden who says he's my postman. I've put a chair out.",
    bang: "A bomb! I go outside for one week!",
  },
  {
    island: "Scuttle",
    former: "The Unfinished Choir",
    name: "Reg",
    portrait: "contacts/afterglow/reg.jpg",
    description: "Reg, a cockroach in a suit, beams over a tidy stack of forms.",
    scene: "A very small, very clean office, with a cockroach in a suit behind the desk",
    greeting:
      "Life insurance, Captain? Have you considered what would become of your crew if you died? Here, nothing. They'd see you at breakfast. Sign at the bottom.",
    wary: "I have had to put your premium up. You have the look of somebody who leans over things.",
    warm: "Do sit down. May I take your hat, your coat, your bag and your other bag? I have the hands.",
    off: "The machine is off, and people may now die! I've sold eleven policies since lunch. A gentleman shook my hand, and then another of my hands. My father sold door to door here for forty years and never once had a claim. Forgive me, I'm a little moved.",
    on: "Nobody here can stay dead while the machine's on, so that's another year without a claim that counts. I go round and I tell them that it could happen to anybody, and they look at me so kindly. I do worry that I'm a confidence trick.",
    bang: "I never had any eyebrows to lose. I don't like to say anything. But since the bomb went off, I have noticed who's asking me for advice.",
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
      "Don't move! My danger-meter's ticking! It was ticking before you came! It's been ticking since I fucking got it!",
    wary: "Stop right there! My meter's gone faster! That's you doing that!",
    warm: "Come in, quick! Walk where I walk! Not there! That's where I walked yesterday!",
    off: "The machine's off, and nothing's dangerous. I've gone round and checked. I licked a bit. I've put up signs that say FINE. I don't know what to do with my shoulders.",
    on: "That bit glows, that bit glows, and don't lick that. But I don't mind the glowing. You can see it, it just sits there. It's the ticking I couldn't stand. Otherwise, lovely. It's ten past four.",
    bang: "That bomb went off bang on three. I've got a clock, I know that now, so I wrote it down. Best bang we've ever had, everybody says so, and I was on the fucking toilet.",
  },
  {
    island: "Dud",
    former: "The Smiling Well",
    name: "Norman",
    portrait: "contacts/afterglow/norman.jpg",
    description: "Norman, a nervous bomb in a bow tie, faces the microphone on the crater stage.",
    scene: "A crater with a stage in it, a microphone, and a bomb in a bow tie",
    greeting:
      "Oh, God, people. Hello. I'm a bomb. I had that written down, and it still came out wrong.",
    wary: "Oh, God, it's you. Don't look at me like that. You look like you're waiting for a bang.",
    warm: "Oh, it's you! Sit at the front. Not right at the front.",
    off: "It's nice and quiet with the machine off. They've got a blackbird in. It's a good room, this. I lie here and I think about the acoustics. You could really fill a room like this.",
    on: "I do a little show in the evenings now. I just say 'boom'. There's a lady at the front who always puts her hands over her ears. They're very kind about it.",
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
  late: "Two hours later, the last of them gets here. Wuuuuuuh.",
  missed:
    "You just missed the welcoming committee. They've followed you all the way along the bottom of the sea, and they've got something for you in a dish. They were ever so nice. They dripped on everything. They'll be back this afternoon, if you want to wait.",
  caught: "There... you are. We walked. It's gone... cold. It was... cold.",
  coat: "That's my coat. That's not a coat hook, that's the *switch*. I hung my coat on it so I'd remember where it was. Eleven years ago. I've been *cold*. Don't say anything. If you say anything I'll sue you.",
  switch:
    "Right. It goes up for on and down for off. Turn it off, and the poison clears up, and the dead can die one day, like anybody. Leave it on, and nothing changes. I'm not touching it. I've been stood next to it for eleven years, and I only came in here to get out of the rain.",
  warn: "If you want a nuclear engine, buy it *now*. I make them out of this machine while it's running. Once one's fitted, it goes for ever. But switch this off, and that's it. No hum, no cores. I can't knit you one.",
  closed:
    "No more engines. I made them out of the machine, and it's off. If you've already got one, it'll keep going. You switched off the shop, you idiot.",
  plea: "Don't you touch that switch! I've died once! It was *shit*! I'm not doing it again! I didn't even get to finish my—",
  flee: "That's Plongar's boat, and he's off. Catch him and he'll have to give us his blessing. He's shouting: 'I'm not running! I've got somewhere to be! It's away! This is just how fast I fucking live!'",
  throw:
    "Plongar's throwing things overboard to slow us down. 'Have the chairs! Have the anchor! Have the cook! No, sorry, he's good, give him back!'",
  escaped:
    "Plongar got away. By the time we'd turned round he was back in his bunker, with both doors shut. We can always chase him out again.",
  puffed:
    "Caught him. 'All right! All right. I'm puffed. I've not been puffed since I was alive, it's fucking awful. Take my blessing. Take the island. Take my pilot. Mind the gaff, it's load-bearing.'",
  again: "Chase Plongar",
  sign: "Sign the promise to leave it on",
  twice: "Sign it again",
  ruling: [
    "I have put Plongar the Relentless down as dead.",
    "I have put Plongar the Relentless down as alive.",
    "I have put Plongar the Relentless down as pending.",
  ],
  frunkle: "FREE FRUNKLE",
  larger: "A slightly larger crater, with the stage back up. Norman is in one piece.",
  glowing: (name: string) => `${name} · glowing`,
  green: (name: string) => `${name} died, and got up again. Glows a little.`,
  water: "Glowing water",
  rain: "Warm rain",
  core: "Nuclear power",
  risk: (what: string) =>
    `${what}. A few more seconds of this and the crew will have scrap-sickness.`,
  ill: "The crew's got scrap-sickness. Everybody glows and feels like shit, and the ship's slower. Rest at a harbour to cure it.",
  rested: "The crew has rested. The glow is gone.",
  lined: "Lead lining fitted. The crew can't catch scrap-sickness now.",
  debris:
    "Steer round the chairs and the anchor, or they'll slow us down. Somebody else has picked up the cook.",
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

const appeal =
  "You're taking *his* side? I demand an appeal! Read them again! You see? He's always been like this. I was there.";
const wrong =
  "That's not the all-clear! That's just what they'd *want* me to come out for! Try another one!";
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
  "A dash, for the last words. Of course. It doesn't say that he's finished, and it doesn't say that he hasn't. It's so *respectful*. I shall be using it for everybody.";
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
    "The switch goes down, and the hum stops. It had gone on for so long that only Wibble still heard it. Then, a long way off, a bunker door bangs. A second bunker door bangs. A boat starts.",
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
    "You'd do that? For me? You had your hand on the switch. I could see you through the keyhole, I've got a keyhole for it. Nobody's ever not killed me before. Here's my blessing. Have the island, but I'm staying in it. And here's a pilot. He's dead too, but he's got a fucking *wonderful* sense of direction.",
};
export const beforeAsylum = {
  "Do you like it here?":
    "It's poisoned, it hums, and nobody's asked me to mop a floor in eleven years. It's the best place I've ever lived. No, this *is* my cheerful face.",
  "Where did you live before?":
    "With a friend. 'Stay as long as you need,' she said. Then there was a list of jobs. Then there was a list on the *back* of the list.",
  "What happened?":
    "I asked her a question. Next thing, I'm out on the step with a spanner and one shoe. I'm better off here. Everybody says so. I'd still like the fucking shoe.",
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
    scene:
      "Hundreds of dead people come shuffling out of the haze towards you. They glow green, and they're moaning.",
    lines: [
      "Wuuuuuh. Wuuuuuuuuh.",
      "The crew\tThere's hundreds of the bastards! And they're doing about one mile an hour!",
    ],
    answers: [
      { label: lines.wait, reply: [lines.welcome, lines.casserole, lines.late] },
      {
        label: lines.run,
        reply: [
          "You run for the boat. Behind you, without any hurry at all, they walk into the sea and come after you along the bottom.",
        ],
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
          "What happened here?": "Oh, that was the thing. We don't like to go on about the thing.",
          ...(p.island === PILE
            ? {
                "What's the catch?":
                  "You'll glow a bit. You'll feel like shit. Ida at Tick sells a lead lining that stops it. Did I mention I'm not liable?",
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
        about: `Also costs ${glow} glow. It goes for ever, it eats nothing, and I don't know why. Don't lick it. Somebody always fucking licks it. Without a lead lining the crew gets scrap-sickness. The ship glows at night, so everybody can see her.`,
      },
    ],
    Tick: [
      {
        item: "lining",
        name: "Fit a lead lining",
        coin: 350,
        level: SEA_LEVELS[4],
        about: "Keeps out scrap-sickness in any sea. Makes the ship a little slower.",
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
          text: "This machine's what makes everything glow. It's got an off switch. I know it has, I *put* it there, and now I can't find it. I've had the machine in nine hundred bits. I hung up my coat and dug up half the island. I drew a *map*, and I can't fucking find that either. Find the switch and the island's yours.",
          choices: [{ says: "Look behind the coat", after: lines.coat }],
        },
      ],
    },
    {
      island: "Peer Review",
      steps: [
        {
          text: "We've each written a paper that proves the other one wrong. Review them for us, and you can have the island. We'd only fight over it. Read mine first, it's on the left. His has a drawing of me in it. It's not a kind drawing. It's a very *good* drawing.",
          choices: [
            { says: "Accept the left paper", after: appeal, next: 0 },
            { says: "Accept the right paper", after: appeal, next: 0 },
            {
              says: "Reject both papers",
              after:
                "You've rejected us *both*? 'Unconvincing'? *Unconvincing?* Who is this arsehole? I've never agreed with you more. Get the big pen. We're writing the next one together.",
            },
          ],
        },
      ],
    },
    {
      island: "Elbow",
      steps: [
        {
          text: "My fourth arm wants something, and it won't tell me. I woke up, and it was sat up in bed without me. It leaves me notes in the *other* glove. It's got lovely handwriting, the shit. When I ask, it goes limp. Sort it out for me, and I'll give you the island. I'll look the other way. I'll hum.",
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
                "You shook its hand? It let you? Nineteen years we've shared a shoulder, and it's never let *me* shake its hand. Fine. Tell it it can have its fucking Sundays.",
            },
          ],
        },
      ],
    },
    {
      island: "Late",
      steps: [
        {
          text: "I have been dead for nineteen years, without a funeral. I send out invitations every year. Everyone replies that they will see me at work, and nobody brings a flower. I do not want a fuss. I should like somebody to say that I was punctual, and to be there when they do. Arrange it, and the island is yours.",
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
          scene: "The rest of Late has come, now that it counts as working hours.",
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
              log: "Four hours into the funeral, one of the mourners said, 'He's got a lot to say, for a dead man. I'm dead as well, and I'm fucking exhausted.'",
            },
          ],
        },
      ],
    },
    {
      island: "Lid",
      steps: [
        {
          text: "They said, go down, shut the lid, and wait for the all-clear tune! That was thirty years ago! I've got tins till Thursday, and I've read the book, and it was the vicar! How does it go? How should *I* know how it fucking goes? You've got a mouth! Try some! Get me out and have the island! I've hardly used it!",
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
                "This was always my favorite drinking song as a kid! I'm coming out! Oh. Well, this is shit. It was all lawn, this. Who's that? Is he dead? He's *waving*. And who's had my shed?",
            },
          ],
        },
      ],
    },
    {
      island: "Scuttle",
      steps: [
        {
          text: "I have sold life insurance here for twenty-six years, and I have had one claim. It's from Plongar, and he sent it in *himself*. Is he dead? He's got a gaff through him. He offered me a biscuit. And box nine is for last words, and he only began some. When I ask, he goes a funny colour. Settle it, and I shall sign the island over.",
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
          text: "My danger-meter's never stopped ticking. Not once. It was ticking in the box. I've moved house fourteen times. I've moved *towards* things, to see. Wherever I go, there's something terrible *right there*. You're not from here. Look at it for me, I daren't turn it over. Then you can have the island. I don't feel safe on it.",
          choices: [
            {
              says: "Tell her it's a clock",
              after:
                "It's a *clock*? So when it goes off every morning at seven... nobody was fucking dying?",
            },
            {
              says: "Wind it",
              after:
                "It's gone louder! What did you do? It sounds ever so *sure* of itself. ...I feel better, actually. I don't know why.",
            },
          ],
        },
      ],
    },
    {
      island: "Dud",
      steps: [
        {
          text: "All my brothers went off first time. Big lads. You could hear them from *here*. I got as far as the ground, and everybody was looking, and I thought, what do I do with my face? They've built me a stage, to be nice. I just want to stand up in front of people once and not be sick. Settle my nerves, and the island's yours.",
          choices: [
            { says: "Take a breath", next: 1 },
            { says: "They're waiting", next: 2 },
            bottle,
          ],
        },
        {
          speaker: audience,
          text: "He's stopped shaking, Captain. Get him on now. Any calmer and he'll nod off.",
          choices: [
            {
              says: "Close your eyes",
              after: "(Norman has gone to sleep. It is a large, metallic snore.)",
              next: 0,
              unseen: true,
            },
            { says: "You're on", after: nerves, who: norman },
            bottle,
          ],
        },
        {
          speaker: audience,
          text: "He's ticking, Captain. He's ready, but don't wind him up any more.",
          choices: [
            { says: "Take your time", after: nerves, who: norman },
            {
              says: "Louder",
              who: norman,
              after:
                "Oh, I'm ticking. Am I ticking? Is that Ida's meter? Tell me that's Ida's meter.",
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
      "Norman goes off. It is the most beautiful thing that anybody here has ever seen. Then the dust settles, and it all looks exactly the same.",
      spoken(
        audience.name,
        "Has anybody else lost their eyebrows? Oh, you as well. Oh, that's not a good look on you, Captain.",
      ),
    ].join("\n"),
  },
  perks: {
    off: {
      name: "All Clear",
      does: "Plongar's blessing. Gardens grow where glow used to be, and you can gather provisions there.",
    },
    on: { name: "Second Wind", does: "Plongar's blessing. Anybody you lose gets up again, once." },
  },
};
