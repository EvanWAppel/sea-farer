/** Cards with a few lines and a choice: what is said at landmarks now, and events later. Drafts. */
import type { Goods } from "./goods";
import type { PowerId } from "./powers";
import type { TradeId } from "./trades";

/** What a choice does. Everything is optional, and minus is a loss. TALE_LEAVES says how far one can go. */
export interface Outcome {
  goods?: Partial<Goods>;
  coin?: number;
  hull?: number;
  rig?: number;
  hands?: number;
  /** What a power thinks of the player, or all of them, in points. */
  view?: Partial<Record<PowerId | "all", number>>;
  /** Every captain's loyalty, in points. */
  loyalty?: number;
  trade?: TradeId;
  /** A piece of recovered machinery the player hasn't got. */
  gadget?: true;
  /** Puts the islands and sites of the region the ship is in on the chart. */
  charts?: true;
}

export interface TaleChoice {
  /** On the button. */
  says: string;
  /** What has to be paid, and the page says so. It can't be chosen without. */
  costs?: { goods?: Partial<Goods>; coin?: number };
  /** Whether the page says beforehand what it gives. Otherwise that is a surprise. */
  promised?: true;
  /** Said afterwards. */
  after: string;
  gives?: Outcome;
  /** With a chance, it goes this other way instead. The page says the chance. */
  or?: { chance: number; after: string; gives?: Outcome };
}

export interface Tale {
  title: string;
  text: string;
  /**
   * From two to four. One of them does nothing at all: no cost, no chance and nothing given. It is
   * what Escape does.
   */
  choices: readonly TaleChoice[];
}

/** What a loss always leaves, where there was that much. No card sinks a ship or empties it. */
export const TALE_LEAVES = { hull: 35, rig: 10, hands: 1, loyalty: 1 } as const;

type LandmarkRing = "inner" | "middle" | "rim";

/** Hand-made places. Each planet has some of them, each on an island of its own. */
export interface Landmark extends Tale {
  /** What the island is called, and what the chart says beside it. */
  name: string;
  note: string;
  ring: LandmarkRing;
  /**
   * Distance to the coast at evenly spaced angles, as shares of the farthest. Any number of them. A
   * continent's begins on the side toward the hub, which is where its bays have to be: nobody gets out
   * of one that opens on the rim.
   */
  coast?: readonly number[];
  /** A piece of land far bigger than an island. */
  continent?: true;
}

/**
 * What the best choice comes to, in coin, after costs and chances: about what a day's gathering in
 * those waters does. Worth going a little out of the way for, once.
 */
export const LANDMARK_WORTH: Record<LandmarkRing, readonly [number, number]> = {
  inner: [15, 40],
  middle: [35, 90],
  rim: [80, 150],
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
    ring: "inner",
    title: "The Complaints Desk",
    text: "There is a desk on the beach, with a chair on each side of it. The far chair is still warm.",
    choices: [
      {
        says: "Make a complaint",
        after:
          "It is stamped, and put with your others. You had no idea there were so many. Something is paid on account.",
        gives: { coin: 15 },
      },
      {
        says: "Sit in the other chair",
        costs: { goods: { provisions: 3 } },
        after:
          "You are there until dusk. There are eleven complaints, all of them about the sea, and you uphold nine. There is an envelope in the drawer with your hours on it.",
        gives: { coin: 40 },
      },
      { says: "Leave it", after: "You leave. Behind you, somebody says “Next”." },
    ],
  },
  bell: {
    name: "The Courtesy Bell",
    note: "please ring",
    ring: "inner",
    coast: [1, 0.82, 0.7, 0.78, 0.9, 0.76, 0.62, 0.7, 0.84, 0.7, 0.6, 0.78],
    title: "The Courtesy Bell",
    text: "A bell hangs over the water on a frame. A notice asks you to ring it if you need anything, and doesn't say from whom.",
    choices: [
      {
        says: "Ring it",
        after: "Nothing comes for some time. Then a crate does, from below, quite fast.",
        gives: { goods: { salvage: 3 } },
        or: {
          chance: 0.3,
          after:
            "It is answered, by a larger bell, a long way down. The boat is still moving when it stops.",
          gives: { hull: -12 },
        },
      },
      {
        says: "Take the rope",
        promised: true,
        after:
          "It is good rope. The bell swings a little without it, as if about to say something.",
        gives: { goods: { fibre: 6 } },
      },
      {
        says: "Need nothing",
        after: "You need nothing. It has been a while since anybody said so.",
      },
    ],
  },
  daylight: {
    name: "The Day Light",
    note: "lit, days only",
    ring: "inner",
    title: "The Day Light",
    text: "A lighthouse, burning at noon. The keeper puts it out at dusk, to save the oil for when people can see it.",
    choices: [
      {
        says: "Go up and look",
        promised: true,
        after: "You can see a good way. The keeper has labelled most of it, on the glass.",
        gives: { charts: true },
      },
      {
        says: "Stay to supper, and bring it",
        costs: { goods: { provisions: 4 } },
        after:
          "The keeper is paid every month and has never found anywhere to spend it. You are asked to take some away. You go up and look, as well.",
        gives: { coin: 20, charts: true },
      },
      {
        says: "Sail on",
        after: "You sail on. At dusk it goes out, and you know exactly where it is.",
      },
    ],
  },
  model: {
    name: "The Scale Model",
    note: "1 : 200",
    ring: "inner",
    title: "The Scale Model",
    text: "Somebody has built a model of this island, on this island. There is a small boat at anchor beside it. It has your patches.",
    choices: [
      {
        says: "Mend the small boat",
        costs: { goods: { timber: 2 } },
        promised: true,
        after:
          "It takes two splinters and an afternoon. Your own hull stops creaking at about four.",
        gives: { hull: 30 },
      },
      {
        says: "Leave a coin on the small quay",
        costs: { coin: 5 },
        after:
          "In the morning there is a very large coin on the beach. It takes all of you to roll it aboard, and somebody a day to give you change.",
        gives: { coin: 35 },
      },
      {
        says: "Pick the small boat up",
        after: "Some things fall out of it, and a moment later some things fall out of the sky.",
        gives: { goods: { salvage: 3 } },
        or: {
          chance: 0.4,
          after: "You put it down again as soon as you can. It is not as soon as you would like.",
          gives: { hull: -10, rig: -10 },
        },
      },
      {
        says: "Touch nothing",
        after: "You go back the way you came, watching where you put your feet.",
      },
    ],
  },

  // Farther out, where things have been left running.
  stairs: {
    name: "The Stairs",
    note: "goes down",
    ring: "middle",
    coast: LONG,
    title: "The Stairs",
    text: "A flight of stairs comes up out of the sea, reaches the top, and goes down again.",
    choices: [
      {
        says: "Go down a little way",
        after: "There is a landing, and on the landing a crate, addressed to whoever comes next.",
        gives: { goods: { salvage: 4 } },
      },
      {
        says: "Go all the way down",
        after:
          "There is a door at the bottom. Something is holding it open, and it is better than a wedge. You leave them a wedge.",
        gives: { gadget: true },
        or: {
          chance: 0.35,
          after:
            "You count the steps going down, and again coming up. There are more of them, and one fewer of you.",
          gives: { hands: -1 },
        },
      },
      { says: "Leave them", after: "You leave them. They were there first." },
    ],
  },
  orchard: {
    name: "The Dated Orchard",
    note: "in season",
    ring: "middle",
    title: "The Dated Orchard",
    text: "Fruit trees in rows, a label on each. The labels are years. This year's is ripe, and so, a little early, is next year's.",
    choices: [
      {
        says: "Pick this year's",
        promised: true,
        after: "It tastes of something you had been meaning to do.",
        gives: { goods: { provisions: 16 } },
      },
      {
        says: "Pick next year's",
        after: "It is lit from inside, and warm. You will have been glad of it.",
        gives: { goods: { glow: 6 } },
        or: {
          chance: 0.4,
          after: "It isn't ready. Some of what hasn't happened yet comes away with it.",
          gives: { trade: "log" },
        },
      },
      {
        says: "Pick nothing",
        after: "You go. At the end of a row is a sapling with your birthday on it.",
      },
    ],
  },
  property: {
    name: "Lost Property",
    note: "enquire within",
    ring: "middle",
    coast: SQUARE,
    title: "Lost Property",
    text: "A long shed, open at the front. Everything that was ever dropped overboard is on the shelves, with a ticket. The clerk has yours ready.",
    choices: [
      {
        says: "Collect what is yours",
        after: "It is all there, and signed for. Some of it you haven't lost yet.",
        gives: { goods: { salvage: 3 }, coin: 20 },
      },
      {
        says: "Say the big anchor is yours as well",
        after: "The clerk asks you to describe it. You say it is big. That turns out to be enough.",
        gives: { goods: { metal: 12 } },
        or: {
          chance: 0.5,
          after: "The clerk looks it up. It is the Bureau's, and so, it turns out, is the clerk.",
          gives: { view: { bureau: -3 } },
        },
      },
      {
        says: "Hand something in",
        costs: { goods: { salvage: 1 } },
        after: "Nobody has done that before. It is written down, and copies go to everybody.",
        gives: { view: { all: 2 } },
      },
      { says: "Leave", after: "You leave. The clerk gives you a ticket for it." },
    ],
  },
  loom: {
    name: "The Long Loom",
    note: "in use",
    ring: "middle",
    coast: LONG,
    title: "The Long Loom",
    text: "A loom the length of the beach, with nobody at it, weaving. The pattern is the sea from here to the hub. It has reached last week.",
    choices: [
      {
        says: "Cut off a length",
        promised: true,
        after: "You take some of the open water. Nobody was using it.",
        gives: { goods: { canvas: 10 } },
      },
      {
        says: "Feed it",
        costs: { goods: { fibre: 12 } },
        after: "It speeds up. It does a length for you, and your sails while it is at it.",
        gives: { goods: { canvas: 18 }, rig: 40 },
      },
      { says: "Leave it to it", after: "You go. It puts in a small boat, going." },
    ],
  },
  bridge: {
    name: "The Rest of the Bridge",
    note: "toll",
    ring: "middle",
    coast: [
      1, 0.86, 0.68, 0.56, 0.52, 0.56, 0.6, 0.62, 0.62, 0.62, 0.6, 0.56, 0.52, 0.56, 0.68, 0.86,
    ],
    title: "The Rest of the Bridge",
    text: "Half a bridge goes out from the beach, and stops. There is fog where the other half would be, and a box for the toll.",
    choices: [
      {
        says: "Pay the toll and walk across",
        costs: { coin: 30 },
        after:
          "You walk until there is no more bridge, and then a little farther. Coming back, you find that they pay you at that end.",
        gives: { coin: 95 },
        or: {
          chance: 0.3,
          after:
            "You walk to the end of it and look at the fog. It was a very fair view of the fog.",
        },
      },
      {
        says: "Build some more of it",
        costs: { goods: { planks: 8 } },
        after:
          "By evening it is eight planks longer. From out in the fog, somebody says that it is about time, and slides something along to you.",
        gives: { goods: { glow: 9 } },
      },
      {
        says: "Stay on this side",
        after: "You stay on this side. That makes two of you, if the other side has one.",
      },
    ],
  },

  // By the rim, where it has noticed you.
  waiting: {
    name: "The Waiting Room",
    note: "now serving you",
    ring: "rim",
    coast: SQUARE,
    title: "The Waiting Room",
    text: "Four walls, some chairs and no roof. A number is called. You find that you are holding it.",
    choices: [
      {
        says: "Go in",
        after:
          "They have been over your case and they are very sorry. There is a settlement, and something to remember it by.",
        gives: { gadget: true, coin: 40 },
        or: {
          chance: 0.3,
          after:
            "They have been over your case. They keep one of you, for reference, and part of the boat.",
          gives: { hands: -1, hull: -15 },
        },
      },
      {
        says: "Take a seat",
        costs: { goods: { provisions: 6 } },
        promised: true,
        after: "You wait. Nobody comes for you, but when you give up, the boat has been seen.",
        gives: { hull: 60, rig: 60 },
      },
      {
        says: "Give somebody else your number",
        after:
          "There is nobody else. You leave it on a chair. As you go it is called again, more gently.",
      },
    ],
  },
  drain: {
    name: "The Small Drain",
    note: "do not",
    ring: "rim",
    title: "The Small Drain",
    text: "Just off the beach there is a hole in the sea, about the size of a hat, and the sea is going down it. The plug is beside it, on a chain.",
    choices: [
      {
        says: "Put the plug in",
        after:
          "It stops, and you hear for the first time how loud it was. Everything that was on its way down is lying about.",
        gives: { goods: { salvage: 14 } },
        or: {
          chance: 0.25,
          after: "It takes the plug, and the chain. The chain had been round your bow.",
          gives: { hull: -25 },
        },
      },
      {
        says: "Lower a light into it",
        costs: { goods: { glow: 2 } },
        after:
          "There is a room down there, with a chart of here on the wall. Somebody ties a few more lights to yours, and sends it back up.",
        gives: { goods: { glow: 8 }, charts: true },
      },
      { says: "Leave it running", after: "You leave it running. It has got us this far." },
    ],
  },
  choir: {
    name: "The Held Breath",
    note: "forty voices",
    ring: "rim",
    coast: [1, 0.8, 0.7, 0.8, 0.96, 0.8, 0.68, 0.78, 0.94, 0.78, 0.68, 0.8, 0.98, 0.82, 0.7, 0.82],
    title: "The Held Breath",
    text: "Forty standing stones in four rows, all with their mouths open. Whatever they were about to sing, they have been about to sing it for some time.",
    choices: [
      {
        says: "Give them the note",
        after: "They come in on the second line. When it is over, three of them ask about work.",
        gives: { hands: 3 },
        or: {
          chance: 0.35,
          after: "It is the wrong note. One of you stays behind, to be taught it.",
          gives: { hands: -1 },
        },
      },
      {
        says: "Dust them",
        costs: { goods: { canvas: 4 } },
        after:
          "There is a light at the back of each of them, and some are loose. The Attendants hear that somebody dusted, and are moved.",
        gives: { goods: { glow: 6 }, view: { attendants: 5 } },
      },
      {
        says: "Listen",
        after:
          "It isn't quite silence. It is a list of names, read very slowly. Everybody who sails for you is on it, and will be pleased to hear that they are pronounced properly.",
        gives: { loyalty: 10 },
      },
      { says: "Tiptoe away", after: "You tiptoe away. Forty heads don't turn, all at once." },
    ],
  },
  museum: {
    name: "The Museum of Today",
    note: "closes at five",
    ring: "rim",
    title: "The Museum of Today",
    text: "Everything in it is from this morning. In the last room is a glass case the size of your boat, with a card already written.",
    choices: [
      {
        says: "Donate something",
        costs: { goods: { salvage: 4 } },
        after:
          "It is accepted, on behalf of the public. There is a plaque with your name nearly on it, and a sum for your trouble.",
        gives: { coin: 160 },
      },
      {
        says: "Look into tomorrow's room",
        after:
          "They haven't finished setting up. Something is lying about that nobody will miss until noon.",
        gives: { gadget: true },
        or: {
          chance: 0.35,
          after:
            "An alarm goes off. It had been going off for a while. You leave through some of the rigging.",
          gives: { rig: -30, coin: -40 },
        },
      },
      {
        says: "Buy the guide",
        costs: { coin: 6 },
        promised: true,
        after: "It has a floor plan. The floor is the sea, for about a day's sail around.",
        gives: { charts: true },
      },
      {
        says: "Leave before five",
        after: "You leave at ten to. Behind you, somebody is measuring the case.",
      },
    ],
  },
  remains: {
    name: "The Previous Attempt",
    note: "looks familiar",
    ring: "rim",
    title: "The Previous Attempt",
    text: "Your own ship is drawn up on the beach, with grass growing in it. The name is right. Nobody aboard cares to mention it.",
    choices: [
      {
        says: "Take what still works",
        after: "It all fits. Some of it fits where it already is.",
        gives: { goods: { planks: 12, metal: 8 } },
        or: {
          chance: 0.35,
          after: "You take nothing, in the end. Something comes along anyway.",
          gives: { trade: "extra" },
        },
      },
      {
        says: "Give it a decent burial",
        costs: { goods: { timber: 6 } },
        after:
          "Somebody has dug there before you. There is a box, and a note in your writing, saying that you would want it more than you did.",
        gives: { coin: 140 },
      },
      { says: "Leave quickly", after: "You leave quickly. It doesn't." },
    ],
  },

  // Too big to be islands.
  mainland: {
    name: "The Mainland",
    note: "size on request",
    ring: "middle",
    continent: true,
    coast: [
      0.88, 0.72, 0.52, 0.38, 0.33, 0.36, 0.5, 0.72, 0.9, 1, 0.97, 0.84, 0.74, 0.7, 0.72, 0.78,
      0.86, 0.92, 0.9, 0.84, 0.8, 0.82, 0.88, 0.95, 0.98, 0.92, 0.84, 0.8, 0.74, 0.66, 0.56, 0.5,
      0.52, 0.62, 0.74, 0.82, 0.8, 0.86, 0.94, 0.94,
    ],
    title: "The Mainland",
    text: "It goes on past where an island would have stopped. There is a hut on the beach, for people who want to know how large it is. The queue goes inland.",
    choices: [
      {
        says: "Walk in and find out",
        costs: { goods: { provisions: 8 } },
        after:
          "You walk for two days and meet the front of the queue, coming back. They say it isn't worth it, and give you what they had been saving for when they got there.",
        gives: { goods: { glow: 4, salvage: 4 } },
      },
      {
        says: "Ask who is tired of queueing",
        promised: true,
        after:
          "Two of them are. They have been in line since they were children, and would like to try the sea.",
        gives: { hands: 2 },
      },
      { says: "Take its word for it", after: "You take its word for it. It is a large word." },
    ],
  },
  overdue: {
    name: "The Overdue Country",
    note: "on loan",
    ring: "rim",
    continent: true,
    coast: [
      0.33, 0.34, 0.4, 0.52, 0.68, 0.84, 0.95, 1, 0.96, 0.86, 0.8, 0.82, 0.78, 0.74, 0.76, 0.84,
      0.88, 0.82, 0.74, 0.7, 0.72, 0.7, 0.76, 0.84, 0.86, 0.8, 0.78, 0.84, 0.9, 0.88, 0.94, 0.99,
      0.97, 0.9, 0.78, 0.64, 0.5, 0.41, 0.36, 0.34,
    ],
    title: "The Overdue Country",
    text: "All of it is on loan. A label at the high water mark gives the date it is due back, which was before there were dates. There has been a fine building up.",
    choices: [
      {
        says: "Pay something toward the fine",
        costs: { coin: 40 },
        after: "It hardly shows. But it was everybody's fine, and everybody is sent a receipt.",
        gives: { view: { all: 4 } },
      },
      {
        says: "Take a cutting",
        after:
          "Nobody has asked for it back so far. The trees here have lights in them, and don't seem to mind.",
        gives: { goods: { timber: 8, glow: 8 } },
        or: {
          chance: 0.3,
          after: "The date on the label changes to today. Everybody gets a letter about you.",
          gives: { view: { all: -2 } },
        },
      },
      { says: "Leave it as you found it", after: "You leave it as you found it, which is late." },
    ],
  },
  inland: {
    name: "The Inland",
    note: "coast not included",
    ring: "rim",
    continent: true,
    coast: [
      0.8, 0.78, 0.68, 0.54, 0.4, 0.34, 0.36, 0.48, 0.66, 0.84, 0.95, 1, 0.94, 0.84, 0.78, 0.8,
      0.88, 0.92, 0.86, 0.78, 0.8, 0.9, 0.96, 0.9, 0.8, 0.76, 0.8, 0.88, 0.94, 0.98, 0.92, 0.76,
      0.58, 0.44, 0.38, 0.4, 0.52, 0.66, 0.76, 0.82,
    ],
    title: "The Inland",
    text: "The people here have heard of the sea, and don't believe in it. You are standing in it. They are being very kind about this.",
    choices: [
      {
        says: "Show them some of it",
        costs: { goods: { provisions: 5 } },
        after:
          "You bring up a bucket, and it is passed round. Someone tastes it. They have a museum of things that can't be explained, and you are asked to take your pick of it, and go.",
        gives: { goods: { glow: 7, salvage: 3 } },
      },
      {
        says: "Agree with them",
        after:
          "It is a weight off. They give you a house's worth of planks for your new life, and you carry them back out to the boat you haven't got.",
        gives: { goods: { planks: 16 } },
        or: {
          chance: 0.25,
          after: "One of you has been thinking the same for some time, and stays.",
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

/** Every card there is, whatever it is about. */
export const TALES: Record<LandmarkId, Tale> = LANDMARKS;

/** How many landmarks and continents a planet has. */
export const PLACED = { landmarks: 7, continents: 2 } as const;

/** Numbers for raising a continent. *Start values.* */
export const CONTINENT = {
  /** How far its coast gets from its middle: as far as there is room for, between these. */
  size: [1300, 2100],
  /** How far from the middle of its region its own middle may be, */
  off: 1000,
  /** and how far off the islands and shoals it needs out of its way may be put. */
  spread: 4300,
} as const;

/** What the page says around a card. */
export const TALE_WORDS = {
  costs: (what: string) => `Costs ${what}.`,
  /** It costs more than the player has. */
  short: "You haven't got it.",
  gives: (what: string) => `Gives ${what}.`,
  chance: (percent: number) => `${percent}% that it goes another way.`,
  /** On the way out: there is no second time. */
  once: "It won't be offered again.",
  /** For the button that puts the card away. */
  close: "Carry on",
  came: "What came of it",
  coin: (n: number) => `${n} coin`,
  /** In a list of what a choice would give. */
  offers: {
    hull: "some mending of the hull",
    rig: "some mending of the sails",
    hands: (n: number) => (n === 1 ? "a hand for the crew" : `${n} hands for the crew`),
    charts: "a look at the charts for these waters",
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
  rig: { up: "The sails are better for it.", down: "The sails are worse for it." },
  view: {
    up: (who: string) => `It has gone down well with ${who}.`,
    down: (who: string) => `It has not gone down well with ${who}.`,
  },
  everybody: "everybody",
  loyalty: { up: "Your captains think better of you.", down: "Your captains think less of you." },
  gadget: (name: string) => `You have ${name}.`,
  noGadget: "You have one of those already. You have one of everything.",
  trade: (name: string) => `Now aboard: ${name}.`,
  noTrade: "It sees how much you have on your hands, and goes to find somebody else.",
  charts: (islands: number) =>
    islands === 1
      ? "There is one more island on your chart."
      : `There are ${islands} more islands on your chart.`,
  noCharts: "It is all on your chart already.",
  nothing: "Nothing has changed.",
} as const;
