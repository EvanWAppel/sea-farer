/**
 * Everything the game says. Drafted by Claude for Evan's edit (T-208); the log's lines are in the
 * crew's voice (D-066), and the working parts are left plain.
 */

import { inside } from "./empire-words";
import { HARBOUR_BARS } from "./harbour";
import { REGION } from "./holdings";
import { WIN } from "./hub";
import { QUEUE_BARS } from "./levels";
import { PERK_BARS } from "./perks";
import { TEST_WORDS } from "./test-games";
import type { Depth } from "./tuning";

export const TITLE = {
  name: "Sea Farer",
  tagline: "The planet is flat, the sea is leaving, and all of it could be yours.",
  resume: "Continue",
  start: "New game",
  /** What the first boat goes by, and each one like it that you wash up in. */
  drive: "What drives your boat",
  /** A line on each. There is more about them on the ship's page. */
  drives: {
    sail: "Free. Always downwind in the Reasonable Sea.",
    steam: "Any wind will do. Burns coal, bitumen or timber.",
    solar: "Any wind will do, and free. Slow after dark.",
  },
  open: "Open a save file",
  noStorage: "Your browser is blocking storage, so games can only be saved to a file.",
  /** Which build this is. The menu says the same. */
  version: (version: string) => `Version ${version}`,
} as const;

/** What the chart shows, for anybody who can't see it. Courses are as on the compass. */
export const AROUND = {
  chart: (all: readonly string[]) => `The chart. ${all.join(" ")}`,
  at: (name: string, course: number, lengths: number, needs: string | null) =>
    `${name} at ${course}°, ${lengths === 0 ? "alongside" : `${lengths} ${lengths === 1 ? "length" : "lengths"} off`}.${needs ? ` ${needs}` : ""}`,
  nothing: "Nothing but sea that anybody has written down.",
};
/** Whatever is said beside a list, about the one that is picked. */
export const DETAILS = "About the one picked";

/** The sea by how deep it is. */
export const DEPTH_NAMES: Record<Depth, string> = {
  shallow: "Shallow water",
  deep: "Deep water",
  ocean: "Ocean",
};

/** Written along the edge of the water a ship can sail, on the deep side of it, in turn. */
export const EDGE_WORDS = (depth: Depth, hull: string): readonly string[] => [
  DEPTH_NAMES[depth].toLowerCase(),
  `too deep for a ${hull.toLowerCase()}`,
];

export const HUD = {
  /** What the compass shows, for anybody who can't see it. */
  compass: (heading: number, home: number | null, wanted: readonly number[]) =>
    [
      `Compass. Heading ${heading}°`,
      ...(home === null ? [] : [`home ${home}°`]),
      ...wanted.map((w) => `where somebody aboard is going ${w}°`),
    ].join(", "),
  low: "Course, and what the chart means",
  side: "Your ship, and what is here",
  here: "What is here",
  notices: "Notices",
  dismiss: "Dismiss notice",
  waitingNotices: (n: number) => `+${n} more · Dismiss a card to read the next`,
  day: "Day",
  night: "night",
  knots: "knots",
  cloud: "Cloud",
  storm: (strength: number) => `Storm · ${strength}`,
  weatherHours: (hours: number) => `Clears in ${hours} h`,
  sails: ["Sails furled", "Half sail", "Full sail"],
  anchored: "At anchor",
  aground: "Against the rocks",
  pause: "Pause",
  menu: "Menu",
  map: "Chart",
  closeMap: "Close chart",
  resume: "Back to sea",
  save: "Save to a file",
  quit: "Save and leave",
  abandon: "Leave without saving",
  wind: "Wind",
  heading: "Heading",
  /** Where the wind is, from dead ahead to dead astern: each up to this many degrees off the bow. */
  windFrom: [
    [0, "ahead: no use"],
    [80, "on the bow"],
    [115, "across"],
    [150, "behind, a little"],
    [180, "right behind"],
  ],
  slack: "Sails slack",
  /** The same helm, for a ship with an engine. */
  engine: ["Engine stopped", "Half ahead", "Full ahead"],
  walking: "Crew on the treadmill",
  rowing: "Rowing",
  working: "At work",
} as const;

export const SHIP = {
  title: "Your ship",
  hull: "Hull",
  sails: "Sails",
  /** What takes the place of the sails, in a ship that has none. */
  works: "Engine",
  hold: "Hold",
  crew: "Crew",
  coin: (n: number) => `${n} coin`,
  short: "short-handed",
  shortAbout: (needs: number) => `You need ${needs} hands to sail it worth a damn.`,
  hands: (n: number) => (n === 1 ? "one hand" : `${n} hands`),
  food: "Food",
  foodFor: (days: number) =>
    days < 1 ? "under a day" : days < 2 ? "about a day" : `about ${Math.floor(days)} days`,
  hungry: "None. Everyone's slow, and pissy about it.",
  muskets: (n: number) => `${n} muskets`,
  armed: "armed",
  patch: "Patch it",
  patchCost: (n: number) => `${n} timber, boat stopped`,
  drop: (good: string) => `Throw one ${good.toLowerCase()} overboard`,
  /** The hull, by the least it can be to earn these words. */
  hullWords: [
    [95, "Sound"],
    [75, "Scraped"],
    [55, "Dented, and creaking about it"],
    [35, "Sprung a plank"],
    [15, "Holed: taking on water"],
    [0, "Mostly sea"],
  ],
  /** The sails and rigging, the same way. */
  rigWords: [
    [95, "Sound"],
    [75, "Patched"],
    [50, "Torn, and loud about it"],
    [25, "In ribbons"],
    [0, "Mostly rope"],
  ],
  /** An engine, the same way. */
  worksWords: [
    [95, "Sound"],
    [75, "Rattling"],
    [50, "Leaking, and loud about it"],
    [25, "Held on with wire"],
    [0, "Mostly scrap"],
  ],
  empty: "Nothing aboard.",
} as const;

/** The gauge of whatever an engine runs on. */
export const GAUGE = {
  fuel: "Fuel",
  battery: "Battery",
  /** Minutes at full ahead on all of it, with whatever is burned after the first if there is any. */
  lasts: (good: string, minutes: number, next: string | null) =>
    `${good}${next ? `, then ${next.toLowerCase()},` : ""} for ${
      minutes < 1
        ? "under a minute"
        : minutes < 2
          ? "about a minute"
          : `about ${Math.floor(minutes)} minutes`
    }`,
  none: "None. The crew is rowing.",
  /** The battery, by the least share of it that earns these words. */
  charge: [
    [0.95, "Full"],
    [0.65, "Mostly full"],
    [0.4, "About half"],
    [0.2, "Under half"],
    [0.001, "Nearly flat"],
    [0, "Flat. The crew is rowing."],
  ],
  /** So many minutes of fuel fill the bar. */
  full: 8,
} as const;

export const SITE = {
  /** How much is left, by the least share that earns these words. */
  left: [
    [0.7, "Plenty here"],
    [0.35, "Some left"],
    [0, "Nearly bare"],
  ],
  bare: "Worked out for now",
  mood: ["Quiet", "It has noticed", "You should go"],
  anchor: "Anchor here",
  work: "Get to work",
  stop: "Stop work",
  home: "Home port",
  homeNamed: (island: string) => `Home port · ${island}`,
  homeAbout: "It's where you left it. Nobody else wanted it.",
  portAbout: "It has a harbour, a price for most things, and a shitty opinion of your boat.",
  arrive: (trade: string) => `${trade} wants to get off here.`,
  ashore: "Go ashore",
  stow: "Store cargo and resupply",
} as const;

/**
 * A place has two names (PRD §12, D-066): the one the chart prints, and what the crew calls it.
 * These say so, plainly, wherever a place is introduced or looked at.
 */
export const PLACE = {
  /** A quiet second line under the chart's name, on a card or as a notice. The name comes mid-sentence. */
  crewCalls: (nick: string) => `The crew calls it ${inside(nick)}.`,
  /** The crew's name in talk that sends you to the chart to find the place. */
  charted: (nick: string, name: string) => `${nick} (${name} on the chart)`,
} as const;

export const TRADE = {
  title: "Strange trades",
  deliver: (island: string) => `Wants to go to ${island}. Anchor beside it.`,
  pay: (what: string) => `Pay it off in any port with ${what}.`,
  wait: (days: number) =>
    days < 1 ? "Will pass within the day." : `Will pass in ${Math.ceil(days)} days.`,
} as const;

export const PORT = {
  title: "Home port",
  waits: "The world waits while you're ashore. Nice of it.",
  goods: "Goods",
  /** The headings over the list of them: which good, how much is aboard, and how much ashore. */
  good: "Good",
  aboard: "Aboard",
  stores: "Stores",
  allAshore: "Everything ashore",
  ashore: "Ashore",
  take: "Aboard",
  one: "1",
  all: "All",
  noGoods: "Nothing in the hold or the stores. Bare-ass shelves.",
  workshop: "Workshop",
  ready: (days: number) =>
    days <= 0 ? "Ready." : days < 0.1 ? "Nearly ready." : `Ready in ${days.toFixed(1)} days.`,
  days: (n: number) => `${n} ${n === 1 ? "day" : "days"}`,
  makes: (n: number, good: string) => `Makes ${n} ${good.toLowerCase()}.`,
  needs: "Needs",
  ship: "Ship and crew",
  settle: "Settle",
  leave: "Back aboard",
} as const;

/** Ports that aren't yours. */
export const MARKET = {
  title: "Market",
  coin: (n: number) => `You have ${n} coin.`,
  hold: (used: number, room: number) => `Hold: ${used} / ${room}`,
  good: "Good",
  theirs: "Theirs",
  yours: "Aboard",
  buy: "Buy",
  sell: "Sell",
  one: (coin: number) => `1 for ${coin}`,
  most: (n: number, coin: number) => `${n} for ${coin}`,
  /** Instead of a price, when they have none, or have seen enough of it. */
  none: "none left",
  unwanted: "not wanted",
  broke: "no coin",
  full: "no room",
  /** One costs more than you have. */
  poor: (coin: number) => `needs ${coin} coin`,
  /** Plenty of it here, or none to speak of. */
  cheap: "cheap",
  dear: "dear",
  /** Moved by news, and not for good. */
  up: "risen",
  down: "fallen",
  news: (about: string, good: string, dearer: boolean, left: number) =>
    `${about} ${good} is ${dearer ? "dearer" : "cheaper"} because of it, for ${
      left < 1
        ? "less than a day"
        : `about ${Math.round(left) === 1 ? "1 day" : `${Math.round(left)} days`}`
    } more.`,
  cantAfford: (n: number) => `You are ${n} coin short.`,
  /** Mending goes as far as the coin does. */
  partly: (n: number) =>
    `Mending all of it costs ${n} coin. They will do as much as you can pay for.`,
  bought: (n: number, good: string, coin: number) =>
    `Bought ${n} ${good.toLowerCase()} for ${coin} coin.`,
  sold: (n: number, good: string, coin: number) =>
    `Sold ${n} ${good.toLowerCase()} for ${coin} coin.`,
} as const;

export const KEYS: readonly (readonly [string, string])[] = [
  ["W / S", "More or less sail, or engine. So do the up and down arrows"],
  ["A / D", "Steer. So do the left and right arrows"],
  ["E", "Anchor, and get to work"],
  ["G", "Stop or start work"],
  ["F", "Go ashore, in port or on your island"],
  ["Q", "Store cargo and resupply"],
  ["C", "Claim the island alongside"],
  ["T", "Your islands"],
  ["O", "The other powers"],
  ["K", "Your captains"],
  ["I", "Your record"],
  ["Y / N", "Answer an envoy, or an offer"],
  ["V", "Where raiders are headed"],
  ["H", "Hail a boat alongside"],
  ["B", "Feed whatever is alongside"],
  ["U", "See about the island in the middle"],
  ["P", "Patch the hull"],
  ["X", "Wait out a storm, at anchor"],
  ["Space", "Pause"],
  ["1 2 3", "How fast time goes, or which choice on a card"],
  ["M", "Whole chart"],
  ["+ / −", "Zoom. Point at a place and zoom in to explore it"],
  ["R", "Back to the ship"],
  ["L", "Put away the tutorial card"],
  ["Esc", "Menu"],
];

const ashore = ["G", "F", "Q", "C", "U"];
const pages = ["T", "O", "K", "I", "M", "Esc"];
export const MENU_KEYS = [
  { title: "Sailing", keys: KEYS.filter(([key]) => !ashore.includes(key) && !pages.includes(key)) },
  { title: "Ashore", keys: KEYS.filter(([key]) => ashore.includes(key)) },
  { title: "Pages", keys: KEYS.filter(([key]) => pages.includes(key)) },
];

export const NOTICE = {
  start:
    "There's timber, fibre, ore and a garden on home's own coast, and a shoal just off it, all on " +
    "the chart already. Anchor beside one and the crew gathers from it. Take it all ashore at home, and the " +
    "workshop can make something of it. The crew will bitch. Let them.",
  aground: (island: string) => `You've come to rest against ${island}. It didn't give a shit.`,
  struck: (island: string) => `You have found ${island}, mostly with the front of the boat.`,
  cracked: (island: string) =>
    `You found ${island} at speed. Some of the hull has decided to stay there. Nice fucking sailing.`,
  holed:
    "The hull is holed and the sea is coming in. Patch it, or find a port while you still have a boat.",
  sinking:
    "The ship is about to go down. Patch it, or get into a port, right now. Somebody is already " +
    "arguing over who gets the barrel.",
  sunk: (place: string) =>
    "The ship goes down, the crew singing Home Is a Hole in the Water, badly. You wash up at " +
    `${place}, in a different boat. The stores at home are as you left them.`,
  /** What drives the ship is running out, by what that is. */
  supply: {
    low: {
      horse: "Low on provisions. The horses have about a minute left.",
      fuel: "Low on fuel: about a minute of it left at full ahead. Get more, or get somewhere.",
      charge: "The battery is low. The boat will slow down until there is more light.",
    },
    out: {
      horse: "Out of provisions. The crew is on the treadmill.",
      fuel: "Out of fuel. The crew is rowing, and taking it personally.",
      charge:
        "The battery is flat. The crew is rowing until the sun comes back, and has some shit to say to it.",
    },
  },
  burning: (good: string) =>
    `The last of the good fuel is on the fire. Next is the ${good.toLowerCase()}, which goes half as far, whatever the hell you were saving it for.`,
  hungry:
    "The provisions have run out. Nobody will die of it, but the boat and the work are slower until they eat, and they'll tell you about it every fucking hour.",
  /** By how bad it is. */
  rim: {
    none: null,
    near:
      "The edge is close, and soon the current will be too strong for the boat. Anchor now to be safe, " +
      "or turn back at once if you trust the boat.",
    turn: "An anchor won't hold here. Turn back now, while the ship still can.",
    last: "Anchor now. In a few seconds the current will be too strong for an anchor to hold.",
    stuck:
      "The sea is going over the edge faster than this wind can bring you back. Anchor, stay put and wait for a " +
      "better wind, or make your peace with the view.",
    lost:
      "No anchor will hold here, and this wind won't bring you back. You are about to go over the edge. " +
      "Venn-Hask called it a rumour, then went to check.",
  },
  /** About water too deep for the ship. The first two stay up for as long as they are so. */
  deep: {
    ahead: (depth: Depth, hull: string) =>
      `${DEPTH_NAMES[depth]} ahead, too deep for a ${hull.toLowerCase()}. Out there it loses speed ` +
      "and hull until it sinks. Turn back. The crew has started a list of who can swim. It's blank.",
    in: (depth: Depth, hull: string) =>
      `${DEPTH_NAMES[depth]}, too deep for a ${hull.toLowerCase()}. The hull is wearing away. Make for the ` +
      "nearest shallows. “She's built for puddles,” somebody says, bailing like a bastard.",
    left: "This water isn't too deep for the ship, and the hull has stopped wearing away. Nobody will admit to praying.",
    foundered: (place: string) =>
      "The ship came apart in water it couldn't handle. It took the cargo with it, and the good " +
      `bucket. You wash up at ${place}, in a different boat. The stores at home are as you left them.`,
  },
  holdFull: "The hold is full. The crew has stopped, and is looking at you.",
  siteEmpty: "Nothing left here for now. It'll grow back. It always fucking does.",
  find: (good: string) =>
    `Found in with the rest: ${good.toLowerCase()}. Nobody saw where it came from. Nobody's asking.`,
  trade: (story: string, gift: string, cost: string, ending: string) =>
    `${story} ${gift}. ${cost}. ${ending}`,
  /** What went in the stores, and what there was no room for. */
  stowed: (stored: string, left: string, loaded = "") =>
    [
      stored && `Stored ${stored}.`,
      loaded && `Took aboard ${loaded}.`,
      left && `No room ashore for ${left}.`,
    ]
      .filter(Boolean)
      .join(" "),
  jobDone: (what: string) => `The workshop has finished: ${what.toLowerCase()}.`,
  anchorDragged:
    "The current is too strong here. The anchor can't find anything willing to be held on to.",
  entered: (region: string) => `Now entering ${region}.`,
  /** The first time, with the chart's name, and then what the crew calls it. */
  enteredFirst: (region: string, nick: string) =>
    `Now entering ${region}. ${PLACE.crewCalls(nick)}`,
  lost: (place: string) =>
    `You go over the edge. Hell of a view. Some time later you wash up at ${place}, in a ` +
    "different boat, and nobody wants to talk about it.",
  /** After losing a fight. */
  beaten: (place: string) =>
    `You wash up at ${place} with your ass handed to you. Somebody there had a boat they weren't ` +
    "using, and you haven't asked why. The stores at home are as you left them.",
  home: "home",
  chased: (boat: string) =>
    `The ${boat} has changed course to follow you. The bastards have run up a flag as long as the boat, in case you hadn't noticed.`,
  saveFailed: "Your browser refused to save the game. Use “Save to a file” in the menu.",
  saveFull:
    "There is no room left in this browser to save the game. Use “Save to a file” in the menu. " +
    "Deleting another game, from the title page, makes room.",
  savedElsewhere: "This game has moved on in another tab, so this one has stopped saving.",
  savedDeleted:
    "This game was deleted in another tab, so it has stopped saving. To keep it, use “Save to a " +
    "file” in the menu.",
  savedReplaced:
    "Another game was put in this one's place in another tab, so this one has stopped saving. To " +
    "keep it, use “Save to a file” in the menu.",
} as const;

/** Why an order can't be carried out. */
export const REFUSED = {
  "not-in-port": "That is done ashore. Anchor in a port first.",
  short: "You haven't got enough to do that.",
  busy: "They are building something here already. One at a time.",
  fitted: "The ship already has that.",
  part: "That's one part of something bigger. It does nothing by itself.",
  "no-part": "That takes a part you haven't got.",
  "no-sails": "It has no sails. That is only for a ship that goes by the wind.",
  "crew-full": "There is no room for another hand.",
  "no-site": "There is nothing to work here. Anchor closer to a site.",
  "site-shut": "This place is shut. It hasn't said why, and you don't want it to.",
  "not-stopped": "Stop the boat first. Nobody can hammer for shit at this speed.",
  "sound-enough":
    "The hull is as sound as anybody can make it out here. For anything more, find a port.",
  "no-coin": "You don't have the coin for that. They checked. Twice.",
  "hold-full": "There is no room for it in the hold.",
  engaged: "Finish what you're in the middle of first.",
  "too-far": "They're too far off to hear you. Yell all you like.",
  "slow-hail": "Slow to half ahead to hail. Full-ahead hails unlock at level 3.",
  "home-border": "Hostile ships won't answer a hail across the border of the Reasonable Sea.",
  shy: "They've seen you already, and once was plenty. Give it a few days.",
  unarmed: "You'd need a weapon for that, or one hell of a story.",
  "not-now": "That can't be done now.",
  "not-yours": "This place isn't yours. It's been pretty fucking clear about it.",
  goodwill: "They don't know you well enough. Trade with them first.",
  "on-guard": "They haven't forgotten last time. Give them a few days to get bored of hating you.",
  "no-hands": "There is nobody to spare for that.",
  built: "There is one here already.",
  "no-room": "There is no more room for it ashore.",
  "too-small": "This hull is too small for one. It offered to try, bless its heart.",
  "no-slot": "There is nowhere left to put it. Take something off first.",
  "at-war": "You are at war with them. They mention it.",
  pact: "You have a pact with them. You would have to declare war first.",
  "too-soon": "They have only just answered your last letter.",
  "no-harbour": "Build a harbour first. A yard needs somewhere to launch into.",
  "no-yard": "That needs a shipyard, and there isn't one here.",
  sealed: `It is shut until you control ${WIN.regions} regions. It has been shut for longer than there have been doors.`,
  "not-ruled": `You don't control this region. Hold ${REGION.hold} islands in it, none of them in open unrest.`,
  served: "This region has one already. Two would only write to each other.",
  "too-heavy": "That wouldn't carry everything you have aboard. Put some of it ashore first.",
  "not-home": HARBOUR_BARS.improve["not-home"],
  improving: HARBOUR_BARS.improve.improving,
  "top-level": HARBOUR_BARS.improve["top-level"],
  "too-deep":
    "This water is too deep for the ship, and the hull is coming apart faster than anybody can nail it. Get to the shallows.",
  ...QUEUE_BARS,
  chosen: PERK_BARS.perk.chosen,
  "not-a-test": TEST_WORDS.notATest,
} as const;

/** Why the hold can't be stored from the deck, as `BARS` has the others. */
export const STOW_BARS = {
  stow: {
    "not-in-port": "Anchor at home or at an island you hold.",
    short: "No cargo to store or supplies to load here.",
    "no-room": "Those stores are full of everything you brought. It's all still aboard, sulking.",
  },
} as const;

/** Surveyors' notes, written on the chart among the depths. Stranger toward the rim. */
export const SURVEY = {
  easy: [
    "mud",
    "fine sand",
    "good holding",
    "measured twice",
    "as expected",
    "somebody's hat",
    "mostly water",
    "please initial",
  ],
  middling: [
    "warm here",
    "deeper than yesterday",
    "it hums",
    "sounded; it answered",
    "line came back dry",
    "do not measure at night",
    "was an island",
  ],
  hard: [
    "bottom declined",
    "it measured us",
    "line came back knotted",
    "that is not a depth",
    "stairs",
    "the lead was returned, polished",
    "looks up",
    "we agreed not to write this down",
  ],
} as const;
