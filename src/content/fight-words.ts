/**
 * The words around a meeting (what is said in one is in boats.ts), and in a fight. Drafted by Claude for
 * Evan's edit (T-311). The log of a fight and what is said when it is over are in the crew's voice (D-066).
 * Orders, odds, what an order does and why it can't be given stay plain.
 */

const coins = (n: number) => (n === 1 ? "one coin" : `${n} coin`);
export const hands = (n: number) => (n === 1 ? "one hand" : `${n} hands`);
/** What mending comes to. Less than a point is not worth a number. */
export const better = (n: number) => (n < 1 ? "hardly any better" : `${Math.floor(n)}% better`);
export const hexes = (n: number) => (n === 1 ? "one length" : `${n} lengths`);

/** The two things a ship can go by, as a fight sees them: what is shot at, and what is mended. */
export type Works = "sails" | "engine";

/** A boat in reach, before anybody has said anything. */
export const HAIL = {
  hail: "Hail them",
} as const;

export const MEETING = {
  them: "Them",
  you: "You",
  trade: "Trade",
  stopTrading: "Enough trading",
  talk: "Talk",
  talkAbout: "It costs nothing. They may know something.",
  talked: "You have both run out of things to say.",
  demand: "Demand their coin",
  demandOdds: (percent: number, words: string) => `${words}: ${percent}% they pay up`,
  demanded: "Not after what has already passed between you.",
  pay: (n: number) => `Pay the ${coins(n)}`,
  payAbout: (have: number) => `You have ${coins(have)}`,
  /** With less than they ask for, or nothing. */
  payAll: "Turn out your pockets",
  payAllAbout: (have: number) =>
    have === 0 ? "There is nothing in them" : `There is ${coins(have)} in them`,
  unarmed: "You have nothing to do it with",
  attack: "Attack",
  attackAbout: "They will object",
  leave: "Leave",
  leaveAbout: "You were never here",
  refuse: "Refuse",
  refuseAbout: "They will take it badly, with whatever they have",
  /** Chance that they give in, from the least that earns these words. */
  odds: [
    [0.95, "Certain"],
    [0.7, "Likely"],
    [0.4, "Could go either way"],
    [0.1, "Unlikely"],
    [0, "No"],
  ],
  /** After they have handed it over. */
  gotCoin: (n: number) => (n === 0 ? "It comes to nothing." : `It comes to ${coins(n)}.`),
  /** Selling to somebody with no money left. */
  broke: "They are out of coin. They have looked twice.",
} as const;

export const BARTER = {
  title: "Trade",
  good: "Good",
  theirs: "Theirs",
  yours: "Yours",
  buy: "Buy",
  sell: "Sell",
  one: (coin: number) => `1 for ${coin}`,
  most: (n: number, coin: number) => `${n} for ${coin}`,
  none: "none left",
  unwanted: "not wanted",
  broke: "no coin",
  full: "no room",
  /** One costs more than you have. */
  poor: (coin: number) => `needs ${coin} coin`,
  cheap: "cheap",
  dear: "dear",
  coin: (yours: number, theirs: number) => `You have ${coins(yours)}, and they have ${theirs}.`,
  room: (n: number) => (n > 0 ? `Your hold has room for ${n} more.` : "Your hold is full."),
  nothing: "Neither of you has anything the other could want.",
} as const;

export const BATTLE = {
  title: (them: string) => `A disagreement with the ${them}`,
  round: "Round",
  yours: "Your turn",
  theirs: "Their turn",
  finished: "It is over",
  beaten: "They have put down everything they were holding.",
  skip: "Any key to skip ahead",
  moves: (n: number) => (n === 0 ? "no moves left" : n === 1 ? "one move left" : `${n} moves left`),
  acted: "Action used",
  ready: "One action left",
  menu: "Menu",
  map: "The water between you",
  wind: (percent: number) => `Wind, ${percent}%`,
  current: (every: number) =>
    every === 1 ? "Current, every round" : `Current, every ${every} rounds`,
  you: "You",
  braced: "Braced",
  /** Below the point where a hull lets the sea in, and drags. */
  holed: "holed and slow",
  log: "What has happened",
  orders: "Orders",
  steer: "Steer",
  instead: "Or do this instead",

  port: "Left",
  ahead: "Ahead",
  starboard: "Right",
  cost: (n: number) => (n === 1 ? "1 move" : `${n} moves`),
  noWay: "Not from here",
  /** Every order, while it is their turn. */
  waiting: "On your turn",

  arms: "What to fire at",
  targets: { ship: "The ship", sails: "The sails", engine: "The engine", hold: "Hold fire" },
  fireEnd: (order: string) => `${order} and end the turn`,
  strength: "Strength",
  aheadInFight: "You're ahead",
  even: "Even",
  losing: "You're losing",
  noLoss: "No loss",
  arm: { muskets: "Muskets", guns: "Guns", chaser: "Chaser" },
  /** How many bear, and the chance of each. */
  bears: (n: number, percent: number) => `${n} at ${percent}%`,
  /** With more guns than hands to serve them. */
  manned: (n: number, all: number, percent: number) =>
    `${n} of ${all} at ${percent}%, for want of hands`,

  rig: { sails: "Fire at the sails", engine: "Fire at the engine" },
  ship: "Fire at the ship",
  shots: (n: number, percent: number) => `${n} ${n === 1 ? "shot" : "shots"} at ${percent}%`,
  /** What the shots do on average, to sails or an engine, to a hull or to a crew. */
  tears: {
    sails: (percent: number) => `~${percent}% torn`,
    engine: (percent: number) => `~${percent}% off the engine`,
  },
  holes: (percent: number) => `~${percent}% off the hull`,
  fells: (n: string) => `~${n} hands`,
  board: "Board them",
  boardOdds: (percent: number) => `${percent}% to take the ship`,
  /** From a hex farther off than alongside. */
  boardOver: (percent: number) => `${percent}% to take it, by grapnel`,
  brace: "Brace",
  braceDoes: (percent: number) => `${percent}% fewer hits on you`,
  mendRig: { sails: "Mend the sails", engine: "Mend the engine" },
  mendHull: "Mend the hull",
  mends: better,
  mendMoves: (n: number) =>
    `${n === 0 ? "No extra moves" : n === 1 ? "1 extra move" : `${n} extra moves`} next turn if wind and crew hold`,
  stopKey: "0",
  stop: "Stop pursuit",
  stopDoes: "Win the fight and keep any prizes. The others get away.",
  /** Added for the hull, or somebody will brace for a hole that isn't coming. */
  hullSafe: "Muskets can't hurt it",
  run: "Run for it",
  runDoes: "Over the edge, and away",
  end: "End turn",
  endDoes: "Then it is theirs",
  endWith: (moves: number) => `${moves === 1 ? "One move" : `${moves} moves`} unused`,

  why: {
    acted: "One action a turn",
    unarmed: "You have nothing to fire",
    /** There are guns, but not the two hands that one takes. */
    unserved: "Not enough hands to serve them",
    far: "Out of range",
    askew: "Nothing bears that way",
    blocked: "No clear shot",
    apart: "Get alongside first",
    /** The same, with grapnels: too far for them, or something in between. */
    hooks: "Too far, even for grapnels",
    land: "There is land in the way",
    hooked: "Their grapnels have you",
    mended: "Good enough for now",
    middle: "Reach the edge first",
    inward: "Point the bow off the map",
    slow: "No moves left",
    spent: "Not enough moves left this turn",
  },

  /** Said in the first round, before anybody has had to find out. */
  aim: "Board them, or thin out their crew until they give up. They will try the same.",
  /** With a gun on either side. */
  aimGuns:
    "Board them, thin out their crew until they give up, or sink them. They will try the same.",

  /** What the map shows, for somebody who can't see it. */
  around: {
    ship: (facing: string) => `You are pointing ${facing}.`,
    them: (who: string, far: number, way: string, facing: string) =>
      `The ${who} is ${hexes(far)} away to the ${way}, pointing ${facing}.`,
    wind: (to: string, percent: number) => `The wind blows ${to}, at ${percent}%.`,
  },

  /** In the menu, while there is a fight on. */
  resume: "Back to the fight",
  keys: [
    ["Q / E", "Turn left or right"],
    ["W", "Go ahead"],
    ["Arrows", "Look over the map"],
    ["Enter", "Pick a hex, then sail there"],
    ["Z / X / C", "Aim at the sails or engine, aim at the ship, or hold fire"],
    ["1 / 2", "Fire now at the sails or engine, or at the ship"],
    ["3", "Board them"],
    ["4", "Brace"],
    ["5 / 6", "Mend the sails or engine, or the hull"],
    ["7", "Run for it"],
    ["Space", "Fire if ready and end the turn"],
    ["L", "Put away the tutorial card"],
    ["Esc", "Never mind, or this menu"],
  ],

  /** What is left to do this turn, while the player hasn't picked anything. */
  hints: {
    both: "Pick a marked hex to go there, or give an order. One order a turn.",
    moves: "Your action is used. You can still sail.",
    action: "No moves left. You can still give an order.",
    neither: "Nothing left to do. End the turn.",
  },

  from: "From there",
  stay: "Stay here",
  noShot: "nothing bears",
  /** What bears from there, for a ship with more than muskets. */
  fires: {
    muskets: (n: number, percent: number) =>
      `${n} ${n === 1 ? "musket" : "muskets"} at ${percent}%`,
    guns: (n: number, percent: number) => `${n} ${n === 1 ? "gun" : "guns"} at ${percent}%`,
    chaser: (_: number, percent: number) => `the chaser at ${percent}%`,
  },
  chooseFacing: "Which way should it point?",
  facings: ["east", "south-east", "south-west", "west", "north-west", "north-east"],
  sailHere: (cost: string, facing: string) => `Sail here, ${cost}, pointing ${facing}`,

  /** Said across the top as it begins. */
  first: { you: "You have the first move.", them: "They have the first move." },
  over: {
    lost: "They've taken the ship. You're in the water, and she's sailing off with them, the disloyal bitch.",
    /** Lost, by sinking. */
    sunk:
      "There was more hole than hull. The ship has gone down, and taken everything along for company. " +
      "“Home is a hole in the water,” goes the song, and now you've got one.",
    fled: "You're away. They're still shouting. At this distance it sounds like advice.",
    "they-fled":
      "They've got away, over the edge of the map. Nobody here is paid enough to go and look what's over there.",
    "they-sank": "They've gone down. Whatever they didn't need is floating.",
    /** Won by work on the machine: see hub-words.ts for the rest of what is said there. */
    tended: "It is done. The machine has stopped, and so has everything that worked for it.",
  },
  /** What was got out of the water after they sank. */
  salvaged: (goods: string) =>
    goods ? `You fish out ${goods}.` : "There is no room in the hold for any of it.",
  /** Hands with names who were lost, at the end of a fight that the ship came through, */
  missing: (names: string, n: number) =>
    `${names} ${n === 1 ? "is" : "are"} no longer with you. Nobody has moved their things.`,
  /** and of one that it didn't. */
  gone: (names: string) => `${names} went with it.`,
  onward: {
    lost: "Swim",
    fled: "Back to sea",
    "they-fled": "Back to sea",
    "they-sank": "Back to sea",
    tended: "See what it wants",
  },
} as const;

/** What a ship is armed and plated with, in as few words as will do. */
export const ARMAMENT = {
  none: "Unarmed",
  arms: {
    muskets: () => "muskets",
    guns: (side: number) => `${side} guns a side`,
    chaser: () => "chaser",
    grapnels: () => "grapnels",
  },
  plate: {
    strakes: (n: number) => (n === 1 ? "strakes" : `strakes ×${n}`),
    netting: () => "nets",
    copper: () => "copper",
  },
} as const;

export type Fired = "muskets" | "guns" | "chaser";
/** So many shots, and from what. */
export const shotsFrom = (n: number, by: Fired) => {
  const shots = n === 1 ? "one" : `${n}`;
  if (by === "chaser") return `${shots} ${n === 1 ? "shot" : "shots"} from the chaser`;
  return `${shots} ${by === "guns" ? "gun" : "musket"} ${n === 1 ? "shot" : "shots"}`;
};
/** What hit, as the beginning of a sentence. */
export const volley = (whose: string, hits: number, shots: number, by: Fired) =>
  shots === 1
    ? `${whose.charAt(0).toUpperCase()}${whose.slice(1)} ${shotsFrom(1, by)} goes`
    : `${hits} of ${whose} ${shotsFrom(shots, by)} ${hits === 1 ? "goes" : "go"}`;

/** The log of a fight. Each entry has your side of it and theirs. */

export const FOUGHT = {
  round: (n: number) => `Round ${n}`,
  sailed: {
    you: (n: number) => `You go ahead ${hexes(n)}.`,
    them: (who: string, n: number) => `The ${who} comes on ${hexes(n)}.`,
  },
  turned: {
    you: () => "You come around.",
    them: (who: string) => `The ${who} comes around.`,
  },
  drifted: {
    you: () => "The current shoves you along. Nobody asked it to.",
    them: (who: string) => `The current shoves the ${who} along too.`,
  },
  missed: {
    you: (n: number, by: Fired) =>
      `You fire ${shotsFrom(n, by)}. ${n === 1 ? "It misses." : "They all miss."}`,
    them: (who: string, n: number, by: Fired) =>
      `The ${who} fires ${shotsFrom(n, by)}, and misses.`,
  },
  sails: {
    you: (hits: number, shots: number, lost: number, by: Fired) =>
      `${volley("your", hits, shots, by)} through the sails. They are ${lost}% worse for it.`,
    them: (who: string, hits: number, shots: number, lost: number, by: Fired) =>
      `${volley(`the ${who}'s`, hits, shots, by)} through your sails: ${lost}% worse.`,
  },
  engine: {
    you: (hits: number, shots: number, lost: number, by: Fired) =>
      `${volley("your", hits, shots, by)} into the engine. It is ${lost}% worse for it.`,
    them: (who: string, hits: number, shots: number, lost: number, by: Fired) =>
      `${volley(`the ${who}'s`, hits, shots, by)} into your engine: ${lost}% worse.`,
  },
  hull: {
    you: (hits: number, shots: number, lost: number, by: Fired) =>
      `${volley("your", hits, shots, by)} into the hull. It is ${lost}% worse for it.`,
    them: (who: string, hits: number, shots: number, lost: number, by: Fired) =>
      `${volley(`the ${who}'s`, hits, shots, by)} into your hull: ${lost}% worse.`,
  },
  /** Added when a shot into the hull finds somebody behind it. */
  splinters: {
    you: (n: number) => ` They are down ${hands(n)}.`,
    them: (n: number) => ` You have lost ${hands(n)}.`,
  },
  /** Sails already shot to nothing, or an engine. */
  bare: {
    sails: {
      you: (hits: number, shots: number, by: Fired) =>
        `${volley("your", hits, shots, by)} through where the sails were.`,
      them: (who: string) => `The ${who} fires at where your sails were.`,
    },
    engine: {
      you: (hits: number, shots: number, by: Fired) =>
        `${volley("your", hits, shots, by)} into what used to be the engine.`,
      them: (who: string) => `The ${who} fires at what used to be your engine.`,
    },
  },
  grazed: {
    you: (hits: number) =>
      `${hits === 1 ? "One of your musket shots hits" : `${hits} of your musket shots hit`}. Nobody falls.`,
    them: (who: string, hits: number) =>
      `The ${who} ${hits === 1 ? "hits once" : `hits ${hits} times`}. Everyone is still here.`,
  },
  felled: {
    you: (n: number) => `You turn your muskets on the crew. They are down ${hands(n)}.`,
    them: (who: string, n: number) =>
      `The ${who} turns its muskets on the crew. You have lost ${hands(n)}.`,
  },
  braced: {
    you: () => "Everybody hangs the hell on.",
    them: (who: string) => `The crew of the ${who} gets down behind the rail.`,
    /** With nobody aboard. */
    built: (who: string) => `The ${who} folds itself up.`,
  },
  mended: {
    sails: {
      you: (by: number) => `You mend the sails with other bits of the sails: ${better(by)}.`,
      them: (who: string) => `The ${who} is mending its sails.`,
    },
    engine: {
      you: (by: number) => `You hit the engine until it's sorry: ${better(by)}.`,
      them: (who: string) => `The ${who} is mending its engine.`,
    },
    hull: {
      you: (by: number) => `You nail a door over the hole: the hull is ${better(by)}.`,
      them: (who: string) => `The ${who} is mending its hull.`,
    },
  },
  boarded: {
    you: (won: boolean, lost: number, felled: number) =>
      won
        ? `Over the rail you go. It was their ship, and now it's yours.${toll(lost, felled)}`
        : `Over the rail you go, and then back over it, a lot faster.${toll(lost, felled)}`,
    them: (who: string, won: boolean, lost: number, felled: number) =>
      won
        ? `The crew of the ${who} comes over the rail, and doesn't go home. It's their ship now.${toll(felled, lost)}`
        : `The crew of the ${who} comes over the rail. You throw the bastards back.${toll(felled, lost)}`,
  },
  /** Added when any of the hands just lost had names. */
  lost: (names: string, n: number) => ` ${names} ${n === 1 ? "is" : "are"} gone.`,
  struck: {
    you: () => "You give up the ship.",
    them: (who: string) => `The ${who} gives up. Somebody lowers the flag, and folds it.`,
  },
  sank: {
    you: () => "The ship goes down.",
    them: (who: string) => `The ${who} goes down, stern last, like somebody taking the stairs.`,
  },
  fled: {
    you: () => "You run for the edge of the map, and keep running.",
    them: (who: string) => `The ${who} hauls ass over the edge of the map.`,
  },
} as const;

/** What a boarding cost, yours first. */
function toll(yours: number, theirs: number): string {
  if (yours === 0 && theirs === 0) return "";
  return ` You lose ${yours === 0 ? "nobody" : hands(yours)}; they lose ${
    theirs === 0 ? "nobody" : hands(theirs)
  }.`;
}

/** Shown over the map as each thing happens. */
export const FLASH = {
  missed: "missed",
  hit: "hit",
  sails: (n: number) => `sails −${n}%`,
  engine: (n: number) => `engine −${n}%`,
  hull: (n: number) => `hull −${n}%`,
  hands: (n: number) => `−${hands(n)}`,
  both: (one: string, other: string) => `${one}, ${other}`,
  braced: "braced",
  mended: (n: number) => (n < 1 ? "mended" : `+${Math.floor(n)}%`),
  taken: "taken",
  thrown: "thrown back",
  struck: "gives up",
  sank: "goes down",
} as const;

export const SPOILS_WORDS = {
  title: (them: string) => `The ${them} is yours to decide about`,
  about: "Their crew is standing very neatly in a row.",
  choices: {
    loot: {
      name: "Loot it",
      does: "Take their coin and what you can carry, and let them go.",
      costs: "They will remember you.",
    },
    send: {
      name: "Send it home",
      does: "Some of your crew sail it to your harbour, where it waits for you.",
      costs: "The hands who sail it, until you are next there. Its cargo goes too.",
    },
    commandeer: {
      name: "Take the ship",
      does: "Yours to sail, with the coin and the cargo in it. Your crew, muskets and strange trades come too.",
      costs: "Your old boat stays behind.",
    },
    sink: {
      name: "Sink it",
      does: "The crew gets a boat and some advice. You get what floats",
      costs: "Their cargo and their coin go down with it.",
    },
    release: {
      name: "Let them go",
      does: "They leave with everything. They will think about this for some time.",
      costs: "You get nothing, and a feeling.",
    },
  },
  /** Added to what taking the ship costs, for a crew that is better than the one it would be there. */
  startsAgain: (was: string, is: string) =>
    ` Your crew counts as ${was.toLowerCase()} here, and starts again as ${is.toLowerCase()} there.`,
  yours: "Yours",
  theirs: "Theirs",
  coin: (n: number) => `You get their ${coins(n)}.`,
  /** Added to what sinking does. */
  floats: (goods: string) => `: ${goods}.`,
  /** What there is room for of it, when that isn't all. */
  fits: (goods: string) =>
    goods ? `Your hold has room for ${goods} of it.` : "Your hold has no room for any of it.",
  take: "What to take",
  bring: "What to bring across",
  aboard: (goods: string) => `Already in its hold: ${goods}.`,
  bare: "There is nothing in its hold.",
  leaves: (gear: string) => `Stays in your old boat: ${gear}.`,
  locked: "There is no place for the muskets, so they go to the locker.",
  tooMany: (n: number) =>
    `There is no room for ${n === 1 ? "one" : n} of your crew. They will find something else.`,
  room: (used: number, room: number) => `${used} / ${room} by weight`,
  best: "Best that fits",
  none: "None",
  empty: "There is nothing in their hold. They seem embarrassed.",
  nothing: "There is nothing in your own hold to bring.",
  short: (has: number, needs: number, kind: string) =>
    `A ${kind.toLowerCase()} wants ${needs} hands and you have ${has}. It will move, but not so ` +
    "that anyone would notice.",
  /** Over how good the crew counts as aboard each of them. */
  crew: "Crew counts as",
  needs: "Hands",
  needsRange: (min: number, max: number) => `${min} to ${max}`,
  /** Said first, if the crew was better than that in the old ship. */
  startedAgain: (is: string) =>
    `Your crew counts as ${is.toLowerCase()} in this one, whatever it was in the old one.`,
  /** Said once you are back at sea. */
  after: {
    loot: "You have their shit. They have their ship. Both of you are pretending this was trade.",
    commandeer:
      "You move your things across. The old boat drifts off. It doesn't look back, and you do.",
    sink: "It goes down quite calmly, as if it had somewhere to be.",
    send: "Some of your crew take it home, slowly. They've sworn not to rename it. Like hell.",
    release: "You let them go. They wave, uncertainly, for longer than they need to.",
  },
} as const;
