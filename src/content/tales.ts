/** Landmarks, each with a card to answer, and everything else there is a card about. Drafts, for Evan's edit. */
import { EVENTS, type EventId } from "./events";
import { STORY_PLACES, type StoryId } from "./story-places";
import type { Mark, Tale } from "./talk";
import type { Band } from "./tuning";

export { type Mark, type Outcome, TALE_LEAVES, type Tale, type TaleChoice } from "./talk";

/** Hand-made places. Each planet has some of them, each on an island of its own. */
export interface Landmark extends Mark {
  band: Band;
  /**
   * Distance to the coast at evenly spaced angles, as shares of the farthest. Any number of them. A
   * continent's begins on the side toward the hub, which is where its bays have to be: nobody gets out
   * of one that opens on the rim.
   */
  coast?: readonly number[];
}

/**
 * What the best choice comes to, in coin, after costs and chances: about what a day's gathering in
 * those waters does. Worth going a little out of the way for, once.
 */
export const LANDMARK_WORTH: Record<Band, readonly [number, number]> = {
  easy: [15, 40],
  middling: [35, 90],
  hard: [80, 150],
};

const LONG = [
  1, 0.86, 0.64, 0.5, 0.46, 0.5, 0.64, 0.84, 0.96, 0.84, 0.64, 0.5, 0.45, 0.5, 0.64, 0.86,
];
const SQUARE = [0.72, 0.8, 1, 0.8, 0.72, 0.8, 0.98, 0.8, 0.72, 0.8, 1, 0.8, 0.72, 0.8, 0.98, 0.8];

export const LANDMARKS = {
  // Near the hub, where it is only a little odd.
  complaints: {
    name: "The Complaints Desk",
    note: "open",
    band: "easy",
    title: "The Complaints Desk",
    text: "There's a desk on the beach where you can complain about the sea. It has a chair on each side. There's nobody in the clerk's chair, but it's still warm.",
    choices: [
      {
        says: "Make a complaint",
        after:
          "A hand comes out of the drawer, stamps your complaint, and files it with all your others. You had no idea there were so many. It slides you a little coin and goes back in.",
        gives: { coin: 15 },
      },
      {
        says: "Take the clerk's chair",
        costs: { goods: { provisions: 3 } },
        after:
          "You're there till dusk. Eleven people show up to bitch about the sea, and you tell nine of them they're right. There's an envelope in the drawer with a day's pay in it, so you take it.",
        gives: { coin: 40 },
      },
      {
        says: "Leave",
        after: "You leave. There's nobody else on that beach. Behind you, somebody says “Next”.",
      },
    ],
  },
  bell: {
    name: "The Courtesy Bell",
    note: "please ring",
    band: "easy",
    coast: [1, 0.82, 0.7, 0.78, 0.9, 0.76, 0.62, 0.7, 0.84, 0.7, 0.6, 0.78],
    title: "The Courtesy Bell",
    text: "There's a bell on a frame, hanging over the water. A notice asks you to ring it if you need anything. It doesn't say who comes.",
    choices: [
      {
        says: "Ring it",
        after: "Nobody comes. Then a crate does, up from below, fast, like somebody threw it.",
        gives: { goods: { salvage: 3 } },
        or: {
          chance: 0.3,
          after:
            "A much bigger bell answers, from a long way down. It shakes the boat so hard that planks pop.",
          gives: { hull: -12 },
        },
      },
      {
        says: "Take the rope",
        promised: true,
        after:
          "It's good rope, so you untie it and take it with you. The bell swings a little without it, like it was about to say something.",
        gives: { goods: { fibre: 6 } },
      },
      {
        says: "Say you don't need anything",
        after: "You don't need a damn thing. The bell doesn't get to hear that a lot.",
      },
    ],
  },
  daylight: {
    name: "The Day Light",
    note: "lit, days only",
    band: "easy",
    title: "The Day Light",
    text: "It's a lighthouse, and it's lit at high noon. The keeper puts it out every night, to save oil. Nobody's had the heart to say anything about it.",
    choices: [
      {
        says: "Go up and look",
        promised: true,
        after:
          "You can see for miles up there. The keeper has written the name of every island on the glass, right where you see it, so you copy them all down.",
        gives: { charts: true },
      },
      {
        says: "Cook the keeper supper",
        costs: { goods: { provisions: 4 } },
        after:
          "The keeper gets paid every month and has nowhere to spend it, so you're told to take some of the damn money. Then you get shown the view, which has the name of every island written on the glass.",
        gives: { coin: 20, charts: true },
      },
      {
        says: "Sail on",
        after: "You sail on. At dusk the light goes out, right when you could have used it.",
      },
    ],
  },
  model: {
    name: "The Scale Model",
    note: "1 : 200",
    band: "easy",
    title: "The Scale Model",
    text: "Somebody has built a model of this island, on this island. There's a little boat at anchor next to it. It's your boat, right down to the patches.",
    choices: [
      {
        says: "Fix the little boat",
        costs: { goods: { timber: 2 } },
        promised: true,
        after:
          "It takes two splinters and an afternoon. At about four o'clock your real hull quits creaking.",
        gives: { hull: 30 },
      },
      {
        says: "Leave some coin on the little dock",
        costs: { coin: 5 },
        after:
          "You leave it there overnight. In the morning there's one gigantic coin on the real beach. It takes all of you to roll it aboard, and somebody a whole day to make change for the goddamn thing.",
        gives: { coin: 35 },
      },
      {
        says: "Pick the little boat up",
        after:
          "Some junk falls out of it. A second later the same junk, full size, falls out of the sky.",
        gives: { goods: { salvage: 3 } },
        or: {
          chance: 0.4,
          after:
            "Your real boat goes up in the air with it. You put the little one down as fast as you can, and the real one comes down hard.",
          gives: { hull: -10, rig: -10 },
        },
      },
      {
        says: "Touch nothing",
        after: "You back out the way you came, watching where the hell you put your feet.",
      },
    ],
  },

  // Farther out, where things have been left running.
  stairs: {
    name: "The Stairs",
    note: "goes down",
    band: "middling",
    coast: LONG,
    title: "The Stairs",
    text: "A flight of stairs comes up out of the sea, gets to the top, and goes right back down the other side.",
    choices: [
      {
        says: "Go down a little way",
        after:
          "There's a landing, and on the landing there's a crate, addressed to whoever comes next. That's you.",
        gives: { goods: { salvage: 4 } },
      },
      {
        says: "Go all the way down",
        after:
          "There's a door at the bottom, propped open with a piece of old machinery that's way too good for a doorstop. You take it, and leave them a bit of wood.",
        gives: { gadget: true },
        or: {
          chance: 0.35,
          after:
            "You count the steps going down, and again coming up. The steps come out right. The crew's one short.",
          gives: { hands: -1 },
        },
      },
      { says: "Leave them", after: "You leave the stairs alone. They were here first." },
    ],
  },
  orchard: {
    name: "The Dated Orchard",
    note: "in season",
    band: "middling",
    title: "The Dated Orchard",
    text: "Fruit trees in rows, and every tree has a year on its label. The fruit on this year's tree is ripe. So is next year's, which is a little early.",
    choices: [
      {
        says: "Pick this year's",
        promised: true,
        after: "It tastes like something you've been meaning to do all year.",
        gives: { goods: { provisions: 16 } },
      },
      {
        says: "Pick next year's",
        after:
          "The fruit's warm, and lit up from inside, and you pick the tree clean. There won't be any next year. That's next year's problem.",
        gives: { goods: { glow: 6 } },
        or: {
          chance: 0.4,
          after:
            "It isn't ready, because it hasn't happened yet. You get tomorrow all over your hands, and then all over the ship's log, and it won't come off.",
          gives: { trade: "log" },
        },
      },
      {
        says: "Leave the fruit alone",
        after:
          "You leave. At the end of a row there's a sapling with your birthday on it. Nobody walks near it.",
      },
    ],
  },
  property: {
    name: "Lost Property",
    note: "enquire within",
    band: "middling",
    coast: SQUARE,
    title: "Lost Property",
    text: "A long shed, open at the front. Everything anybody ever dropped overboard is on the shelves, with a ticket on it. The clerk has your pile ready.",
    choices: [
      {
        says: "Collect your pile",
        after:
          "It's all there, everything you ever dropped, right down to the change out of your pockets. Some of it you haven't even lost yet.",
        gives: { goods: { salvage: 3 }, coin: 20 },
      },
      {
        says: "Say the big anchor's yours too",
        after:
          "The clerk asks you to describe it. You say it's big. That turns out to be good enough.",
        gives: { goods: { metal: 12 } },
        or: {
          chance: 0.5,
          after: "The clerk looks it up. The anchor belongs to the Bureau. So does the clerk.",
          gives: { view: { bureau: -3 } },
        },
      },
      {
        says: "Turn something in",
        costs: { goods: { salvage: 1 } },
        after:
          "Nobody ever turned anything in before. The clerk writes down how honest you are, and sends everybody a copy. Suckers.",
        gives: { view: { all: 2 } },
      },
      { says: "Leave", after: "You leave. The clerk gives you a ticket for that, too." },
    ],
  },
  loom: {
    name: "The Long Loom",
    note: "in use",
    band: "middling",
    coast: LONG,
    title: "The Long Loom",
    text: "There's a loom as long as the beach, weaving away with nobody running it. It's making a picture of everything that ever happened at sea. So far it's up to last week.",
    choices: [
      {
        says: "Cut yourself a piece",
        promised: true,
        after: "You cut out some open water, where nothing was going on. Nobody'll miss it.",
        gives: { goods: { canvas: 10 } },
      },
      {
        says: "Feed it some fibre",
        costs: { goods: { fibre: 12 } },
        after:
          "The loom likes that. It runs you off a big pile of canvas, and fixes your {works} while it's at it.",
        gives: { goods: { canvas: 18 }, rig: 40 },
      },
      {
        says: "Leave it alone",
        after: "You go. When you look back, the loom has put in a little boat, leaving.",
      },
    ],
  },
  bridge: {
    name: "The Rest of the Bridge",
    note: "toll",
    band: "middling",
    coast: [
      1, 0.86, 0.68, 0.56, 0.52, 0.56, 0.6, 0.62, 0.62, 0.62, 0.6, 0.56, 0.52, 0.56, 0.68, 0.86,
    ],
    title: "The Rest of the Bridge",
    text: "Half a bridge goes out from the beach, and quits. Where the other half should be there's just fog. There's a box for the toll, though.",
    choices: [
      {
        says: "Pay the toll and walk across",
        costs: { coin: 30 },
        after:
          "You run out of bridge, and your feet keep going. There's a far side after all, and the toll over there works the other way around. They pay you to cross, and you come back a lot richer.",
        gives: { coin: 95 },
        or: {
          chance: 0.3,
          after:
            "You walk to where the bridge quits, and look at the fog. That's it. That's what you paid for. It's decent fog.",
        },
      },
      {
        says: "Build more of the bridge",
        costs: { goods: { planks: 8 } },
        after:
          "By evening the bridge is eight planks longer. Somebody out in the fog says it's about goddamn time, and slides some glow down to you.",
        gives: { goods: { glow: 9 } },
      },
      {
        says: "Stay on this side",
        after:
          "You stay put. Somewhere on the far side of that fog there's probably some other asshole doing the same.",
      },
    ],
  },

  // By the rim, where it has noticed you.
  waiting: {
    name: "The Waiting Room",
    note: "now serving you",
    band: "hard",
    coast: SQUARE,
    title: "The Waiting Room",
    text: "Four walls, some chairs, and no roof. A voice calls a number. You look down, and you're holding it.",
    choices: [
      {
        says: "Go in",
        after:
          "They have been over your case, and they are very sorry. There is a settlement in coin, and a piece of old machinery, so that you won't sue.",
        gives: { gadget: true, coin: 40 },
        or: {
          chance: 0.3,
          after:
            "They have been over your case. They are keeping one of your crew, and part of the boat, as evidence.",
          gives: { hands: -1, hull: -15 },
        },
      },
      {
        says: "Sit down and wait",
        costs: { goods: { provisions: 6 } },
        promised: true,
        after:
          "You wait all day, and nobody calls you. But when you give up and go back to the boat, somebody has fixed it.",
        gives: { hull: 60, rig: 60 },
      },
      {
        says: "Leave your number for somebody else",
        after:
          "There's nobody else here, so you leave the number on a chair. On your way out they call it again, softer.",
      },
    ],
  },
  drain: {
    name: "The Small Drain",
    note: "do not",
    band: "hard",
    title: "The Small Drain",
    text: "Just off the beach there's a hole in the sea about the size of a hat, and the sea is going down it. The plug is right there, on a chain.",
    choices: [
      {
        says: "Put the plug in",
        after:
          "The sea quits draining, and you hear for the first time how loud it was. Everything that was on its way down the hole is just floating around now, so you pick it up.",
        gives: { goods: { salvage: 14 } },
        or: {
          chance: 0.25,
          after: "The drain swallows the plug, and then the chain. The chain was around your bow.",
          gives: { hull: -25 },
        },
      },
      {
        says: "Lower some glow into it",
        costs: { goods: { glow: 2 } },
        after:
          "It lights up a room down there, with a chart of these waters on the wall. Somebody you can't see ties a lot more glow to your rope, and tugs twice.",
        gives: { goods: { glow: 8 }, charts: true },
      },
      { says: "Leave it running", after: "You leave it running. It's gotten us this far." },
    ],
  },
  choir: {
    name: "The Held Breath",
    note: "forty voices",
    band: "hard",
    coast: [1, 0.8, 0.7, 0.8, 0.96, 0.8, 0.68, 0.78, 0.94, 0.78, 0.68, 0.8, 0.98, 0.82, 0.7, 0.82],
    title: "The Held Breath",
    text: "Forty standing stones in four rows, every one with its mouth open. They're about to sing. They've been about to sing for a thousand years or so.",
    choices: [
      {
        says: "Sing them the first note",
        after:
          "They come in on the second line, and it's beautiful, damn it. When it's over, three of them walk over and ask if you're hiring.",
        gives: { hands: 3 },
        or: {
          chance: 0.35,
          after:
            "It's the wrong note. One of your crew has to stay behind and learn the right one. It could be a while.",
          gives: { hands: -1 },
        },
      },
      {
        says: "Dust them off",
        costs: { goods: { canvas: 4 } },
        after:
          "Every one of them has a light at the back of its throat. Some of the lights are loose, so you take a few. The Attendants hear that somebody dusted the choir, and are moved.",
        gives: { goods: { glow: 6 }, view: { attendants: 5 } },
      },
      {
        says: "Listen",
        after:
          "They're not quite silent. They're whispering names, very slowly. Everybody who sails for you is on the list, captains and all, and every name's pronounced right for once. Word of that gets around.",
        gives: { loyalty: 10 },
      },
      {
        says: "Tiptoe away",
        after: "You tiptoe away. Forty stone heads don't turn to look, all at once.",
      },
    ],
  },
  museum: {
    name: "The Museum of Today",
    note: "closes at five",
    band: "hard",
    title: "The Museum of Today",
    text: "Everything on show in here is from this morning. In the last room there's an empty glass case the size of your boat. The label already has your boat's name on it.",
    choices: [
      {
        says: "Donate some salvage",
        costs: { goods: { salvage: 4 } },
        after:
          "They accept it on behalf of the public. You get a plaque with your name almost right, and a stupid amount of money for a box of junk.",
        gives: { coin: 160 },
      },
      {
        says: "Sneak into tomorrow's room",
        after:
          "They're still setting tomorrow up. There's a piece of old machinery lying around that nobody'll miss till noon, so you take it.",
        gives: { gadget: true },
        or: {
          chance: 0.35,
          after:
            "An alarm goes off. You tear up your {works} getting the hell out, and drop a bunch of coin on the way.",
          gives: { rig: -30, coin: -40 },
        },
      },
      {
        says: "Buy the guide",
        costs: { coin: 6 },
        promised: true,
        after:
          "The guide has a floor plan in it. The floor turns out to be the sea, with everything that's in it for about a day's sail around.",
        gives: { charts: true },
      },
      {
        says: "Leave before five",
        after: "You get out at ten to. Behind you, somebody's measuring the glass case.",
      },
    ],
  },
  remains: {
    name: "The Previous Attempt",
    note: "looks familiar",
    band: "hard",
    title: "The Previous Attempt",
    text: "Your own ship is pulled up on the beach, with grass growing in it. Right name, right patches, dead for years. Nobody in the crew wants to say it first.",
    choices: [
      {
        says: "Strip it for parts",
        after: "It all fits your ship. Of course it does. Some of it's already on your ship.",
        gives: { goods: { planks: 12, metal: 8 } },
        or: {
          chance: 0.35,
          after:
            "You lose your nerve and take nothing. Then you count heads, and somebody came back with you.",
          gives: { trade: "extra" },
        },
      },
      {
        says: "Bury it",
        costs: { goods: { timber: 6 } },
        after:
          "You start digging, and there's already a box down there. It's full of coin, with a note in your handwriting that says you need it more than you did.",
        gives: { coin: 140 },
      },
      { says: "Leave quickly", after: "You leave quickly. The other you doesn't." },
    ],
  },

  // Too big to be islands.
  mainland: {
    name: "The Mainland",
    note: "size on request",
    band: "middling",
    continent: true,
    coast: [
      0.88, 0.72, 0.52, 0.38, 0.33, 0.36, 0.5, 0.72, 0.9, 1, 0.97, 0.84, 0.74, 0.7, 0.72, 0.78,
      0.86, 0.92, 0.9, 0.84, 0.8, 0.82, 0.88, 0.95, 0.98, 0.92, 0.84, 0.8, 0.74, 0.66, 0.56, 0.5,
      0.52, 0.62, 0.74, 0.82, 0.8, 0.86, 0.94, 0.94,
    ],
    title: "The Mainland",
    text: "This one keeps going, way past where a decent island would have quit. A sign on the beach says to get in line if you want to know how big it is. The line goes inland.",
    choices: [
      {
        says: "Walk to the front of the line",
        costs: { goods: { provisions: 8 } },
        after:
          "You walk for two days and meet the front of the line, coming back. They say it isn't worth it. They give you all the stuff they'd been saving for when they got there.",
        gives: { goods: { glow: 4, salvage: 4 } },
      },
      {
        says: "Ask who's sick of standing in line",
        promised: true,
        after:
          "Two of them are. They've been in that line since they were kids, and they'd like to try the sea.",
        gives: { hands: 2 },
      },
      {
        says: "Take its word for it",
        after: "You take the sign's word for it that it's big. Fine. It's big.",
      },
    ],
  },
  overdue: {
    name: "The Overdue Country",
    note: "on loan",
    band: "hard",
    continent: true,
    coast: [
      0.33, 0.34, 0.4, 0.52, 0.68, 0.84, 0.95, 1, 0.96, 0.86, 0.8, 0.82, 0.78, 0.74, 0.76, 0.84,
      0.88, 0.82, 0.74, 0.7, 0.72, 0.7, 0.76, 0.84, 0.86, 0.8, 0.78, 0.84, 0.9, 0.88, 0.94, 0.99,
      0.97, 0.9, 0.78, 0.64, 0.5, 0.41, 0.36, 0.34,
    ],
    title: "The Overdue Country",
    text: "Somebody borrowed this whole country and never took it back. There's a label on the beach with the date it was due, which was before there were dates. The fine's been building up ever since.",
    choices: [
      {
        says: "Pay something toward the fine",
        costs: { coin: 40 },
        after:
          "It barely makes a dent. But everybody on the disc owed a share of that fine, so everybody gets a receipt with your name on it.",
        gives: { view: { all: 4 } },
      },
      {
        says: "Cut down a few trees",
        after:
          "You help yourself to some trees, since nobody's asked for the place back so far. They have lights in them, and don't seem to mind.",
        gives: { goods: { timber: 8, glow: 8 } },
        or: {
          chance: 0.3,
          after:
            "The date on the label changes to today. Everybody gets a letter saying whose fault that is.",
          gives: { view: { all: -2 } },
        },
      },
      { says: "Leave it as you found it", after: "You leave it like you found it, which is late." },
    ],
  },
  inland: {
    name: "The Inland",
    note: "coast not included",
    band: "hard",
    continent: true,
    coast: [
      0.8, 0.78, 0.68, 0.54, 0.4, 0.34, 0.36, 0.48, 0.66, 0.84, 0.95, 1, 0.94, 0.84, 0.78, 0.8,
      0.88, 0.92, 0.86, 0.78, 0.8, 0.9, 0.96, 0.9, 0.8, 0.76, 0.8, 0.88, 0.94, 0.98, 0.92, 0.76,
      0.58, 0.44, 0.38, 0.4, 0.52, 0.66, 0.76, 0.82,
    ],
    title: "The Inland",
    text: "The people here have heard of the sea, and they don't believe in it. You're standing in it up to your knees. They're being very kind to you about this.",
    choices: [
      {
        says: "Bring them a bucket of sea, and lunch",
        costs: { goods: { provisions: 5 } },
        after:
          "They pass the bucket around, and somebody tastes it. It goes straight into their museum of things nobody can explain. They tell you to take whatever you want out of there, and go.",
        gives: { goods: { glow: 7, salvage: 3 } },
      },
      {
        says: "Agree that there's no sea",
        after:
          "It's a weight off, honestly. They give you enough planks to build a house, for your new life on land. You thank them, and carry the planks out to the boat you don't have.",
        gives: { goods: { planks: 16 } },
        or: {
          chance: 0.25,
          after:
            "One of your crew has been thinking the same thing for a while, that there's no sea, and decides to stay.",
          gives: { hands: -1 },
        },
      },
      {
        says: "Wish them well",
        after: "You wish them well. They watch you walk out to where you say the boat is.",
      },
    ],
  },
} as const satisfies Record<string, Landmark>;
export type LandmarkId = keyof typeof LANDMARKS;
export const LANDMARK_IDS = Object.keys(LANDMARKS) as LandmarkId[];

/** Everything there can be a card about on the chart: those, and the places put there by hand. */
export type MarkId = LandmarkId | StoryId;
export const MARKS: Record<MarkId, Mark> = {
  ...LANDMARKS,
  ...(Object.fromEntries(STORY_PLACES.map((p) => [p.id, p])) as unknown as Record<StoryId, Mark>),
};
export const MARK_IDS = Object.keys(MARKS) as MarkId[];

/** Every card there is, whatever it is about. */
export const TALES: Record<MarkId | EventId, Tale> = { ...MARKS, ...EVENTS };

/** How many landmarks and continents a planet has. */
export const PLACED = { landmarks: 7, continents: 2 } as const;

/** Numbers for raising a continent. *Start values.* */
export const CONTINENT = {
  /** How far its coast gets from its middle: as far as there is room for, between these, */
  size: [1250, 1600],
  /** and always this many times as far as that of any other island. */
  over: 1.21,
  /** How far from the middle of its region its own middle may be, */
  off: 500,
  /** and how far off the islands it needs out of its way may be put. */
  spread: 2700,
} as const;

/** What the page says around a card. */
export const TALE_WORDS = {
  costs: (what: string) => `Costs ${what}.`,
  /** It costs more than the player has. */
  short: "You don't have enough.",
  gives: (what: string) => `Gives ${what}.`,
  chance: (percent: number) => `${percent}% chance it goes another way.`,
  /** On the way out: there is no second time. */
  once: "It won't be offered again.",
  /** For the button that puts the card away. */
  close: "Carry on",
  came: "What came of it",
  coin: (n: number) => `${n} coin`,
  /** In a list of what a choice would give. */
  offers: {
    hull: "some mending of the hull",
    rig: { sails: "some mending of the sails", engine: "some mending of the engine" },
    hands: (n: number) => (n === 1 ? "a hand for the crew" : `${n} hands for the crew`),
    charts: "a chart of these waters",
  },
  got: (what: string) => `You have gained ${what}.`,
  lost: (what: string) => `You have lost ${what}.`,
  /** There was no room aboard for it. */
  left: (what: string) => `There is no room for ${what}, so it stays behind.`,
  hands: (n: number) => (n === 1 ? "one hand" : `${n} hands`),
  berths: (n: number) =>
    n === 1
      ? "There is no berth for one hand, who stays."
      : `There are no berths for ${n} hands, who stay.`,
  hull: { up: "The hull is better for it.", down: "The hull is worse for it." },
  /** By what the ship goes by. */
  rig: {
    sails: { up: "The sails are better for it.", down: "The sails are worse for it." },
    engine: { up: "The engine is better for it.", down: "The engine is worse for it." },
  },
  view: {
    up: (who: string) => `It has gone down well with ${who}.`,
    down: (who: string) => `It has not gone down well with ${who}.`,
  },
  everybody: "everybody",
  loyalty: { up: "Your captains think better of you.", down: "Your captains think less of you." },
  goodwill: { up: "This port thinks better of you.", down: "This port thinks less of you." },
  stability: { up: "The island is steadier for it.", down: "The island is less steady for it." },
  gadget: (name: string) => `You have ${name}.`,
  noGadget: "It's a piece of machinery you have already. You have one of every kind.",
  trade: (name: string) => `Now aboard: ${name}.`,
  noTrade:
    "Something strange was going to come along with you, but you have enough of that aboard already.",
  charts: (islands: number) =>
    islands === 1
      ? "There is one more island on your chart."
      : `There are ${islands} more islands on your chart.`,
  noCharts: "It is all on your chart already.",
  nothing: "Nothing has changed.",
} as const;
