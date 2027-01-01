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
      "So you're the heir of Tengis. And which horse kicked *you* in the face? None of them? Not even a small one? I was two. I've got a dent you could keep an egg in. Well. I'm saying nothing.",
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
      "They say the heir of Tengis will ride in a straight line. Off the end of this island and on to the next one, and never lean. I'd love to see that. I'd stand there and I'd fucking weep.",
  },
  {
    island: "Khevt",
    name: "Munkha",
    portrait: "contacts/tena/munkha.jpg",
    description: "Munkha looks back at a grey horse in the doorway. Two people camp outside.",
    former: "The Unfinished Hill",
    greeting: "Wipe your feet. The horses have just done the floor.",
    conquered:
      "The horses took the news badly. They'd been telling the foals that they were an empire. Now they've moved me further out in the yard, so I'm in the sea from about four in the morning.",
    mandate:
      "You're the heir of Tengis, so you'll be wanting his saddle. We've kept it oiled for nine generations. It doesn't fit a horse. It's got straps I've never liked to ask about. And we never did find out which of you goes on top.",
  },
  {
    island: "Tolgai",
    name: "Nomi",
    portrait: "contacts/tena/nomi.jpg",
    description: "Nomi has stone dust on her head. The giant statue behind her stops at the knees.",
    former: "The Buried Well",
    greeting:
      "That's the great Tengis, that is. Magnificent, isn't he? I'm very proud of the knees.",
    conquered:
      "You've conquered us, so you'll be wanting a statue of your own. I could do the knees, if you've got the coin. Everybody's knees are much the same. I've had a dozen people swear that those are Tengis's up there, and they're my brother's.",
    mandate:
      "A mandate from God, is it? And does God pay up front? Only I've done work for a mandate before. I got a mandate, a blessing and half a sheep, and the sheep was the only one the quarry would take.",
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
      "You're the heir, so you've got to drink out of Tengis's cup. He had it in his hand the night he took the disc, and nobody's washed it since. There's a skin on it. That's history, that is. Go on. Chew it.",
  },
  {
    island: "Boroo",
    name: "Batu",
    portrait: "contacts/tena/batu.jpg",
    description: "Batu looks over his shoulder at the boatyard. A horse works a paddle wheel.",
    former: "The Hollow Witness",
    greeting:
      "Four good horses walking that treadmill all day, and you lot sitting up on deck with perfectly good legs. It's backwards, is what it is.",
    conquered:
      "Conquered us, have you? And how did you get here to do it? Sitting down, I expect. Well, get on the fucking treadmill and show us how it's done.",
    mandate:
      "Tengis would have put his crew on the treadmill and given the horses a cabin with a window. It's not in any of the songs. I asked the singers why not, and they said it didn't scan. You're his heir. You have a think about that.",
  },
  {
    island: "Zurag",
    name: "Enkhe",
    portrait: "contacts/tena/enkhe.jpg",
    description: "Enkhe in round glasses beside a toothy red monster on a felt map.",
    former: "The Grateful Choir",
    greeting:
      "This is our map of the hub, the very middle of the disc. That creature there has teeth on the inside and the outside. We conquered it. You can tell by the arrow.",
    conquered:
      "I've put you on the map. It took me two evenings, I did the hat and everything. You're the small one, being eaten.",
    mandate:
      "You're the heir of Tengis, so the hub belongs to you, and so does everything that lives in it. Sign here, and here, and don't hum while you do it. That one eats sound. Good luck with that one.",
  },
  {
    island: "Uulen",
    name: "Tuya",
    portrait: "contacts/tena/tuya.jpg",
    description: "Tuya clutches a pair of blue slippers beside nine stone tombs.",
    former: "The Scale Model",
    greeting:
      "Those are the nine sons of Tengis. They're all dead, they're all up, and not one of them can find his own slippers. Don't sit there, that's a tomb, and he's particular.",
    conquered:
      "I told the sons we'd been conquered. I went round all nine with a lamp and said it slowly. Six of them asked if it was lunch. One of them said, by whom? And I thought, oh, he's having a good day. And then he asked if it was lunch.",
    mandate:
      "Another heir of Tengis. Lovely. We had one at the festival, and he cried. The sons will want to tell you all about the siege, and there wasn't one. Still, you're family now. You can do their feet on Thursdays.",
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
      "Heir of Tengis, are you? Heir to a *man*? I'd keep that quiet, if I were you. I had a father, and I've never felt the need to bring it up.",
  },
];
export const words = {
  first:
    "Kind of inconvenient riding horses on a planet composed primarily of small islands, isn't it?",
  sarnai: {
    man: "You steered here? Yourself? With nobody holding your hand? Girls, come and look at this one, he's practically house-trained.",
    woman:
      "You want to conquer the whole disc, do you? Every girl on this island wanted that when she was nine. Then she got a fucking hobby.",
    neither:
      "You! The prophecy is fulfilled! I pledge my fealty to you and will be by your side as you ascend as God Throne [character name]! The beaches will be soaked in the blood of your enemies by my spear!",
  },
  oyuna: {
    neither:
      "Sarnai's gone off with you, so I'm chief now. The men asked if that changes anything for them. It fucking doesn't.",
    man: "Sarnai left us for *that*? Stand up straight. No, that's worse.",
    woman: "Still conquering, are you? Lovely. Some of us have an island to run.",
  },
  deputy: {
    conquered:
      "So we've been conquered by the captain our own chief went off with. I'd look up what to call that, if we had a book. I've told the men it was their fault. They were ever so sorry.",
    mandate:
      "Sarnai always said there was a prophecy. She'd get up on that rock with her arms out, and we'd all go quiet. Most weeks it was about whose turn it was to do the potatoes.",
  },
  asks: {
    Saruul:
      "I've only got the one direction. I've raced round this track for nineteen years, and it's left, left, left, and now I can't fucking stop. I went to see my mother, and I had to go round her six times. She's not well. She was sick in a hat. So I need unwinding. Sail your ship once round the island, clockwise, good and close in, and I'll race you from the track. Nobody here's fast enough to do it. I don't need you to win. I just need somebody on the wrong side of me, all the way round. Do that, and the island's yours.",
    Munkha:
      "I'd like one night indoors. Just the one. My grandfather was short of money one winter, and he signed a lease, and now the horses have got the house and I've got the yard. They're not cruel about it. They put a bucket out for me. You talk to the grey one, he does the lettings. He won't fucking look at me. Get me a night with a roof on, and the island's yours.",
    Nomi: "Everybody agrees about Tengis's feet. I could get forty people to sign for the feet. Then I got to the knees, and there was a fight about the rest of him, and somebody's uncle died, and the money stopped. I don't need him to be right. I need him to be finished. So he's having your face. Get up on that box and look like you own something. Do it well, and you'll own the island.",
    Chimeg:
      "I've lost the cup. Tengis's cup, the holy one. My family's looked after it for six hundred years. We've lost two houses and an aunt, and we never lost that cup. They'll put me in the lake. Get it back on its shelf, and the island's yours. Hold on, I'll have a drink and think where I had it.",
    Batu: "One of the horses has gone on strike. I only asked him a question. I said, where's it going, this boat you're walking? And he stopped. I said, what are you, a fucking animal? Well, somebody's got to walk his shift, and it ought to be somebody who's been sitting down. Lend me your crew, and you can have the island.",
    Enkhe:
      "A monster has got off my map of the hub. Six legs, no face. He's the first thing I ever got right. Now there's a hole in the felt, and it goes further back than the felt does, and this morning it had my fucking scissors. He's asleep on your ship. Bring him back without waking him, and the island's yours.",
    Tuya: "Would you take the sons out for a sail? Anywhere. I've done six hundred years of slippers. Every morning they want to know what's for lunch, and they don't even *eat*. I want to sit down in a room with nobody's sons in it. Bring all nine back, and the island's yours. I don't mind if you hit something.",
    Sarnai:
      "The men have stopped complaining. All of them, all at once, last Tuesday. I called Gansukh a waste of a hat, and he said, yes, chief, and he *smiled*. One of them had flour on him. It's a revolt. Find out, and the island's yours. Somebody is going to fucking die, and I want to know if it's me.",
  },
  lesson:
    "You've got a singing neck. I saw it when you came up the beach, and I thought, there's two people could live in that. I can teach you to sing two notes at once. We all do it here. You can't do it sober. I mean *I* can't. I've never fucking tried.",
  how: "Take a big mouthful of this milk. Don't swallow. Now gargle. That's the low note, that's you being the ground. Now sing a high one, over the top. Now forget about the milk. It's forgotten about you.",
  firstTry: "The milk goes up your nose. A horse leaves the room.",
  secondTry: "Two notes come out. One of them is yours.",
  tone: "There! That's two! That one's the kettle, and that one's the wind, and that one's... no, that one's you being sick. Lovely tone, though.",
  use: "For? It's for when you're on your own with a horse and you want there to be three of you.",
  crew: "Captain, your new singing's very good. Both of it. Please fucking stop.",
  button: "I AM TENGIS",
  no: "No you're not.",
  pose: "No you're not. You only look like the statue because you posed for the statue. You had a sandwich. I watched you do it.",
  chin: "That statue's got your face because I put it there. I'll give you the chin. I *gave* you the chin.",
  sons: ["Dad?", "Dad!", "He's shorter than he was.", "Dad, have you got any money?"],
  tuya: "They think you're their father? Great Brian. He's been dead six hundred years, and he was late even then. Do you want their slippers now, or shall I send them on?",
  money: "Dad! It's us, the boys! We need forty coins, and we'd rather not say what for.",
  paid: ["Told you he'd cough up.", "Love you, Dad.", "Don't tell him about the horse."],
  refused: [
    "You were never there for us.",
    "He was dead.",
    "He was never fucking there *before* that.",
  ],
  declaration:
    "To the Bureau of Levels, to the Perpetual Salvage Company, and to the captain who has taken eight of our nine islands. We four great powers have shared this disc long enough. I, Warlord Ogdo, declare war on you all. I shall begin with the captain, who is nearest.",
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
  finished:
    "The statue's finished, and it's got your face. From down here it's mostly chin and nostrils.",
  falls: "A concubine falls out of the war tent, swears and climbs back up.",
  lease:
    "The grey horse looks at you over the windowsill and stamps twice. That's two carrots, and Munkha gets a night indoors. Then he stamps four times and looks at the yard. That's four carrots, and he'll sleep out there himself.",
  birthday:
    "It isn't a revolt. The men are baking a birthday cake for Sarnai. It's a surprise, and they'd like it to stay one.",
  deputyBirthday:
    "It isn't a revolt. The men are baking a birthday cake for Oyuna. It's a surprise, and they'd like it to stay one.",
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
  music: "You sing both notes at once. The horses come closer to listen.",
  nomi: "Nomi",
  children: "The nine sons",
  attendant: "Tuya",
  sons: "The nine sons",
  alongside: "The nine sons of Tengis have come alongside in a boat. Press C to talk to them.",
  give: "Give them the money",
  refuse: "Refuse",
  sulk: "The nine sons are alongside, sulking. They want us to see it.",
  leave: "The nine sons have finished sulking and paddled off.",
  raid: (good: string) =>
    `A young rider jumps aboard, steals one load of ${good} and jumps off again. It's a sport here.`,
  chew: "Rough water. The felt monster's woken up in the hold, and it's been chewing the provisions. Keep to calm water until it drops off.",
  asleep: "The felt monster's asleep again. Take it to Enkhe at Zurag, quietly.",
  grumble:
    "The riders are grumbling. They signed up to conquer the disc, and it's been too long since we took an island.",
  lap: "Once round Dzuun, clockwise. Saruul's stopped turning left. Anchor at Dzuun and press C.",
  returned:
    "The nine sons have had their sail, and we've counted them twice. Take them back to Tuya at Uulen.",
  ready:
    "Ogdo's hauled his flag down. Anchor at Ordan and press C to decide what happens to this sea.",
  lost: "Ogdo won that one, and he's told everybody. To fight him again, press C anywhere in Tena.",
};

const sights: Record<string, string> = {
  Ordan:
    "A war tent several storeys high, bigger than the island and leaning badly. Ogdo's proof that he's the heir of Tengis is a saddle for two. Also, a horse kicked him in the face when he was a toddler. That's a good omen here.",
  Dzuun: `A racetrack. One lap takes ${T.lapSeconds} seconds. By the finish is a child's saddle that belonged to Tengis, who they say was emperor of the whole disc. It proves that Dzuun is his true heir.`,
  Khevt:
    "The horses are in the houses, and the people are in the yard. The best room has the saddle of Tengis, who they say was emperor of the whole disc. It's for a human, for some kinky reason, or for a sea monster.",
  Tolgai:
    "A colossal statue of Tengis, who they say was emperor of the whole disc. It's finished up to the knees. His side-saddle is at the foot of it, to prove that Tolgai is his true heir.",
  Suun: "Mares, and barrels of their milk, fermented and very strong. There's a shelf for the cup of Tengis, who they say was emperor of the whole disc. It has never been washed.",
  Boroo:
    "A yard for boats with horses on treadmills to turn the paddles. Over the gate is the oar of Tengis, who they say was emperor of the whole disc. It makes Boroo his true heir.",
  Zurag:
    "Felt maps on every wall show the empire of Tengis, which covers the whole disc. The map of the hub is crawling with things with teeth. Zurag says that proves it's his true heir.",
  Uulen:
    "Nine tombs, all open, for the nine undead sons of Tengis. They say he was emperor of the whole disc. They can't agree on anything else about him.",
  Gants:
    "An island of warrior women. Every other island here has something to prove it's the true heir of Tengis, the dead emperor. Gants has nothing. The chief says that proves it.",
};
export const lesson: Step[] = [
  {
    text: "Chimeg can teach you to sing two notes at once.",
    choices: [{ says: T.learn, after: words.lesson }],
  },
  { text: words.how, choices: [{ says: T.try, after: words.firstTry, unseen: true }] },
  {
    text: "Have another go. More gargling. Less nose.",
    choices: [{ says: T.again, after: words.secondTry, unseen: true }],
  },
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
        about:
          "Horses walk a treadmill, so you can sail against the wind. They eat provisions, and they stop work in a storm.",
      },
    ],
  },
  problems: [
    {
      island: "Dzuun",
      steps: [
        { text: words.asks.Saruul, choices: [{ says: "Race clockwise round Dzuun", next: 1 }] },
        {
          text: "I'm going straight! Look at me, I'm going straight! I'm going to go and see my mother, and I'm going to walk right up to her.",
          choices: [{ says: "Finish the race" }],
        },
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
              after:
                "She looks at the cup in her hand. She puts it down somewhere, and now she's lost it again.",
              unseen: true,
              next: 1,
            },
          ],
        },
        {
          text: "The cup's behind the barrel. Any second now she's going to find it and fill it again.",
          choices: [{ says: "Put the cup on its shelf" }],
        },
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
              after:
                "Your crew walks the treadmill until sundown. The horse comes to watch, and brings his friends.",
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
          more: "The felt monster is asleep in your hold. Rough water will wake it.",
          choices: [
            {
              says: "Bring it back quietly",
              after:
                "Enkhe sews the monster back on to the map, and the hole closes. You get a copy of the map to keep.",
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
          text: "You're back! I sat down for the whole afternoon, and nobody asked me for anything. Is that all nine of them? Count them for me. I can't look.",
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
    text: "You've got all nine islands now, and every one of them says it's the true heir of Tengis. Settle it. You can tell us we're conquered, and we'll do as we're told, and we won't like it. Or you can be the heir yourself, and take his mandate from God, and go and conquer the whole disc.",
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
      does: "Other peoples give in to your demands sooner. The Tenerai do as they're told and resent it.",
    },
    mandate: {
      name: "Heir of Tengis",
      does: "Tenerai riders help you board other ships. They grumble if you go too long without taking an island. The Bureau of Levels sees you as a rival emperor.",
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
