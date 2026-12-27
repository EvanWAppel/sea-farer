/** What is said alongside another boat, and in a fight. Drafted by Claude for Evan's edit (T-311). */

const coins = (n: number) => (n === 1 ? "one coin" : `${n} coin`);
const hands = (n: number) => (n === 1 ? "one hand" : `${n} hands`);
const hexes = (n: number) => (n === 1 ? "one length" : `${n} lengths`);

/** A boat in reach, before anybody has said anything. */
export const HAIL = {
  hail: "Hail them",
} as const;

export const MEETING = {
  them: "Them",
  you: "You",
  /** What they say first, by who they are and who hailed whom. */
  opens: {
    trader: {
      you: "“Good day,” they say, and look at your hold.",
      them: "“You looked like you might need something,” they say. “Most people do.”",
    },
    pirate: {
      you: "“You hailed us,” they say. “That isn't how it usually goes.”",
      them: "“You looked like you might have something,” they say. “Most people do.”",
    },
  },
  toll: (n: number) => `There is a charge for using this water. It is ${coins(n)}. It is new.`,
  trade: "Trade",
  stopTrading: "Enough trading",
  talk: "Talk",
  talkAbout: "It costs nothing. They may know something.",
  talked: "You have both run out of things to say.",
  demand: "Demand their coin",
  demandOdds: (percent: number, words: string) => `${words}: ${percent}% they pay up`,
  demanded: "You have asked. They remember.",
  pay: (n: number) => `Pay the ${coins(n)}`,
  payAbout: (have: number) => `You have ${coins(have)}`,
  cantPay: (have: number) => `You only have ${coins(have)}`,
  attack: "Attack",
  attackAbout: "They will object",
  leave: "Leave",
  leaveAbout: "You were never here",
  refuse: "Refuse",
  refuseAbout: "They will take it badly, with muskets",
  /** Chance that they give in, from the least that earns these words. */
  odds: [
    [0.95, "Certain"],
    [0.7, "Likely"],
    [0.4, "Could go either way"],
    [0.1, "Unlikely"],
    [0, "No"],
  ],
  /** Things heard that are no use at all. */
  gossip: [
    "“The sea is lower than it was,” they say. “We've been told not to mention it.”",
    "They have met a man who sailed to the edge. He was fine about it. That was what worried them.",
    "“If you hear counting at night,” they say, “let it finish.”",
    "They ask if it is still Tuesday where you came from.",
    "They sold a crate last month. It has written to them since.",
    "“We don't go near the middle,” they say. “It isn't dangerous. It is just listening.”",
  ],
  rumour: (island: string) =>
    `“There's a place called ${island},” they say, and mark it on your chart, in ink, without asking.`,
  gaveIn: (n: number) => `They hand over ${coins(n)}, and ask for a receipt.`,
  gaveNothing: "They would have paid. There turns out to be nothing to pay with.",
  stoodUp: "They have thought about it, and would rather not.",
  parted: "They go their way. It is nearly the same as yours, which is awkward for a while.",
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
  log: "What has happened",
  orders: "Orders",

  port: "Left",
  ahead: "Ahead",
  starboard: "Right",
  cost: (n: number) => (n === 1 ? "1 move" : `${n} moves`),
  noWay: "Not from here",

  rig: "Fire at the sails",
  crew: "Fire at the crew",
  shots: (n: number, percent: number) => `${n} ${n === 1 ? "shot" : "shots"} at ${percent}%`,
  /** What the shots do on average. */
  loses: (what: string) => `about −${what}`,
  board: "Board them",
  boardOdds: (percent: number) => `${percent}% to take the ship`,
  brace: "Brace",
  braceDoes: (percent: number) => `${percent}% fewer hits on you`,
  mendRig: "Mend the sails",
  mendHull: "Mend the hull",
  mends: (n: number) => `${n}% better`,
  run: "Run for it",
  runDoes: "Over the edge, and away",
  end: "End turn",
  endDoes: "Then it is theirs",
  endWith: (moves: number) => `${moves === 1 ? "One move" : `${moves} moves`} unused`,

  why: {
    acted: "One action a turn",
    unarmed: "You have no muskets",
    far: "Too far off",
    blocked: "No clear shot",
    apart: "Get alongside first",
    mended: "Good enough for now",
    middle: "Reach the edge first",
    slow: "No moves left",
  },

  from: "From there",
  stay: "Stay here",
  noShot: "nothing bears",
  chooseFacing: "Which way should it point?",
  facings: ["east", "south-east", "south-west", "west", "north-west", "north-east"],
  sailHere: (cost: string, facing: string) => `Sail here, ${cost}, pointing ${facing}`,

  /** Said across the top as it begins. */
  first: { you: "You have the first move.", them: "They have the first move, and have taken it." },
  over: {
    lost: "That was the ship. The sea has it now, or they do. It comes to the same.",
    fled: "You are away. They are still shouting. At this distance it sounds like advice.",
    "they-fled": "They have gone over the edge of the map. Nobody has gone after to see.",
  },
  onward: { lost: "Swim", fled: "Back to sea", "they-fled": "Back to sea" },
} as const;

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
    you: () => "The current moves you along. Nobody asked it.",
    them: (who: string) => `The current moves the ${who} along too.`,
  },
  missed: {
    you: (n: number) => (n === 1 ? "You fire. It misses." : `You fire ${n} shots. They all miss.`),
    them: (who: string, n: number) =>
      n === 1 ? `The ${who} fires once, and misses.` : `The ${who} fires ${n} shots, and misses.`,
  },
  sails: {
    you: (hits: number, shots: number, lost: number) =>
      `${hits} of your ${shots} shots go through the sails. They are ${lost}% worse for it.`,
    them: (who: string, hits: number, shots: number, lost: number) =>
      `${hits} of the ${who}'s ${shots} shots go through your sails: ${lost}% worse.`,
  },
  grazed: {
    you: (hits: number) => `${hits === 1 ? "One shot hits" : `${hits} shots hit`}. Nobody falls.`,
    them: (who: string, hits: number) =>
      `The ${who} ${hits === 1 ? "hits once" : `hits ${hits} times`}. Everyone is still here.`,
  },
  felled: {
    you: (n: number) => `You fire at the crew. They are down ${hands(n)}.`,
    them: (who: string, n: number) => `The ${who} fires on the crew. You have lost ${hands(n)}.`,
  },
  braced: {
    you: () => "Everyone holds on to something.",
    them: (who: string) => `The crew of the ${who} gets down behind the rail.`,
  },
  mended: {
    rig: {
      you: (by: number) => `You mend the sails with other bits of the sails: ${by}% better.`,
      them: (who: string) => `The ${who} is mending its sails.`,
    },
    hull: {
      you: (by: number) => `You nail something over something: the hull is ${by}% better.`,
      them: (who: string) => `The ${who} is mending its hull.`,
    },
  },
  boarded: {
    you: (won: boolean, lost: number, felled: number) =>
      won
        ? `Over the rail. It is theirs, and then it is yours.${toll(lost, felled)}`
        : `Over the rail, and then back over it.${toll(lost, felled)}`,
    them: (who: string, won: boolean, lost: number, felled: number) =>
      won
        ? `The crew of the ${who} comes over the rail, and stays.${toll(felled, lost)}`
        : `The crew of the ${who} comes over the rail. You put them back.${toll(felled, lost)}`,
  },
  struck: {
    you: () => "You give up the ship.",
    them: (who: string) => `The ${who} gives up. Somebody lowers the flag, and folds it.`,
  },
  fled: {
    you: () => "You run for the edge of the map, and keep running.",
    them: (who: string) => `The ${who} leaves over the edge of the map.`,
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
  hands: (n: number) => `−${hands(n)}`,
  braced: "braced",
  mended: (n: number) => `+${n}%`,
  taken: "taken",
  thrown: "thrown back",
  struck: "gives up",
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
    commandeer: {
      name: "Take the ship",
      does: "Yours to sail. Crew, gear and strange trades come across with you.",
      costs: "Your old boat stays behind, with whatever won't fit.",
    },
    sink: {
      name: "Sink it",
      does: "The crew gets a boat and some advice. You get what floats.",
      costs: "Their cargo goes down with it.",
    },
    release: {
      name: "Let them go",
      does: "They leave with everything. They will think about this for some time.",
      costs: "You get nothing, and a feeling.",
    },
  },
  yours: "Yours",
  theirs: "Theirs",
  coin: (n: number) => `You get their ${coins(n)}.`,
  take: "What to bring",
  room: (used: number, room: number) => `${used} / ${room} by weight`,
  best: "Best that fits",
  none: "None",
  empty: "There is nothing in their hold. They seem embarrassed.",
  short: (has: number, needs: number, kind: string) =>
    `A ${kind.toLowerCase()} wants ${needs} hands and you have ${has}. It will move, but not so ` +
    "that anyone would notice.",
  speed: "Speed",
  carries: "Carries",
  needs: "Hands",
  needsRange: (min: number, max: number) => `${min} to ${max}`,
  /** Said once you are back at sea. */
  after: {
    loot: "You have their things. They have their ship. Both of you are pretending this was trade.",
    commandeer: "You move your things across. The old boat drifts off without looking back.",
    sink: "It goes down quite calmly, as if it had somewhere to be.",
    release: "You let them go. They wave, uncertainly, for longer than they need to.",
  },
} as const;
