import type { Works } from "./fight-words";
import { ASSAULT, CLAIM, OFFICE, REGION, STABILITY, type Stage, SUPPLY } from "./holdings";
import { WIN } from "./hub";

/**
 * The empire screen, the island card and the notices about islands. Drafted by Claude for Evan's edit
 * (T-408). Labels and warnings are plain; the remarks are in the crew's voice (D-066).
 */

type How = "agreement" | "outpost" | "force";

/** What the player has to meet raiders with: muskets aboard, and a fort where they are going. */
export interface Means {
  armed: boolean;
  fort: boolean;
}

export const hands = (n: number) => (n === 1 ? "one hand" : `${n} hands`);
const islands = (n: number) => (n === 1 ? "one island" : `${n} islands`);
/** The other way round, for a name to go on being one in the middle of a sentence. */
export const amid = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);
export const start = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
/** A name that begins with "The", anywhere but at the beginning. */
export const inside = (name: string) => name.replace(/^The /, "the ");
/** One decimal at most, and never "0 days" for something that is still to come. */
export const days = (n: number) => {
  const d = Number(Math.max(0.1, n).toFixed(1));
  return `${d} ${d === 1 ? "day" : "days"}`;
};
export const short = (n: number) => Number(n.toFixed(1));

/** What helps against raiders already on their way. A fort takes longer to build than they take to land. */
export const against = ({ armed, fort }: Means) =>
  "Land more hands there" +
  (armed
    ? ", or be there to meet them."
    : `.${fort ? "" : " A fort would help with the next lot."} With muskets aboard, you could meet them yourself.`);

/** When the screens start to worry. *Start values.* */
export const WORRY = {
  /** Below this chance of holding, a raid on its way is the worst thing about an island. */
  odds: 0.9,
  /** So is having less food than this, in days, if nothing worse is wrong. */
  food: 1.5,
  /** With less pay than this left for the offices, in days, the news of it stops everything else. */
  pay: 2,
} as const;

/** How long the chart points an island out, in seconds. */
export const POINTS_FOR = 8;

export const STAGE_WORDS = {
  calm: "Calm",
  grumbling: "Grumbling",
  raids: "Close to unrest",
  unrest: "Open unrest",
} as const satisfies Record<Stage, string>;

export const EMPIRE = {
  open: "Empire",
  title: "Your islands",
  close: "Back to sea",
  count: (n: number) => `${start(islands(n))} held, besides home.`,
  waits: "Worst first. We've told them it isn't a competition. They want to know who's winning.",
  none: "You hold nothing but home. Home says that's fine. Home says it in a bit of a fucking tone.",
  first: [
    `Anchor beside an island with no harbour, carrying ${CLAIM.outpost.planks} planks, ` +
      `${CLAIM.outpost.canvas} canvas, ${CLAIM.outpost.provisions} provisions and somebody you can spare. ` +
      "In the Reasonable Sea, home supplies what the hold lacks. Each island sends a boat to trade.",
    `An island with a harbour can be talked round. Buy what it makes and bring what it doesn't until its goodwill reaches ${CLAIM.goodwill}, ` +
      "then bring coin.",
    "With muskets aboard, you can take it by force instead, and every port in the region will think less of you.",
  ],
  /** How many the player can keep an eye on. Those with an office to see to them aren't counted. */
  comfort: (held: number, most: number) => `${held} of ${most} islands held comfortably.`,
  over: (held: number, most: number, percent: number) =>
    `${held} islands to keep an eye on, and you can hold ${most} comfortably. ` +
    `Until that is put right, every island that is losing stability loses it ${percent}% faster. ` +
    "Another level helps, and so does an office open in a region.",
  tended: (n: number) =>
    `${start(islands(n))} more ${n === 1 ? "has" : "have"} an office to see to ${n === 1 ? "it" : "them"}, and ${n === 1 ? "doesn't" : "don't"} count.`,
  /** On the HUD, once there is something to say. */
  line: (n: number) => (n === 1 ? "1 island" : `${n} islands`),
  worst: (island: string, trouble: string) => `${island}: ${trouble}`,
  allWell: "All calm, they say",
  stability: "Stability",
  outOf: (n: number) => `${Math.round(n)} of ${STABILITY.max}`,
  safe: "Safe if you leave it",
  /** Until it is lost, if the player sails away now. */
  left: (n: number) =>
    n < 1
      ? "Lost within a day if you leave it"
      : `Lost in ${Math.floor(n)} ${Math.floor(n) === 1 ? "day" : "days"} if you leave it`,
  forces: "What moves it",
  net: "In all",
  perDay: (n: number) => `${n > 0 ? "+" : n < 0 ? "−" : ""}${Math.abs(n).toFixed(1)} a day`,
  food: "Food",
  foodFor: (n: number) =>
    n === Number.POSITIVE_INFINITY ? "Grows all it eats" : n < 1 ? "Under a day" : days(n),
  foodless: "None",
  eats: (n: number, grows: number) =>
    grows > 0 ? `eats ${short(n)} a day, grows ${short(grows)}` : `eats ${short(n)} a day`,
  hands: "Hands",
  handsHere: (n: number, wants: number) => `${n} of the ${wants} it wants`,
  handsEnough: (n: number) => `${n}, which is enough`,
  buildings: "Buildings",
  noBuildings: "None yet",
  building: (name: string, n: number) => `${name}, ready in ${days(n)}`,
  makes: "Makes",
  makesNothing: "Nothing. There is nothing here to make it from",
  idle: "Nothing until it settles",
  full: "Nothing. The stores are full",
  /** How much of them is put away, once whoever is there has eaten what it grows. */
  goods: (goods: string, n: number) =>
    `${start(goods)}, ${short(n)} a day${n < SUPPLY.makes ? ", besides what they eat" : " in all"}`,
  eaten: "Provisions, all eaten here",
  pays: `${SUPPLY.tithe} coin a day`,
  workshop: "Workshop",
  raid: "Raid",
  raidIn: (n: number) => `Lands in ${days(n)}`,
  raidOdds: (strength: number, defence: number, percent: number) =>
    `Strength ${short(strength)} against ${short(defence)}: ${percent}% it holds without you`,
  show: "Show it on the chart",
  regions: "Regions",
  regionCount: (n: number, home: boolean) =>
    `${n} of the ${REGION.hold} it takes${home ? ", with home" : ""}`,
  regionOurs: (n: number, home: boolean) => `Yours, ${n} held${home ? ", with home" : ""}`,
  regionWould: (bonus: string) => `Would give: ${bonus}`,
  regionGives: (bonus: string) => `Gives: ${bonus}`,
  regionUnrest: (n: number) => `${start(islands(n))} in open unrest, not counted.`,
} as const;

const regions = (n: number) => (n === 1 ? "one region" : `${n} regions`);

/** Regions that look after themselves, and what that takes. */
export const OFFICES = {
  /** Over the list of regions, until the hub is open, and after. */
  toWin: (n: number) =>
    `You control ${n} of the ${WIN.regions} regions it takes to open the door in the middle of the planet. Something behind the door is counting too.`,
  control: (n: number) => `You control ${regions(n)}.`,
  /** With how long there is coin for it, if that isn't for ever. */
  bill: (open: number, sent: number, coin: number, lasts: number) =>
    `${start(regions(open))} ${open === 1 ? "looks after itself. It sends" : "look after themselves. They send"} ` +
    `${sent > 0 ? `${sent} coin a day` : "nothing"}, and ${open === 1 ? "costs" : "cost"} ${coin}.` +
    `${lasts === Number.POSITIVE_INFINITY ? "" : ` There is coin for ${days(lasts)}.`}`,
  /** Once the machine has been told to carry on. */
  machine: (coin: number) =>
    `The machine pays you ${coin} coin a day for the supervision. It has not said who supervises you.`,
  /** How one region is getting on. */
  open: (sent: number) =>
    `Looks after itself. ${sent > 0 ? `Sends ${sent} coin a day` : "Sends nothing"}, and costs ${OFFICE.coin}.`,
  none: "A regional office would let it look after itself.",
  coming: (island: string, n: number) => `The office on ${island} is ready in ${days(n)}.`,
  shut: {
    coin: "Its office is shut: there isn't the coin to open it.",
    region: "Its office is shut: you don't control the region.",
    unrest: "Its office is shut: the island it stands on is in open unrest.",
  },
  /** On an island in one. */
  food: "The region sees to it",
  left: (n: number) => `Safe while its office is open. There is coin for ${days(n)}`,
} as const;

/** The worst trouble in a sentence: what is wrong, then what fixes it. */
export const WORST = {
  trouble: (wrong: string, fix: string) => `${start(wrong)}: ${amid(fix)}.`,
  food: {
    label: "Nearly out of food",
    says: (n: number) => `The provisions run out in ${days(n)}: bring more.`,
  },
  raid: {
    label: (n: number) => `Raid in ${days(n)}`,
    /** How it will go without the player, by the least chance of holding that earns the words. */
    odds: [
      [0.65, "They will probably be seen off, but might not."],
      [0.35, "It could go either way."],
      [0.1, "They will probably win."],
      [0, "They will almost certainly win."],
    ],
    says: (n: number, odds: string, means: Means) =>
      `Raiders land in ${days(n)}. ${odds} ${against(means)}`,
  },
  shaken: "Shaken",
  none: "Nothing is wrong here. Somebody is looking into it.",
} as const;

/** At anchor beside an island. */
export const ISLAND_CARD = {
  free: "Nobody holds this. It's been left out in the rain like a bad dog.",
  ready: "Nobody holds this, and you could.",
  anchor: "Nobody holds this. Anchor beside it to see what it would take to claim it.",
  claim: "Claim it",
  nothing: "There is nothing here to claim. Anchor beside an island that isn't yours.",
} as const;

export const CLAIMING = {
  showOfForce: `A show of arms, and ${Math.abs(CLAIM.force)} goodwill at every port in the region`,
  title: (island: string) => `Claiming ${island}`,
  about: "The world waits while you decide. The island wasn't going anywhere.",
  leave: "Not now",
  costs: "Costs",
  gives: "Gives",
  bar: "In the way",
  ways: {
    outpost: {
      title: "An outpost",
      name: (island: string) => `Found an outpost on ${island}`,
      costs: (goods: string) =>
        `${start(goods)}, and ${hands(CLAIM.hands)} who stays. In the Reasonable Sea, home covers any shortfall`,
    },
    agreement: {
      title: "By agreement",
      name: (island: string) => `Ask ${island} to join you`,
      costs: (coin: number, falls: boolean) =>
        `${coin} coin${falls ? ". More goodwill would bring it down" : ""}`,
    },
    force: {
      title: "By force",
      name: (island: string) => `Take ${island} by force`,
      costs: `A fight, and ${Math.abs(CLAIM.force)} goodwill at every port in the region`,
    },
  } satisfies Record<How, unknown>,
  /** What comes with a port, on top of what it makes. */
  port: `its harbour and market, and ${SUPPLY.tithe} coin a day`,
  gift: `${Math.round(CLAIM.gift * 100)}% of what it has in store`,
  later: "It makes and pays nothing until it settles",
  nothing: "Somewhere to keep things. There is nothing to gather on it",
  defenders: "Defenders",
  company: "Company",
  /** How they look next to your ship, by the least share of its strength that earns the words. */
  looks: [
    [1.8, "Far too many for you"],
    [1.2, "Stronger than you"],
    [0.8, "About as strong as you"],
    [0.45, "Weaker than you"],
    [0, "Mostly some old guy with a bell"],
  ],
  /** What stands in the way, and what to do about it. */
  bars: {
    "not-here": () => "You aren't there. Anchor beside it first.",
    held: () => "It is yours already.",
    home: () => "It is home. You have it.",
    goodwill: ({ goodwill, lacks }: Standing) =>
      `Their goodwill is ${Math.floor(goodwill)}, and they want ${CLAIM.goodwill}. Buy what they make, or sell them ` +
      `what they don't, best of all ${lacks}.`,
    "no-coin": ({ coin }: Standing) => `You are ${coin} coin short.`,
    short: ({ missing }: Standing) => `You are short of ${missing}.`,
    "no-hands": () => "You can't spare anybody. Sign on another hand in a harbour.",
    /** An island that has beaten the player off lately, thrown them out, or been let go. */
    "on-guard": () =>
      "They haven't forgotten last time, and somebody is still watching for you. Give it a few days.",
    pact: () => "You have a pact with whoever holds it. Declare war first, if you must.",
    unarmed: () =>
      "You have no muskets, and the workshop at home makes them. You can't take an island with a shitty tone of voice. We've tried.",
  },
} as const;

/** What the reasons above can be made out of. */
export interface Standing {
  goodwill: number;
  /** Names of goods, joined. */
  lacks: string;
  /** How much coin is missing, */
  coin: number;
  /** and which goods, joined, with how many of each. */
  missing: string;
}

export const ASHORE = {
  standing: "How it stands",
  room: (n: number) => `There is room for ${n} of each good.`,
  noRoom: "Finished, and waiting for room in the stores.",
  hands: "Hands stationed here",
  handsAbout: (here: number, wants: number) =>
    here >= wants
      ? `${start(hands(here))} here. It feels safe.`
      : `${here === 0 ? "Nobody" : start(hands(here))} here. It wants ${wants} to feel safe.`,
  eats: (n: number) => `Each eats ${short(n)} provisions a day.`,
  /** Beside the button that puts everything ashore. */
  stays: (n: number) =>
    `${n === 1 ? "One provision stays" : `${n} provisions stay`} aboard, for the crew.`,
  land: "Land a hand",
  landLeaves: (n: number) => `Leaves ${n} aboard`,
  landLast: "Somebody has to stay with the boat",
  takeBack: "Take one back",
  takeLeaves: (n: number) => (n === 0 ? "Leaves nobody here" : `Leaves ${n} here`),
  takeNobody: "There is nobody here to take",
  takeFull: "There is no room for another aboard",
  buildings: "Buildings",
  build: "Build",
  built: "Built",
  comes: "Came with the place",
  underWay: (n: number) => `Ready in ${days(n)}`,
  oneAtATime: "One building at a time. They've only got the one damn hammer.",
  letGo: "Let this island go",
  letGoAbout: `Whatever and whoever is here stays here. It won't have you back for ${CLAIM.wary} days.`,
  letGoPort:
    "Whatever and whoever is here stays here. The port will think much less of you, and won't have " +
    `you back for ${CLAIM.wary} days.`,
  letGoSure: "Let it go for good",
  keep: "Keep it",
  mendGoods: (goods: string, works: Works) => `${start(goods)} to make the hull and ${works} good`,
  mendPartly: (goods: string) => `All of it takes ${goods}. They will do what they can with less.`,
  hireGoods: (goods: string) => `${start(goods)}, and they will want feeding`,
  short: (goods: string) => `Takes ${goods}. There isn't enough here.`,
} as const;

/** Notices. One island gets a sentence of its own; several at once share one. */
export const ISLAND_NEWS = {
  claimed: {
    agreement: (island: string) =>
      `${island} is yours, by agreement. They kept a copy. Bring provisions, and leave hands to guard it.`,
    outpost: (island: string) =>
      `${island} is yours. Bring provisions, and more hands. The hand you left already thinks they're the mayor.`,
    force: (island: string) =>
      `${island} is yours, by force. Nobody will make or pay anything until it settles, so feed it, ` +
      "guard it and anchor there often.",
    many: (names: string) => `${names} are yours. Bring provisions, and leave hands to guard them.`,
  },
  letGo: (names: string) => `You have let ${names} go. What was there is staying there.`,
  revolts: (names: string) => `${names} have revolted, and are no longer yours.`,
  hungry: (names: string) => `${names} are hungry: the provisions there have run out. Bring some.`,
  /** Each island comes with its trouble in brackets. */
  worse: {
    grumbling: (names: string) => `Islands are grumbling: ${names}.`,
    raids: (names: string) => `Islands are close to unrest: ${names}.`,
    unrest: (names: string) => `Islands are in open unrest, and will soon be lost: ${names}.`,
  },
  better: (names: string, stage: string) => `Doing better: ${names}. ${stage}.`,
  /** Where the fixes are, when there are too many to list. */
  seeAll: "Your islands (T) says what each one needs.",
  built: (names: string) => `Finished: ${names}. All mostly level. It'll do.`,
  buildingOn: (building: string, island: string) => `${building.toLowerCase()} on ${island}`,
  made: (names: string) => `The workshops on ${names} have finished.`,
  raidComing: (island: string, n: number, strength: number, defence: number, means: Means) =>
    `Raiders are making for ${island}, and land in ${days(n)}. They are ${short(strength)} strong, ` +
    `and it can put up ${short(defence)}. ${against(means)}`,
  raidsComing: (names: string, means: Means) =>
    `Raiders are making for ${names}. ${against(means)}`,
  raidOn: (island: string, n: number) => `${island} (${days(n)})`,
  raidHeld: (island: string, n: number) =>
    `${island} has seen off a raid${n > 0 ? `, and lost ${hands(n)}` : ""}. The raiders left a boat hook. Keep it. Fuck 'em.`,
  /** `took` is goods, joined, or nothing. */
  raidLost: (island: string, n: number, took: string) =>
    `Raiders got through at ${island}${took ? ` and took ${took}` : ""}. ` +
    `${n > 0 ? `${start(hands(n))} went missing. ` : ""}Land more hands, or build a fort, before the next lot.`,
  raidsHeld: (names: string) => `Raids were seen off at ${names}.`,
  raidsLost: (names: string) =>
    `Raiders got through at ${names}. Land more hands there, or build forts, before the next lot.`,
  regionsWon: (names: string) => `You control ${names}.`,
  regionsLost: (names: string) =>
    `You no longer control ${names}. Hold ${REGION.hold} islands in each, none of them in open unrest.`,
  officesOpen: (names: string) =>
    `Offices are open in ${names}. The islands there look after themselves.`,
  officesShut: (names: string) =>
    `Offices have shut in ${names}. Check the food on islands without a link.`,
  /** After losing the fight for a port, or leaving it. */
  portHeld: (island: string) =>
    `${island} held. They will be on the lookout for you, so there is no attacking it again for ${ASSAULT.wary} days.`,
  show: "Show me",
  noRaids: "No raiders are expected. This is not a promise.",
} as const;

/** On the chart. */
export const ON_CHART = {
  raid: (n: number) => `Raid in ${days(n)}`,
  raidAt: (island: string, n: number) => `${island}: ${days(n)}`,
} as const;

/** Said as a fight over an island begins, by who was sent to it. */
export const SENT_WORDS = {
  raider: "These are the raiders. They came for the island, and you're in the fucking way.",
  militia: "The port has sent out everybody who owns a boat. It's one goddamn boat.",
} as const;
