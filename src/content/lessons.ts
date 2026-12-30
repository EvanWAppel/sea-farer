/** What a new player is told, one thing at a time and once each (T-901). Drafts, for Evan's edit. */
import { MOVE } from "./battle";
import { CLAIM, COMFORT, GUARD, OFFICE, REGION } from "./holdings";
import { WIN } from "./hub";
import { HULLS } from "./hulls";
import { REGIONS } from "./tuning";

/** What they are kept under on the page of help, in that order. */
export const HEADINGS = {
  sailing: "Sailing",
  living: "Making a living",
  weather: "The weather",
  fighting: "Other boats, and fights",
  ships: "Ships and crew",
  islands: "Islands",
  others: "Powers and captains",
  edge: "The far end of the planet",
  middle: "The middle",
} as const;
export type HeadingId = keyof typeof HEADINGS;
export const HEADING_IDS = Object.keys(HEADINGS) as HeadingId[];

/** What on the screen a lesson can be about. Where each of them is, the page knows. */
export type Spot =
  | "helm"
  /** The cards for whatever the ship is beside: somewhere to land, somewhere to work, and the rest. */
  | "shore"
  | "place"
  | "boat"
  | "edge"
  | "hub"
  | "hull"
  | "crew"
  | "food"
  | "gauge"
  | "hold"
  | "class"
  | "clock"
  | "chart"
  | "drawn"
  | "region"
  | "level"
  | "empire"
  | "powers"
  | "envoy"
  | "captains"
  | "steps"
  | "acts";

export interface Lesson {
  title: string;
  /** What to do, with which key, and why. Keys are in brackets by themselves, so they can be moved. */
  text: string;
  under: HeadingId;
  /** What it is about, if that is on the screen and not only on the chart. */
  about?: Spot;
}

const all = REGIONS.rings.reduce((n, { count }) => n + count, 0);
const { planks, canvas, provisions } = CLAIM.outpost;

export const LESSONS = {
  sail: {
    title: "Sailing",
    text:
      "(W) puts up more sail, (S) takes some in, and (A) and (D) steer. It needs some speed on to " +
      "turn properly. In the Reasonable Sea, select your ship or a captain’s, then click a destination " +
      "for half ahead or double-click for full ahead.",
    under: "sailing",
    about: "helm",
  },
  storms: {
    title: "Storms",
    text:
      "Storms go where the wind goes. They rip sails, slow engines and stop solar boats, and the worst of " +
      "them break the hull as well. Anchor (E) with a sound hull, in water she can stand, and none of it " +
      "can hurt you: (X) then makes the time go by until it has passed.",
    under: "weather",
    about: "helm",
  },
  cloud: {
    title: "Cloud",
    text:
      "There's less sun under cloud, so the battery fills more slowly, or runs down. It does the same at " +
      "night. A storm lets in hardly any, and stops you where you are.",
    under: "weather",
    about: "helm",
  },
  goal: {
    title: "What you are here for",
    text:
      "First, muskets. The workshop at home makes them, out of ore and timber from home's own coast " +
      "and salvage from a wreck or a port. After that you want islands, and after that the planet.",
    under: "sailing",
  },
  wind: {
    title: "The wind",
    text:
      "The long needle is where the wind is going, and the short red one is where you are pointing. In " +
      "the shaded wedge the sails do nothing, so steer out of it. The wind behind you is fastest.",
    under: "sailing",
    about: "helm",
  },
  anchor: {
    title: "The anchor",
    text:
      "Stop beside a place and drop the anchor with (E). Nobody gathers, trades or goes ashore until it " +
      "is down. Setting off with (W) brings it in again.",
    under: "sailing",
    about: "place",
  },
  chart: {
    title: "The whole chart",
    text:
      "(M) opens the whole chart, and closes it. Anything you have seen or been told about is on it, " +
      "with a sign at each place there is something to gather. The red mark on the rim of the compass " +
      "is the way home.",
    under: "sailing",
    about: "chart",
  },
  time: {
    title: "The long way round",
    text:
      "(1), (2) and (3) set how fast time goes, for a long crossing. (Space) stops it, and you can look " +
      "at the chart and give orders for as long as you like while it is stopped.",
    under: "sailing",
    about: "clock",
  },

  sites: {
    title: "Gathering",
    text:
      "At anchor here the crew gathers by itself, and (G) stops them. Home is safe, as are the " +
      "shores of calm islands you hold in the Reasonable Sea. Elsewhere, leave when the place " +
      "turns uneasy or it may saddle you with a bargain.",
    under: "living",
    about: "place",
  },
  hold: {
    title: "The hold",
    text:
      "The hold is filling up, and a full boat is a quarter slower. Take it all home, anchor and store " +
      "it with (Q), or do that at an island of yours with a storehouse. The × beside a thing throws one " +
      "overboard.",
    under: "living",
    about: "hold",
  },
  home: {
    title: "Stores and the workshop",
    text:
      "(Q) puts everything but food and fuel ashore, where it is safe even if the boat isn't. Go ashore " +
      "with (F) and open the workshop: the stores are at the top, and under them is what can be made, " +
      "planks from timber, metal from ore, then muskets. The queue carries on without you, and has more " +
      "room the more you have done.",
    under: "living",
    about: "shore",
  },
  food: {
    title: "Food",
    text:
      "The crew eats every day, and there isn't much left. Gardens and shoals give provisions, and ports " +
      "sell them. Nobody dies of hunger, but everything takes them half as long again.",
    under: "living",
    about: "food",
  },
  ports: {
    title: "Ports",
    text:
      "Go ashore with (F) to buy and sell, sign on hands and have the boat mended. A port pays about " +
      "double for whatever it is short of, and what it has too much of is cheap. Between two of them is " +
      "a living.",
    under: "living",
    about: "shore",
  },
  damage: {
    title: "Damage",
    text:
      "Have the hull mended at home, or in any port. Out at sea, (P) patches it with timber once it is " +
      "below half, if you are nearly stopped. Below about a third it lets the sea in.",
    under: "living",
    about: "hull",
  },

  boats: {
    title: "Other boats",
    text:
      "Select your ship, then click another boat to follow and hail it. (H) hails a boat alongside. Traders buy and sell out here, and talking is free: they may know of " +
      "an island that you don't.",
    under: "fighting",
    about: "boat",
  },
  pirates: {
    title: "Pirates",
    text:
      "There is a pirate about. If it likes its chances it will come after you and want paying. Pay, " +
      "refuse and fight, or anchor in a harbour first, where it won't follow.",
    under: "fighting",
  },
  fight: {
    title: "A fight",
    text:
      "You take turns. In each of yours the boat can sail as far as its moves go, and give one order, in " +
      "whichever order you like. (Space) ends the turn.",
    under: "fighting",
    about: "acts",
  },
  moving: {
    title: "Moving in a fight",
    text:
      "(W) goes ahead and (Q) and (E) turn, or click a marked hex to go there. Under sail, going close to " +
      "the wind costs double, and straight into it takes the whole turn at the oars. An engine ignores the " +
      `wind: every hex ahead costs ${MOVE.engine}.`,
    under: "fighting",
    about: "steps",
  },
  firing: {
    title: "Firing",
    text:
      "Muskets hit more from close by, and all of them can fire if they are abeam of you, where only half " +
      "can past the bow. (1) goes for the sails or the engine, so they can't get away. (2) goes for the " +
      "crew, who give up when there are few enough left.",
    under: "fighting",
    about: "acts",
  },
  boarding: {
    title: "Boarding",
    text:
      "You are alongside, so (3) sends the crew over, and the button says how likely that is to work. If it " +
      "does, the ship is yours, with everything in it. If it doesn't, nearly half of them stay there.",
    under: "fighting",
    about: "acts",
  },
  running: {
    title: "Getting away",
    text:
      "This isn't going well. Sail to the edge of the map, point the bow off it with a move left, and (7) gets you " +
      "out, if you haven't given another order. " +
      "Lose, and the boat goes with everything in it, but not what is in the stores at home.",
    under: "fighting",
    about: "acts",
  },

  crew: {
    title: "More hands",
    text:
      "There is room aboard for more hands, who work, fight and eat. Sign them on ashore (F), for coin in " +
      "a port and for provisions at home. Some ports have somebody with a trade as well, who wants " +
      "paying every day.",
    under: "ships",
    about: "crew",
  },
  ship: {
    title: "A bigger boat",
    text:
      "A bigger boat has room for more cargo, more hands and more to fire. Queue one under Boats in " +
      "the workshop at home and change to it on the Ship page when it is done, or keep one that you " +
      `have beaten. A ${HULLS.cutter.name.toLowerCase()} wants ` +
      `${HULLS.cutter.minHands} hands before it sails properly.`,
    under: "ships",
    about: "class",
  },

  choices: {
    title: "A choice",
    text:
      "Every level from the second on lets you choose one of two things, for good. (I) opens your record, " +
      "which says what each of them does. There is no hurry: a choice waits until you make it.",
    under: "ships",
    about: "level",
  },
  engine: {
    title: "An engine",
    text:
      "(W) puts the engine ahead, half and then full, (S) slows it and stops it, and (A) and (D) steer. " +
      "The wind makes no difference, so go straight there. With nothing left to run on, the crew rows.",
    under: "ships",
    about: "helm",
  },
  fuel: {
    title: "Fuel",
    text:
      "The gauge shows how long the fuel will last at full ahead. Gather fuel on the coast or buy " +
      "coal at any port and oil at a few distant ones. Steamers fill a separate fuel hold first, " +
      "then use cargo space for the excess, burning coal before timber, which takes you half as far.",
    under: "ships",
    about: "gauge",
  },
  battery: {
    title: "The battery",
    text:
      "Light fills the battery and the engine empties it, though around noon it fills even at full " +
      "ahead. After dark it lasts about five hours, or longer at half ahead, so have somewhere to " +
      "anchor by then. It fills at anchor too.",
    under: "ships",
    about: "gauge",
  },

  claim: {
    title: "Your first island",
    text:
      `Take ${planks} planks, ${canvas} canvas and ${provisions} provisions to an island with nobody on ` +
      "it, anchor, and claim it with (C). One of the crew stays there. In the Reasonable Sea, home supplies any shortfall and the first claim brings a skiff with a local crew. A port will come over to you as " +
      "well, once you have traded there for long enough and can pay.",
    under: "islands",
  },
  holding: {
    title: "Looking after an island",
    text:
      "It eats a little every day, and wants to see you about every five days, so go ashore with (F) and " +
      "leave it provisions. (T) shows how all of them are. Forget one for long enough and it stops " +
      "being yours.",
    under: "islands",
    about: "empire",
  },
  regions: {
    title: "How you get the planet",
    text:
      `Hold ${REGION.hold} islands in a region, and you control the region. Control ${WIN.regions} of the ` +
      `${all}, and the island in the middle opens. What is under it is the last thing in your way.`,
    under: "islands",
    about: "region",
  },
  guards: {
    title: "Guards",
    text:
      "Raiders like an island with nobody on guard. Leave hands there when you go ashore (F): " +
      `${GUARD.inner} are enough near the middle of the planet, ${GUARD.middle} further out and ` +
      `${GUARD.rim} at the rim. In a fort, each counts for two.`,
    under: "islands",
    about: "empire",
  },
  unrest: {
    title: "An unhappy island",
    text:
      "One of your islands has begun to grumble. (T) says what is wrong with it: food, guards, or not " +
      "having seen you. Put that right, or raiders come next, and after them a revolt.",
    under: "islands",
    about: "empire",
  },
  comfort: {
    title: "Too many islands",
    text:
      `You can keep an eye on ${COMFORT.islands} islands, and ${COMFORT.perLevel} more for each level. ` +
      "Past that, every island that is losing stability loses it faster, and (T) says by how much. " +
      "Islands in a region with an office open don't count.",
    under: "islands",
    about: "empire",
  },
  raids: {
    title: "Raids",
    text:
      "Somebody is on their way to rob an island of yours, and (V) shows which. Be there when they land " +
      "and you fight them at sea. Otherwise it is up to whoever you left on guard.",
    under: "islands",
    about: "empire",
  },
  offices: {
    title: "A regional office",
    text:
      "You control this region, so it can have an office. Go ashore (F) on one of your islands in it and " +
      "build one. The islands there then feed each other, and do without your visits, for " +
      `${OFFICE.coin} coin a day.`,
    under: "islands",
    about: "region",
  },

  powers: {
    title: "The other powers",
    text:
      "Four powers want the planet as well, and (O) shows what each of them holds and thinks of you. " +
      "Trading in their ports helps with that. Robbing their boats doesn't.",
    under: "others",
    about: "powers",
  },
  envoys: {
    title: "Envoys and treaties",
    text:
      "Answer an envoy with (Y) or (N), or later from the powers' page (O). Turning down a demand for " +
      "coin annoys them, and ignoring it annoys them more. You can write to them from there too: gifts, " +
      "truces, pacts and wars.",
    under: "others",
    about: "envoy",
  },
  captains: {
    title: "Captains",
    text:
      "After your first local claim, go home and choose Assign route beside a spare ship to hire " +
      "a captain and crew. Use (K) to order supplies, patrols, escorts or raids. A course you set on " +
      "the chart pauses a captain’s orders until you resume them.",
    under: "others",
    about: "captains",
  },

  depths: {
    title: "Deep water",
    text:
      "Islands stand in shallows, with deep water between one group and the next and ocean toward the edge. " +
      "A skiff or a cutter is only fit for shallows, a sloop can cross deep water, and a frigate ocean. " +
      "Past the heavy line on the chart the water is too deep for your ship: it slows down and comes " +
      "apart, so turn back at the warning.",
    under: "sailing",
    about: "helm",
  },
  edge: {
    title: "The edge",
    text:
      "The sea runs off the edge here, faster the nearer you get. If a red warning comes up, anchor with " +
      "(E) or turn back at once. Over the edge, you lose the boat and everything in it.",
    under: "edge",
    about: "helm",
  },
  hazards: {
    title: "Wrong water",
    text:
      "There is something the matter with the sea near here, and the chart has it marked. Cross a standing " +
      "wave slowly, take the sails in, or stop the engine, where the old light goes round, and don't " +
      "stop in a tide engine. " +
      "What is beside one is often worth it.",
    under: "edge",
  },
  machinery: {
    title: "Old machinery",
    text:
      "It still works, if somebody feeds it. Anchor beside it, and (B) gives it what it eats. Its card " +
      "says what that is, and what comes of it.",
    under: "edge",
    about: "edge",
  },
  creatures: {
    title: "Things that live out here",
    text:
      "Nothing out here means you any harm, or has asked. The card says what it does and what it wants. " +
      "If that is food, (B) throws it some.",
    under: "edge",
    about: "edge",
  },
  landmarks: {
    title: "Places drawn in by hand",
    text:
      "Some islands have a drawing on them, in somebody else's hand. Anchor beside one and find out why. " +
      "A line in quotes on the whole chart (M) is what people say about one in that region that you " +
      "haven't found.",
    under: "edge",
    about: "drawn",
  },

  hub: {
    title: "The island in the middle",
    text:
      "It is open: take your best ship there, and any captains who sail with you, anchor, and go down with " +
      "(U). Powers that you have no pact with will send somebody to stop you. Lose or run, and it shuts " +
      "for a few days.",
    under: "middle",
    about: "hub",
  },
  machine: {
    title: "The machine",
    text:
      "You don't have to beat anybody. Get beside the machine and work on it with (0), as many times as " +
      "it takes. Every other round it pushes everybody away, so get back to it.",
    under: "middle",
    about: "acts",
  },
} as const satisfies Record<string, Lesson>;
export type LessonId = keyof typeof LESSONS;
export const LESSON_IDS = Object.keys(LESSONS) as LessonId[];

/** Whoever had a game before there were lessons has learnt what is under these. */
const EARLY: readonly HeadingId[] = ["sailing", "living"];
export const EARLY_LESSONS = LESSON_IDS.filter(
  // The sea was all one depth then.
  (id) => EARLY.includes(LESSONS[id].under) && id !== "depths",
);

export const TEACHING = {
  /** Real seconds after the game appears before the first is given, and from one being put away to the next. */
  first: 1.5,
  rest: 30,
  /** The same in a fight, which is over sooner and stands still while the player reads. */
  restInFight: 10,
  /** When some of them are due: at so many days of food, points of hull, or share of the hold, */
  due: {
    food: 2,
    /** So many seconds of fuel, or so much of the battery. */
    fuel: 150,
    charge: 0.6,
    hull: 70,
    full: 0.6,
    /** so many degrees off straight into the wind, this far from home, or this well thought of. */
    wind: 75,
    far: 2600,
    view: 25,
    /** and so far short of water too deep for the ship. */
    deep: 1100,
  },
} as const;

/** The card a lesson is on. Buttons stay plain. */
export const LESSON_CARD = {
  key: "L",
  done: "Got it",
  /** Turns them all off. They can be turned on again under Settings. */
  stop: "I'd rather find out",
  /** Said once they are off. */
  stopped: "You won't be told any more. Help has all of it, and Settings turns it on again.",
} as const;

/** The page of help, from the menu and from the title. */
export const HELP = {
  title: "Help",
  close: "Done",
  /** The box to tick, and what is said before anything has been given. */
  showAll: "Show all of it, whether or not it has come up yet",
  none: "Nothing yet. Things are explained as they come up.",
  keys: { sea: "Keys at sea", fight: "Keys in a fight" },
} as const;
