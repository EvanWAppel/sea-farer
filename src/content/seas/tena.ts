import {
  activities,
  available,
  birthday,
  contact,
  passTena,
  settle,
  sonsGone,
  tengis,
  validTena,
} from "../../sim/seas/tena";
import type { SeaClaims, Step } from "../claiming";
import { words as callers } from "./over-my-dead-body-words";

const quietTombs: Step["instead"] = (g) =>
  sonsGone(g) ? { text: callers.quietTombs, choices: [{ says: "Go on" }] } : undefined;
export const TENA = "Tena";
export const locals = [
  {
    island: "Ordan",
    name: "Warlord Ogdo",
    portrait: "contacts/tena/ogdo.jpg",
    description: "Warlord Ogdo lifts his chin in front of a tower of leaning felt tents.",
    former: "The Smiling Mouth",
    greeting:
      "You stand before Warlord Ogdo, terror of the rim. Mind your head, there's a concubine coming down.",
    conquered:
      "I let you win. My horses had eaten, my wind was wrong, and I'd a concubine in the rigging, and I thought, no, let them have it, it'll mean more to them. Somebody write that down. Somebody write that the fuck down.",
    mandate:
      "Heir of Tengis? And which horse kicked you in the face? None? Not even a small one? I was two. I've got a dent you could keep an egg in. Well. I'm saying nothing.",
  },
  {
    island: "Dzuun",
    name: "Saruul",
    portrait: "contacts/tena/saruul.jpg",
    description: "Saruul leans into a turn, eyes crossed, beside the racetrack.",
    former: "The Buried Mouth",
    greeting: "Hold still. No, all three of you, hold still.",
    conquered:
      "Conquered? I've been round this island eleven thousand times, and I looked over my shoulder every one of them, and I never once saw you overtake.",
    mandate:
      "They say the heir will ride in a straight line. Off the end of the island and on to the next one, and never lean. I'd love to see that. I'd stand there and I'd fucking weep.",
  },
  {
    island: "Khevt",
    name: "Munkha",
    portrait: "contacts/tena/munkha.jpg",
    description: "Munkha looks back at a grey horse in the doorway. Two people camp outside.",
    former: "The Unfinished Hill",
    greeting: "Wipe your feet. The horses have just done the floor.",
    conquered:
      "The horses took it badly. They'd been telling the foals they were an empire. I've been told to sleep further out in the yard, so now I'm in the sea from about four in the morning.",
    mandate:
      "You'll be wanting the saddle, then. Nine generations we've kept it oiled. It's got straps I've never liked to ask about. And we never did find out which of you goes on top.",
  },
  {
    island: "Tolgai",
    name: "Nomi",
    portrait: "contacts/tena/nomi.jpg",
    description: "Nomi has stone dust on her head. The giant statue behind her stops at the knees.",
    former: "The Buried Well",
    greeting: "Magnificent, isn't he? From here down.",
    conquered:
      "I could do your knees. Everybody's knees are much the same, if you've got the coin. I've had eleven people swear those are Tengis's, and they're my brother's.",
    mandate:
      "The mandate of God, and does God pay up front? I've had a mandate before. I've had a mandate, a blessing and half a sheep. Because Tengis fucking didn't.",
  },
  {
    island: "Suun",
    name: "Chimeg",
    portrait: "contacts/tena/chimeg.jpg",
    description: "Chimeg holds a cup of frothy milk. Two mares graze behind her.",
    former: "The Inverted Choir",
    greeting: "Have a drink. Have mine. Where's mine? Who the fuck are you?",
    conquered:
      "To the conqueror! Everybody up! What did you conquer? Was it far? Oh. Oh, that's here. That's us. Oh, you prick.",
    mandate:
      "He drank from this cup the night he took the disc, and I've never washed it, and now you. There's a skin on it. That's history, that is. Go on. Chew it.",
  },
  {
    island: "Boroo",
    name: "Batu",
    portrait: "contacts/tena/batu.jpg",
    description: "Batu looks over his shoulder at the boatyard. A horse works a paddle wheel.",
    former: "The Hollow Witness",
    greeting:
      "Four good horses walking nowhere all day, and you lot sat on deck with legs. It's backwards, is what it is.",
    conquered:
      "Conquered, are we? And how did you get here to do it? Sat down, I expect. Then get on the fucking treadmill and show us how it's done.",
    mandate:
      "Tengis would have put the crew on the treadmill and given the horses a cabin, with a window. It's in none of the songs. I asked why, and they said it didn't scan. Think on that, heir.",
  },
  {
    island: "Zurag",
    name: "Enkhe",
    portrait: "contacts/tena/enkhe.jpg",
    description: "Enkhe in round glasses beside a toothy red monster on a felt map.",
    former: "The Grateful Choir",
    greeting:
      "This is the hub. That one has teeth on the inside and the outside. We conquered it. You can tell by the arrow.",
    conquered:
      "I've put you on the map. It took me two evenings, I did the hat and everything. You're the small one, being eaten.",
    mandate:
      "Then this is yours, and so are they. Sign here, and here, and don't hum while you do it. That one eats sound. Good luck with that one.",
  },
  {
    island: "Uulen",
    name: "Tuya",
    portrait: "contacts/tena/tuya.jpg",
    description: "Tuya clutches a pair of blue slippers beside nine stone tombs.",
    former: "The Scale Model",
    greeting:
      "Nine of them. Nine, and not one can find his own slippers. Don't sit there, that's his tomb and he's particular.",
    conquered:
      "I told them we'd been conquered. I went round all nine with a lamp and said it slowly. Six asked if it was lunch. One said, by whom? And I thought, oh, he's having a good day. And then he asked if it was lunch.",
    mandate:
      "Another heir. Lovely. We had one at the festival, and he cried. They'll want to tell you about the siege, and there wasn't one. You can do the feet on Thursdays.",
  },
  {
    island: "Gants",
    name: "Sarnai",
    portrait: "contacts/tena/sarnai.jpg",
    description: "Sarnai in leather armour with her spear and the warrior women of Gants.",
    former: "The Other Tooth",
    greeting:
      "You steered here? Yourself? With nobody holding your hand? Girls, come and look at this one, he's practically house-trained.",
    conquered:
      "Fine, we're conquered. I'll tell the men after their nap. They won't notice the difference. Somebody'll still be telling them where to stand.",
    mandate:
      "Heir to a man. I'd keep that quiet, if I were you. I had a father, and I've never felt the need to bring it up.",
  },
];
export const words = {
  first:
    "Kind of inconvenient riding horses on a planet composed primarily of small islands, isn't it?",
  sarnai: {
    man: "You steered here? Yourself? With nobody holding your hand? Girls, come and look at this one, he's practically house-trained.",
    woman:
      "Conquer the whole disc, is it? Every girl on this island wanted that when she was nine. Then she got a fucking hobby.",
    neither:
      "You! The prophecy is fulfilled! I pledge my fealty to you and will be by your side as you ascend as God Throne [character name]! The beaches will be soaked in the blood of your enemies by my spear!",
  },
  oyuna: {
    neither:
      "She's off with you, so I'm chief. The men asked if that changes anything for them. It fucking doesn't.",
    man: "She left us for that? Stand up straight. No, that's worse.",
    woman: "Still conquering, are you? Lovely. Some of us have an island to run.",
  },
  deputy: {
    conquered:
      "Conquered by our own chief's captain. I'd have to look that up, if we had a book. I've told the men it was their fault. They were ever so sorry.",
    mandate:
      "She always said there'd be a prophecy. She'd stand on that rock with her arms out, and we'd all go quiet. She said it about lunch, mostly.",
  },
  asks: {
    Saruul:
      "I've only got the one direction. Nineteen years, left, left, left. I went to see my mother and I had to go round her eleven times, and she's not well, she was sick in a hat. There's nobody here fast enough to race me the other way. I don't need you to win. I just need somebody to be on the wrong side of me.",
    Munkha:
      "One night. One night with a roof on. My grandfather was a bit short, one winter, and he signed something, and now they've the house and I've the yard. They're not cruel. They put a bucket out for me. You talk to him, the grey one, he does the lettings. He won't fucking look at me.",
    Nomi: "They all agree about the feet. I could get a committee of forty to sign for the feet. Then I got to the knees, and there was a fight, and somebody's uncle died, and the money stopped. I don't need him to be right. I need him to be finished. Get up on that box and look like you own something.",
    Chimeg:
      "I've lost his cup. The holy one. Six hundred years my family's had it, and we've lost two houses and an aunt, and we never lost that cup. They'll put me in the lake. Hold on, I'll have a drink and think about it.",
    Batu: "He's withdrawn his labour. I only asked him a question. I said, where's it going, this boat you're walking? And he stopped. You could see him thinking about it. I said to him, I said, what are you, a fucking animal? Well, somebody's got to do his shift, and it ought to be somebody who's been sitting down.",
    Enkhe:
      "There was one here. Six legs, no face. I did him when I was fourteen, he's the first thing I ever got right. He was there on Sunday. Now there's a hole, and it goes further back than the felt does, and this morning the hole had my fucking scissors.",
    Tuya: "Take them out. Anywhere. I've done six hundred years of slippers. They've been dead since before there was a harbour, and they want to know every morning what's for lunch, and they don't even eat. I want to sit down in a room with nobody's sons in it. I don't mind if you hit something.",
    Sarnai:
      "The men have stopped complaining. All of them, all at once, last Tuesday. I called Gansukh a waste of a hat and he said, yes, chief, and he smiled. They go quiet when I come round the corner. One of them had flour on him. Somebody is going to fucking die, and I want to know if it's me.",
  },
  lesson:
    "You've got a singing neck. I saw it when you came up the beach, I thought, there's two people could live in that. Do you want to sing? You can't do it sober. I mean I can't. I've never fucking tried.",
  how: "Take a big mouthful. Don't swallow. Now gargle. That's the low one, that's you being the ground. Now sing, over the top. Now forget about the milk. It's forgotten about you.",
  firstTry: "It goes up your nose. A horse leaves the room.",
  secondTry: "Two notes come out. One of them is yours.",
  tone: "There! That's the kettle, and that's the wind, and that's... no, that one's you being sick. Lovely tone, though.",
  use: "For? It's for when you're on your own with a horse and you want there to be three of you.",
  crew: "Captain, that's very good. Both of it. Please fucking stop.",
  button: "I AM TENGIS",
  no: "No you're not.",
  pose: "I've seen the statue. It's very like. You posed for the statue. You had a sandwich. I watched you do it.",
  chin: "I'll give you the chin. I gave you the chin.",
  sons: ["Dad?", "Dad!", "He's shorter.", "Dad, have you got any money?"],
  tuya: "They think you're their father? Great Brian. He's been dead six hundred years, and he was late even then. Do you want their slippers now, or shall I send them on?",
  money: "Dad! It's us! We need forty coins and we'd rather not say what for.",
  paid: ["Told you he'd cough up.", "Love you, Dad.", "Don't tell him about the horse."],
  refused: [
    "You were never there for us.",
    "He was dead.",
    "He was never fucking there before that.",
  ],
  declaration:
    "To the Bureau of Levels, to the Perpetual Salvage Company, and to the other one. We four great powers have shared this disc long enough. I choose to begin with the other one, who is nearest.",
};

export const T = {
  raidSeconds: 4,
  raidDays: 1,
  chewed: 2,
  settleDays: 0.25,
  visitDays: 4,
  sulkDays: 0.08,
  pocketMoney: 40,
  lapSeconds: 40,
  trackWidth: 600,
  outing: 120,
  cupSeconds: 8,
  view: -10,
  resent: -1,
  demand: 1.2,
  board: 1.25,
  warriors: 1.4,
  quietDays: 10,
  stores: 12,
  captain: "Sarnai",
  deputy: "Oyuna",
  oyunaPortrait: {
    portrait: "contacts/tena/oyuna.jpg",
    description: "Oyuna raises an eyebrow, her warriors on the beach behind her.",
  },
  sonsPortrait: {
    portrait: "contacts/tena/sons.jpg",
    description: "The nine green-faced sons of Tengis sit looking bored in their boat.",
  },
  horseBoat: "Sarnai's horse boat",
  monster: "felt monster",
  map: "Enkhe's map of the hub",
  passengers: "nine undead sons",
  finished: "From down here your face is mostly chin and nostrils.",
  falls: "A concubine falls out of the war tent, swears and climbs back up.",
  lease: "The grey horse stamps once. Two carrots. He stamps again.",
  birthday: "The men are baking a birthday cake for Sarnai.",
  deputyBirthday: "The men are baking a birthday cake for Oyuna.",
  hire: "Take Sarnai on",
  // Hiring has no reply page yet. Oyuna's next greeting keeps her own portrait.
  sarnaiAboard: {
    path: "outcomes/tena/sarnai.jpg",
    description: "Sarnai stands at the bow of her horse boat as Oyuna watches from the pier.",
  },
  learn: "Learn throat singing",
  try: "Gargle",
  again: "Try again",
  why: "What is it for?",
  sing: "Sing",
  music: "Two notes. The horses come closer to listen.",
  nomi: "Nomi",
  children: "The nine sons",
  attendant: "Tuya",
  sons: "The nine sons",
  alongside: "The sons have come alongside. Press C.",
  give: "Give them the money",
  refuse: "Refuse",
  sulk: "The sons sulk alongside.",
  leave: "The sons paddle off.",
  raid: (good: string) => `A rider leaps aboard, takes one load of ${good} and jumps back.`,
  chew: "The felt monster is awake. It's been chewing the provisions.",
  asleep: "The monster is asleep again.",
  grumble: "The riders grumble. It's been too long since we took an island.",
  lap: "Saruul is going straight. Anchor at Dzuun.",
  returned: "All nine aboard. Take them back to Uulen.",
  ready: "Ogdo has struck. Press C to settle the sea.",
  lost: "Ogdo is ready for another go. Press C in Tena.",
};

const sights: Record<string, string> = {
  Ordan:
    "A rickety war tent towers over the island. A saddle for two. A horse kicked Ogdo in the face when he was two. A good omen.",
  Dzuun: `A child's saddle by the racetrack. One lap takes ${T.lapSeconds} seconds.`,
  Khevt:
    "Horses in the houses, people in the yard. A saddle for a human, for some kinky reason, or for a sea monster.",
  Tolgai: "A side-saddle at the foot of a colossal statue, finished up to the knees.",
  Suun: "Mares and strong fermented milk. Tengis's cup has never been washed.",
  Boroo: "Tengis's oar hangs over the treadmill boatyard.",
  Zurag: "Felt maps of the empire cover the whole disc. The map of the hub is crawling with teeth.",
  Uulen: "Nine tombs for the nine undead sons of Tengis.",
  Gants: "An island of warrior women. No proof of Tengis. The chief says that proves it.",
};
export const lesson: Step[] = [
  { text: T.learn, choices: [{ says: T.learn, after: words.lesson }] },
  { text: words.how, choices: [{ says: T.try, after: words.firstTry, unseen: true }] },
  { text: words.firstTry, choices: [{ says: T.again, after: words.secondTry, unseen: true }] },
  { text: words.tone, choices: [{ says: T.why, after: words.use }] },
];
export const felt = {
  sky: "#79c9ed",
  red: "#941f32",
  cream: "#fff3d6",
  stone: "#f9dbad",
  boat: "#ac3447",
  gap: 80,
  approach: 360,
  scale: 1.5,
  track: 0.58,
  knees:
    "M-29 20L-25 14H-20V-6Q-12 -14 -4 -6L-1 20ZM2 20L5 -6Q14 -14 21 -6V14H26L30 20ZM-32 20H33V26H-32Z",
  chin: "M-19 -7L-24 -23L-18 -37Q0 -47 18 -37L24 -23L19 -7L8 0H-8ZM-14 -24Q-11 -32 -3 -25Q-10 -21 -14 -24ZM3 -25Q11 -32 14 -24Q10 -21 3 -25ZM-10 -16Q0 -18 10 -16Q0 -13 -10 -16Z",
  skiff: "M-30 -9Q3 -14 35 0Q3 14 -30 9ZM-22 -8V8M-11 -9V9M0 -8V8M11 -6V6M-8 -18L-3 18M-1 -18L5 18",
};
export const tena: SeaClaims = {
  sea: TENA,
  former: "Sea of Final Notices",
  colours: { plate: felt.red, words: felt.cream },
  plate: {
    wash: felt.sky,
    ink: felt.red,
    motifs: [
      "M-25 -3Q-21 -12 -13 -6Q-6 -4 1 -6L8 -15L11 -13L13 -16L14 -11L20 -6L18 -3L12 -5L10 1L24 5L25 8L9 5L15 10L13 12L4 4L-8 3L-17 11L-21 10L-13 1L-24 5L-26 3L-16 -2Q-19 -7 -25 -3ZM3 -8L7 -14M1 -10L5 -15",
      "M-20 0l4 -4m0 8l8 -8m0 8l8 -8m0 8l8 -8m0 8l8 -8m0 8l4 -4M-10 -8L0 -18L10 -8M-10 8L0 18L10 8",
    ],
  },
  contacts: locals.map(({ island, name, former, greeting, portrait, description }) => ({
    island,
    name,
    former,
    greeting,
    portrait,
    description,
    opening: sights[island],
  })),
  memories: {
    ...Object.fromEntries(
      locals.map(({ name, conquered, mandate }) => [name, { greetings: { conquered, mandate } }]),
    ),
    [T.deputy]: { greetings: words.deputy },
  },
  first: { lines: [words.first] },
  wares: {
    Boroo: [
      {
        drive: "horse",
        level: 1,
        coin: 200,
        name: "Fit horse paddles",
        about: "Horses eat provisions and stop in a storm.",
      },
    ],
  },
  problems: [
    {
      island: "Dzuun",
      steps: [
        { text: words.asks.Saruul, choices: [{ says: "Race clockwise round Dzuun", next: 1 }] },
        { text: T.lap, choices: [{ says: "Finish the race" }] },
      ],
    },
    {
      island: "Khevt",
      steps: [
        { text: words.asks.Munkha, choices: [{ says: "Talk to the grey horse", next: 1 }] },
        {
          text: T.lease,
          speaker: {
            name: "The grey horse",
            portrait: "contacts/tena/horse.jpg",
            description: "The grey horse looks sideways over two carrots on the sill.",
          },
          choices: [
            {
              says: "Two carrots for a night indoors",
              costs: { goods: { provisions: 2 } },
              after: "Stamp.",
            },
            {
              says: "Four carrots for the horse to sleep outside",
              costs: { goods: { provisions: 4 } },
              after: "Stamp. Stamp.",
            },
          ],
        },
      ],
    },
    {
      island: "Tolgai",
      steps: [
        {
          text: words.asks.Nomi,
          choices: [{ says: "Pose for Nomi", after: T.finished, unseen: true }],
        },
      ],
    },
    {
      island: "Suun",
      steps: [
        {
          text: words.asks.Chimeg,
          choices: [
            {
              says: "Tell her it's in her hand",
              after: "She puts it down and loses it again.",
              unseen: true,
              next: 1,
            },
          ],
        },
        { text: "She's about to fill it again.", choices: [{ says: "Put the cup on its shelf" }] },
      ],
    },
    {
      island: "Boroo",
      steps: [
        {
          text: words.asks.Batu,
          choices: [
            {
              says: "Work the horse's shift",
              after: "The crew walks. The horse watches.",
              unseen: true,
            },
          ],
        },
      ],
    },
    {
      island: "Zurag",
      steps: [
        {
          text: words.asks.Enkhe,
          pickup: T.monster,
          more: "It's asleep in the hold. Rough water wakes it.",
          choices: [
            {
              says: "Bring it back quietly",
              after: "Enkhe sews the monster back on and gives you a copy of the map.",
              unseen: true,
              take: [T.monster],
              give: [T.map],
            },
          ],
        },
      ],
    },
    {
      island: "Uulen",
      steps: [
        {
          text: words.asks.Tuya,
          instead: quietTombs,
          choices: [{ says: "Take all nine sailing", next: 1, give: [T.passengers] }],
        },
        {
          text: "Nine out. Nine back.",
          instead: quietTombs,
          choices: [{ says: "Bring them ashore", take: [T.passengers] }],
        },
      ],
    },
    {
      island: "Gants",
      steps: [
        { text: words.asks.Sarnai, choices: [{ says: "Find out", next: 1 }] },
        {
          text: T.birthday,
          instead: birthday,
          choices: [{ says: "Tell her" }, { says: "Keep the secret" }],
        },
      ],
    },
  ],
  challenge: {
    won: T.ready,
    lost: T.lost,
    name: "Ogdo's flagship",
    text: words.declaration,
    says: "Fight Ogdo",
    drive: "horse",
    build: { kind: "skiff", hands: 2, hull: 65, rig: 100, gear: [] },
  },
  conflict: {
    island: "Ordan",
    text: "Who is the true heir of Tengis?",
    choices: [
      {
        says: "Declare them conquered",
        as: "conquered",
        picture: {
          path: "outcomes/tena/conquered.jpg",
          description:
            "Below the leaning war tent, Ogdo points at a blank page as the clerk glares at him.",
        },
      },
      {
        says: "Inherit the mandate of God",
        as: "mandate",
        picture: {
          path: "outcomes/tena/mandate.jpg",
          description: "Two laughing riders board the flagship as Ogdo scowls from the quay.",
        },
      },
    ],
  },
  perks: {
    conquered: {
      name: "Conqueror",
      does: "Other peoples give in to demands sooner. The Tenerai resent it.",
    },
    mandate: {
      name: "Heir of Tengis",
      does: "Riders help you board. They grumble if you stop conquering. The Bureau sees a rival.",
    },
  },
  button: { at: "conflict", says: words.button, result: "works", reply: tengis },
  contact,
  activities,
  canOffer: available,
  beforeLanding: "unrecorded",
  onTick: passTena,
  onAnswer: settle,
  valid: validTena,
};
