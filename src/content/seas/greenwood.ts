import {
  answered,
  approach,
  available,
  claimed,
  decide,
  heard,
  inspect,
  landing,
  passDay,
  validate,
  welcome,
} from "../../sim/seas/greenwood";
import { canBuyBox } from "../../sim/seas/things";
import type { Answer, Problem, SeaClaims, Step } from "../claiming";
import type { Contact } from "../contacts";
import { spoken } from "../dialogue";
import { GOODS } from "../goods";
import { SEA_LEVELS } from "../levels";
import { TICKS_PER_SECOND as second } from "../tuning";
import { things } from "./things";

export const SEA = "Greenwood";
export const INN = "Twisted Pines Inn";
export const skepticLabels: Record<string, string> = {
  Peg: "Somebody in a sheet, probably",
  Mittens: "A cat, probably",
  "Mr. Quill": "Tired, probably",
  Reg: "A beetle, probably",
};
export const lines = {
  Mulch: {
    greeting:
      "You came by sea. They always come by sea. Sit down. Not there, that chair has a history.",
    mulch:
      "Skelly would have wanted me to have the second go. She said so, in a way. She said 'Mulch, don't', and I think that there is more than one way to hear that. It was lovely. I believe Skelly is still with us. I believe that about most people. I have kept her side of the desk tidy.",
    skelly: "",
    warning: "Something lives at Stumpage. It pays its bills on time. Ask yourself why.",
  },
  Skelly: {
    greeting:
      "I'm told you are a sea captain. I'll keep an open mind until I've seen some paperwork.",
    mulch: "",
    skelly:
      "Mulch had a pre-existing condition, which was enthusiasm. I have since tested the bed myself. It is lovely. There is no pattern. I have gone on buying two coffees, and I am treating that as a clerical error.",
    warning: "There is nothing at Stumpage. I have not been, because there is nothing there.",
  },
  Gary: {
    greeting: "I foresee terrible events! ...like a cold pizza... and black olives on the pizza!",
    mulch:
      "I saw it all! The pizza! The olives! The little plastic table that stops the lid touching! And somebody died, but I didn't like to bring the mood down.",
    skelly:
      "I warned everyone about that pizza. I *said* olives. I've got the one gift, and it's mostly catering, and I used to have a bit of respect round here. Now you're squinting at me like I'm a bloody coat.",
    ask: "I haven't slept since the lamp went in. Six years. I go round, and I think, this is the last time, and I go round. I don't even *like* it. I've burned my nose off twice. Could you turn it off? I'll stop you. I'll tell you about your death, and I'll be very convincing. Turn it off anyway.",
    agree:
      "I foresee terrible events! ...like a sponge cake... and jam in the sponge cake! What time?",
    warning: "Don't go to Stumpage. There's a thing there. It has *hobbies*.",
  },
  Doug: {
    greeting:
      "That's a show-pig. Look at the arse on her. Judges want a flat arse now. Flat! They've ruined the whole fucking sport.",
    mulch:
      "Mulch gave my Duchess a rosette. Best in Breed. He got down on his knees and shook her foot, and he said, 'Madam'. I cried so hard I nearly came into focus.",
    skelly:
      "Skelly put me down as a bear. A bear! With *these* guinea pigs? I said, has a bear got a grooming table? She wrote down 'grooming table'. Then she wrote 'bear' again and underlined it.",
    ask: "I need a judge. An impartial one. The last one put the Duchess third, in a class of three, and he lives in the sea now. You want a nice level back, a bright eye, and a bit of cheek about her. There's nineteen entered. They're all mine. If you pick the wrong pig I'll fucking end you.",
    agree: "If the thing goes for me, the Duchess gets the good hutch. Write that down.",
    warning:
      "I saw it once. Only for a second. It was hanging out some *sheets*. And it was in perfect fucking focus.",
  },
  Ramón: {
    greeting:
      "I don't touch them any more. I only look. Looking is allowed. Look at the neck on that one. Great Brian, no, don't look.",
    mulch:
      "Mulch says I must forgive myself. So I told a goat everything. I told her things I've not told God. She listened. She has very kind eyes. She put her chin on my knee. I had to go and stand in the sea.",
    skelly:
      "Skelly says I'm a dog with a skin condition. I thought that I'd mind. But a dog can sit with a goat. A dog can sleep in the *barn*. Nobody asks a dog what he's thinking.",
    ask: "Take the keys. All of them. That's the pen, that's the other pen, that's the little window. A hundred and six days I've been good. It's only the nights. If I ask for them back, I'm lying. If I cry, I'm lying. If I say there's a goat on fire, I'm probably lying.",
    agree: "Will there be goats there? No? Good. Oh. No, good.",
    warning: "The goats won't face that way. I know, because I was watching the goats.",
  },
  Slacks: {
    greeting: "They stop. They turn one knee toward you, slowly, and wait.",
    mulch: "They do a high kick. You didn't know you needed to see it.",
    skelly: "They sag at the waist. Somebody has pinned a laundry ticket to them.",
    ask: "They point at themselves. They point at the ground. They fall down. They get up and look at you.",
    agree: "They shake all the way up from the ankles. Then they do up their new belt and nod.",
    warning: "They point a toe at Stumpage, and their knees begin to knock.",
  },
  Maureen: {
    greeting:
      "Thirteenth of thirteen, I was. By the time they got to me they'd run out of names, love and fucking sleeves. Arms up, let me measure you.",
    mulch:
      "Mulch wears the hat I made, and it's August. Horns and all. Hasn't even got horns, bless. Twelve brothers and sisters, and not one of them ever wore a fucking thing I did them.",
    skelly:
      "According to Skelly I'm a goat in a cardigan. I said, whose cardigan, then? Who knitted it, the goat? She said she'd look into it. I said don't you tell Ramón that.",
    ask: "I've done her a cardigan. Your ship. I saw her come in with nothing on, in this wind, and I thought, somebody ought to. It's a four-ply, with a cable up the front. She looked cold. I did little sleeves for the fucking anchors. You'd only have to wear it round the bay. Nobody ever wears them round the bay.",
    agree:
      "I'll bring something for it to wear. I've a bedspread I never got asked back. It won't have had anything nice against it. All that *skin*, poor love.",
    warning: "It's got no horns, no wings, no tail. Nothing. Just *skin*, all the way round.",
  },
  Clement: {
    greeting:
      "'Gentleman, green, own pond, seeks same or similar.' Is 'moist' too forward? I've put 'moist'.",
    mulch:
      "Wendell has moved in. He brought a towel and a photograph of some dough. He cries in the bath and I sit in it. It works out fucking beautifully. I wrote to all my other correspondents to say that the position was filled.",
    skelly:
      "'A frog', she wrote. Just that. Nothing about the waistcoat. Wendell read it over my shoulder and wept for an hour, and then he went round there and dripped on her shoes. I've never felt so defended.",
    ask: "It's only a letter. Two years we've been writing. I know about his mother, and his oven, and what he thinks of rain. I've never said that I'm a frog. I've *alluded* to it. Four pages. Eleven. Could you put it into his hand? Don't read the part about the lily pad.",
    agree:
      "I'll go if Damp goes. I'll wear the waistcoat. If we die, we die in fucking waistcoats.",
    warning: "They say it's warm to the touch. All of it. All the time.",
  },
  Wendell: {
    greeting:
      "Table for one? Oh God. Oh, that's so sad. No, sit, sit, I'm fine. It's only my legs that have gone.",
    mulch:
      "I'm so happy. I burned two pizzas being happy. Look at me, I'm a puddle. No, don't get up, it's the good sort. Clement's gone to get the good bucket.",
    skelly:
      "Skelly says I'm a leak. She sent a plumber. And Clement got out of the pond, and he put his waistcoat on, all the buttons, and he told Skelly to fuck off. Nobody's ever told anyone to fuck off for me before.",
    ask: "He wrote back. He wants to meet me. He says he's green. I don't mind green! Oh God, he used the word 'dearest'. I got as far as the jetty yesterday, and then there was a dog with three legs, and I had to be mopped. I can't do it on foot. Get the bucket.",
    agree: "I'll come. I'll bring a towel. I'll bring all the towels.",
    warning:
      "It came in once. It had the special. It said 'thank you', and it wiped its own table, and it *left a tip*. I've still got it. I've never dared to spend it.",
  },
  Bev: {
    greeting:
      "Afternoon. Kettle's on. You're the first who's come right up to the door. The rest just stand in the trees and shit themselves.",
    mulch:
      "Mulch says I'm real. He had me sign something. There's a moth and a frog in my garden taking photographs, and I've had to do sandwiches. It's nice to be believed in. It's a lot of washing up.",
    skelly:
      "Skelly came by, looked at me, looked at the sawmill, and wrote 'woman'. Forty years they've been leaving offerings at my gate. I've had nine dead chickens. First sensible fucking thing anyone's said on this island.",
    ask: "I put the kettle on every day at four, and I put eight cups out. I don't know why I do eight. They come as far as the trees, and I wave, and they scream. I've got through a lot of tea on my own. I'd just like it if somebody had a biscuit.",
    agree: "",
  },
};
export const agents = {
  mulch:
    "There is one bed and one of us has to be first. Nineteen nights we have discussed it. If there is something in there, it deserves to be met by somebody who is pleased to see it. It should be the one who believes in it.",
  skelly:
    "It's a motor and a mattress. I have read the plate on the back. If Mulch goes first, he will come out and say that he has been to another plane, and I shall have to type it. It should be the one who will report on it accurately.",
  search: "Matches, in the tray. Now the other matches.",
  fan: "Is it true about the files? All of them? I had a file. It said 'see other file'. I spent six years looking for the other file. I'd like to shake your hand.",
  warnMulch: "It *kills* people? Then it's real. Move over, Skelly.",
  warnSkelly:
    "A bed. Kills people. Get me a coin. I'll be back in ten minutes with an apology for you to sign.",
  hums: "It hums for a while. It stops. A coin drops into the return tray.",
  left: "A badge, a dent in the mattress, and one slice fewer of the pizza.",
  blessMulch:
    "The chair is mine, then. It's still warm. I don't want to think about why. You have my blessing, and a pilot. I've told the pilot you're probably human.",
  blessSkelly:
    "I appear to be the warlord. You have my blessing, which is a figure of speech, and a pilot, who is not.",
  discount: "That one didn't count. On that, we agree.",
  beaten:
    "Take the blessing. Take it and go. This changes nothing about the bed. It was my turn. It was not.",
  crew: "Was that a— No. It had fucking pillows. No.",
};
const party = [
  spoken(
    "Bev",
    "Oh, you came. You all came. And you've brought a plate, you needn't have brought a plate. Sorry. Give me a minute. It's the steam. Sit down, you lovely fucking weirdos.",
  ),
  spoken("Gary", "The jam! I *said* there'd be jam!"),
  spoken("Ramón", "She has a goat's milk cheese. I'm fine. I'm fine. I'll be outside."),
  spoken(
    "Wendell",
    "She gave me the good chair and I've gone all over it. She said it would dry. She said it would *dry*.",
  ),
  spoken("Mulch", "I have questions for our host. How long has she been real?"),
  spoken("Skelly", "I see a woman and a cake. I'll be taking a sample of the cake."),
];

export const GREEN = {
  fee: 1000,
  speed: 0.88,
  cardigan: "Ship's cardigan",
  remark: "Nice cardigan. Did she do the anchors too?",
  badge: "FREE FRUNKLE",
  sign: "Twisted Pines Inn · FREE FRUNKLE",
  bear: "A bear, probably",
  trousers: "Trousers, probably",
  search: [
    spoken("Skelly", agents.search),
    spoken("Mulch", agents.fan),
    "You get the matches back on the way out.",
  ].join("\n"),
  warning: {
    says: "Warn them",
    after: [spoken("Mulch", agents.warnMulch), spoken("Skelly", agents.warnSkelly)].join("\n"),
    defer: true,
  },
  charged: "A large bag of coin for the blessing.",
  agents: "Agent Mulch and Agent Skelly",
  mulch: "Agent Mulch",
  skelly: "Agent Skelly",
  guest: "Damp, of Slice",
  bucket: "Wendell in a bucket",
  tea: "Gary, Doug, Ramón, Slacks, Maureen, Clement and Wendell are here. Both agents too.",
  underWay: "A day under way in the cardigan.",
  clues: {
    [INN]: [
      "Read the guest book",
      "Room 6. Everybody has signed in. Nobody has signed out. The last signature is a warlord's.",
    ],
    Porchlight: ["Ask about the pizza", lines.Gary.greeting],
    Slice: [
      "Ask about deliveries",
      "Wendell delivers a cold pizza with black olives to Room 6 for each new guest. Not one plate has come back.",
    ],
    Stumpage: ["Look at the orders", "The motel keeps ordering long boxes from Bev, all one size."],
    Cardigan: [
      "Ask about the bedspreads",
      "Maureen knits a bedspread for each guest in Room 6, and is never asked to wash one.",
    ],
  } as Record<string, readonly [string, string]>,
};
function picture(file: string, description: string) {
  return { portrait: `contacts/${file}.jpg`, description };
}
const portraits = {
  Mulch: picture(
    "mulch",
    "Agent Mulch peers through round glasses, eyebrows raised above the rims.",
  ),
  Skelly: picture("skelly", "Agent Skelly raises one eyebrow beneath short silver curls."),
  Gary: picture("gary", "The porch lamp shines in the tired red eyes of Gary, the Moth Man."),
  Doug: picture(
    "doug",
    "Doug the bigfoot is a blur. You can count the whiskers on his two guinea pigs.",
  ),
  Bev: picture(
    "bev",
    "Bev smiles over a steaming kettle. Sawn boards are stacked neatly by the mill.",
  ),
  Ramón: picture(
    "ramon",
    "Keys hang from Ramón’s shirt as he eyes the goats behind a row of padlocks.",
  ),
  Slacks: picture(
    "slacks",
    "An empty pair of trousers pauses on the path, a red patch on the left knee.",
  ),
  Maureen: picture(
    "maureen",
    "Maureen has horns, wings and a red cardigan. Even the trees wear knitted sleeves.",
  ),
  Clement: picture(
    "clement",
    "Clement, a green frog in a purple waistcoat, sits at his writing desk by the pond.",
  ),
  Wendell: picture(
    "wendell",
    "Wendell’s tears form a puddle on the diner counter beside a black olive pizza.",
  ),
};
function local(island: string, former: string, name: keyof typeof lines, scene: string): Contact {
  return {
    island,
    former,
    name,
    scene,
    ...portraits[name],
    greeting: lines[name].greeting,
  };
}
const contacts: Contact[] = [
  {
    ...local(INN, "The Buried Ear", "Mulch", GREEN.sign),
    ...picture(
      "agents",
      "Agent Mulch looks wide-eyed and Agent Skelly raises an eyebrow under the motel’s neon pine.",
    ),
    name: GREEN.agents,
    greeting: [spoken("Mulch", lines.Mulch.greeting), spoken("Skelly", lines.Skelly.greeting)].join(
      "\n",
    ),
  },
  local(
    "Porchlight",
    "The Expected Hand",
    "Gary",
    "Gary, the Moth Man of Greenwood. One lamp, left on.",
  ),
  local(
    "Blurry Point",
    "The Awake Well",
    "Doug",
    "A blurry bigfoot. Hutches, and a small show ring.",
  ),
  local("Stumpage", "The Grateful Well", "Bev", "A tidy sawmill."),
  local(
    "Goatless",
    "The Smiling Hill",
    "Ramón",
    "A chupacabra. One empty pen, and a great many locks on the others.",
  ),
  local(
    "Inseam",
    "The Other Choir",
    "Slacks",
    "An empty pair of trousers. A patch on the left knee. A long straight path, much walked.",
  ),
  local(
    "Cardigan",
    "The Listening Witness",
    "Maureen",
    "The Cardigan Devil. Everything has a knitted cover, trees included.",
  ),
  local(
    "Lovelorn",
    "The Awake Tooth",
    "Clement",
    "The Frog of Lovelorn. A pond, a writing desk and a postbox.",
  ),
  local("Slice", "The Expected Choir", "Wendell", "A squonk. A diner with its lights on."),
];
for (const c of contacts) {
  c.wary = ["A step back.", c.greeting].join("\n");
  c.warm = ["A step closer.", c.greeting].join("\n");
}
const guests = contacts.filter((c) => c.island !== INN && c.name !== "Bev");
export const invitations = guests.map((c) => c.island);
const tea: Step = {
  scene: GREEN.tea,
  text: GREEN.tea,
  turns: party,
  choices: [{ says: "Have tea" }],
};
const finish = (
  name: keyof typeof lines,
  says: string,
  extra: Answer["take"] = [],
  before = "",
): Answer => {
  const person = lines[name];
  return {
    says,
    take: extra,
    after: [before, "agree" in person && person.agree].filter(Boolean).join("\n"),
  };
};
function ask(island: string, first: Step, ...rest: Step[]): Problem {
  return { island, keepAsking: true, steps: [first, ...rest] };
}
const problems = [
  ask(
    "Porchlight",
    { text: lines.Gary.ask, choices: [{ says: "Turn off the lamp", next: 1 }] },
    {
      text: "Gary circles you instead.",
      choices: [finish("Gary", "Keep still", [], "He drops off.")],
    },
  ),
  ask("Blurry Point", {
    text: lines.Doug.ask,
    choices: [
      finish("Doug", "Pick the Duchess", [], "Doug is furious on behalf of the other eighteen."),
      ...Array.from({ length: 18 }, (_, i) =>
        finish(
          "Doug",
          `Pick number ${i + 2}`,
          [],
          "Doug is furious on behalf of the other eighteen.",
        ),
      ),
    ],
  }),
  ask(
    "Goatless",
    { text: lines.Ramón.ask, choices: [{ says: "Keep the keys", next: 1 }] },
    {
      text: "Ramón wants the keys back. There's a goat on fire.",
      choices: [
        { ...finish("Ramón", "Keep them until morning"), morning: true },
        { says: "Give them back", after: "He only looks.", morning: true, next: 0 },
      ],
    },
  ),
  ask("Inseam", { text: lines.Slacks.ask, choices: [finish("Slacks", "A belt?")] }),
  ask(
    "Cardigan",
    {
      text: lines.Maureen.ask,
      choices: [{ says: "Put it on the ship", give: [GREEN.cardigan], next: 1 }],
    },
    {
      text: GREEN.underWay,
      where: "anywhere",
      choices: [
        finish("Maureen", "Keep the cardigan"),
        finish("Maureen", "Give it back", [GREEN.cardigan]),
      ],
    },
  ),
  ask(
    "Lovelorn",
    {
      text: lines.Clement.ask,
      choices: [{ says: "Take the letter", give: [GREEN.guest], next: 1 }],
    },
    {
      text: GREEN.guest,
      where: { island: "Slice" },
      choices: [
        {
          ...finish("Clement", "Deliver the letter", [GREEN.guest]),
          who: local("Lovelorn", "The Awake Tooth", "Clement", ""),
          picture: {
            path: "outcomes/greenwood/letter.jpg",
            description:
              "Wendell beams over Clement’s letter as his tears pool on the diner counter.",
          },
        },
      ],
    },
  ),
  ask(
    "Slice",
    {
      text: lines.Wendell.ask,
      choices: [{ says: "Get the bucket", give: [GREEN.bucket], next: 1 }],
    },
    {
      text: GREEN.bucket,
      where: { island: "Lovelorn" },
      choices: [
        {
          ...finish("Wendell", "Carry him to Clement", [GREEN.bucket]),
          who: local("Slice", "The Expected Choir", "Wendell", ""),
          picture: {
            path: "outcomes/greenwood/bucket.jpg",
            description:
              "By the pond, Clement bends down to meet Wendell in his overflowing bucket.",
          },
        },
      ],
    },
  ),
  ask(
    "Stumpage",
    {
      text: lines.Bev.ask,
      choices: [{ says: "Invite the others", next: 1 }],
      instead: (g) => (approach(g) ? { ...tea, turns: [lines.Bev.ask, ...party] } : undefined),
    },
    tea,
  ),
];
const bed = `${agents.hums} ${agents.left}`;
const conflict = {
  island: INN,
  scene:
    "Room 6. Tingling Hands, the coin-operated vibrating bed. A cold pizza with black olives on the table beside it.",
  text: agents.mulch,
  turns: [spoken("Mulch", agents.mulch), spoken("Skelly", agents.skelly)],
  choices: [
    {
      says: "Mulch first",
      as: "skelly",
      after: [bed, spoken("Skelly", agents.blessSkelly)].join("\n"),
      picture: {
        path: "outcomes/greenwood/skelly.jpg",
        description: "Skelly raises an eyebrow at Mulch’s badge in the dent in the mattress.",
      },
      unseen: true,
    },
    {
      says: "Skelly first",
      as: "mulch",
      after: [bed, spoken("Mulch", agents.blessMulch)].join("\n"),
      picture: {
        path: "outcomes/greenwood/mulch.jpg",
        description: "Mulch peers over his glasses at Skelly’s badge in the dent in the mattress.",
      },
      unseen: true,
    },
  ],
  force: { as: "beaten", name: GREEN.agents, log: agents.beaten },
  prepare: decide,
} satisfies NonNullable<SeaClaims["conflict"]>;

export const greenwood = {
  sea: SEA,
  former: "It Knows the Way",
  combineShores: { landmark: "orchard", onto: "Slice" },
  colours: { plate: "#193932", words: "#ffefd1" },
  plate: {
    wash: "#bb783d",
    ink: "#613514",
    motifs: ["M1 10a10 9 0 1 1 4 8M4 18a10 9 0 0 1 -2 -4", "M0 4l2 -4m6 11 3 -6m0 12 2 -4"],
  },
  contacts,
  problems,
  conflict,
  beforeClaim: "always",
  first: { speaker: "Gary", lines: [lines.Gary.greeting] },
  button: {
    at: "conflict",
    says: "I'M GOING FIRST!",
    result: "kills",
    log: agents.discount,
    after: agents.discount,
    picture: {
      path: "outcomes/greenwood/coin.jpg",
      description:
        "Mulch and Skelly look at each other across the empty bed with a coin in its return tray.",
    },
  },
  perks: {
    mulch: { name: "Believer", does: "The chart shows rumours. Some are true." },
    skelly: {
      name: "Skeptic",
      does: "See through bluffs, rigged prices and ambushes. A cryptid is a bear, probably.",
    },
  },
  memories: Object.fromEntries(
    [...guests, ...contacts.filter((c) => c.name === "Bev")].map(({ name }) => {
      const { mulch, skelly } = lines[name as keyof typeof lines];
      return [
        name,
        {
          greetings: {
            mulch,
            skelly,
            ...((name === "Clement" || name === "Wendell") && { beaten: mulch }),
          },
        },
      ];
    }),
  ),
  wares: {
    Stumpage: [
      "strakes",
      "brig",
      {
        drive: "diesel",
        fittedFirst: true,
        showLevel: false,
        level: 5,
        coin: 400,
        name: "Fit a diesel engine",
        about: "Level 5. Burns oil.",
      },
      "frigate",
      {
        item: "box",
        name: things.box,
        level: SEA_LEVELS[3],
        coin: GOODS.longBox.value,
        about: GOODS.longBox.name,
        available: canBuyBox,
        gives: { good: "longBox", line: things.bev },
      },
    ],
  },
  canOffer: available,
  onClaim: claimed,
  onAnswer: answered,
  onTick: passDay,
  valid: validate,
  onTalk: heard,
  landing,
  visit: inspect,
  welcome(game, contact, perks) {
    const visit = welcome(game, contact, perks);
    if (visit.name === GREEN.mulch) return { ...visit, ...portraits.Mulch };
    if (visit.name === GREEN.skelly) return { ...visit, ...portraits.Skelly };
    return visit;
  },
} satisfies SeaClaims;

export const WATER = {
  clearAt: 30 * second,
  fogPeriod: 90 * second,
  fogSight: 0.48,
  between: 30 * second,
  warning: 5 * second,
  visible: 3 * second,
  near: 0.18,
  ahead: 520,
  far: 940,
  swamp: 145,
  lost: 6 * second,
  damage: 18,
  drift: 9,
  hit: 42,
  length: 24 * second,
  logGap: 36 * second,
  hole: 34,
  warnLog: "A log ahead. Steer clear.",
  strike: "A log has holed the hull.",
  rising: "The water is rising. Steer clear.",
  splash: "A bed breaches.",
  soaked: "Swamped. Six seconds to bail out.",
  rumour: "Rumour",
  empty: "Nothing here.",
  found: "A wreck. The rumour was true.",
  stock: 40,
  radius: 1350,
  reach: 200,
  separation: 450,
  bearings: 24,
  bluff: "A bluff. Their ship is weaker.",
  ambush: "Ambush. They've got another boat.",
  prices: "Rigged prices. They charge 35% over value and pay 30% under, before rounding.",
};
export const BOARD = {
  string: "#962d21",
  pin: "#ab3027",
  paper: "#fff2d7",
  picture: "#71847c",
  trees: "#122c28",
  log: "#4f301f",
  fog: "rgba(242,244,233,0.38)",
  rain: "rgba(33,64,66,0.26)",
  /** Where the trees of a photo nobody has checked are drawn again. */
  blur: [
    [-3, -1],
    [-1, 2],
    [1, -2],
    [3, 1],
  ],
  detail: 0.14,
  signZoom: 0.5,
  labelHeight: 18,
  text: 12,
};
