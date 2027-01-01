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
  edge: "The edge and other hazards",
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
    text: "Here, I’ll give you a push! (W) puts up more sail, (S) takes some in, and once you’re moving, (A) and (D) steer. Here in the Reasonable Sea the wind’s always behind you, so you can also select your ship and click where you’d like to go for half speed, or double-click for full.",
    under: "sailing",
    about: "helm",
  },
  storms: {
    title: "Storms",
    text: "There goes the washing! Outside the Reasonable Sea, a storm tears sails, slows engines, stops solar boats and can break the hull. If your hull’s sound and the water isn’t too deep for your boat, drop anchor (E) and you’ll be quite safe, and then (X) lets you wait until it’s over.",
    under: "weather",
    about: "helm",
  },
  cloud: {
    title: "Cloud",
    text: "Oh, the sun’s gone in. Under a cloud your battery fills up more slowly, or runs down, the way it does at night. Away from home, a storm lets hardly any light through, and a solar boat stops altogether.",
    under: "weather",
    about: "helm",
  },
  goal: {
    title: "What you are here for",
    text: "Now, about conquering everybody. You’ll want muskets for your voyage, so bring us timber and ore from our coast, and salvage from a wreck or a port, and we’ll make you some in the workshop. After that you just take the islands, one at a time, until you’ve got the whole planet.",
    under: "sailing",
  },
  wind: {
    title: "The wind",
    text: "See the compass? The long needle shows where the wind’s going, and the little red one shows which way you’re facing. Outside the Reasonable Sea you can’t sail into the wind, so keep the red needle out of the shaded wedge, and you’ll go fastest with the wind right behind you.",
    under: "sailing",
    about: "helm",
  },
  anchor: {
    title: "The anchor",
    text: "Oh, you can stop here! Slow right down and drop anchor (E), and then you can gather things, trade or come ashore. You needn’t haul it up again afterwards, because it comes up all by itself when you set off with (W).",
    under: "sailing",
    about: "place",
  },
  chart: {
    title: "The whole chart",
    text: "(M) opens the whole chart, and closes it again. It’s got everywhere you’ve been or heard about, and I’ve put a little mark by each place where you can gather things. The sea runs downhill from our spring to the far side, so coming home is uphill and slower, but the red mark round your compass always points to us.",
    under: "sailing",
    about: "chart",
  },
  time: {
    title: "The long way round",
    text: "It’s a long way, isn’t it? (1) is the usual speed, (2) is twice as fast and (3) is four times as fast, for when there’s nothing to look at. (Space) stops time altogether, so you can read the chart and give orders for as long as you like.",
    under: "sailing",
    about: "clock",
  },

  sites: {
    title: "Gathering",
    text: "Anchor here and your crew will start gathering, and (G) stops them or starts them again. At home, and on the calm shores you hold in the Reasonable Sea, you can stay as long as you like. Anywhere else, the card tells you when the place has noticed you, and I’d go then, before it wants to make a bargain.",
    under: "living",
    about: "place",
  },
  hold: {
    title: "The hold",
    text: "Oh, you have been busy! A full boat’s a quarter slower, so anchor at home or at an island you hold, and put your cargo ashore with (Q). If there’s something you don’t want, open your boat’s details and press the × beside it, and one goes over the side.",
    under: "living",
    about: "hold",
  },
  home: {
    title: "Stores and the workshop",
    text: "(Q) puts your cargo ashore and fills you up with food and fuel from our shelves. To make things, come in (F) and open the workshop, where the stores are at the top. Queue planks from timber and metal from ore, and then muskets for the voyage, and we’ll get on with it while you’re out.",
    under: "living",
    about: "shore",
  },
  food: {
    title: "Food",
    text: "Have you eaten? You’re running low, and your crew needs feeding every day, so look for a garden, a shoal or a port that sells provisions. Nobody will starve to death, but when they’re hungry everything takes half as long again, and they do sulk.",
    under: "living",
    about: "food",
  },
  ports: {
    title: "Ports",
    text: "Come ashore (F) and you can trade, hire hands and get the boat mended. Whatever they’ve got plenty of is cheap, and whatever they’re short of, they’ll pay about double for. Once one of your ships has anchored here, you can look up the prices and set a trade route from the chart, without coming all this way to ask.",
    under: "living",
    about: "shore",
  },
  damage: {
    title: "Damage",
    text: "Oh dear, what happened to your boat? We’ll mend the hull at home, or any port will. If you’re a long way from either and it’s below half, slow almost to a stop and patch it with timber (P), and do it before you’re down to a third, because that’s when the sea starts coming in.",
    under: "living",
    about: "hull",
  },

  boats: {
    title: "Other boats",
    text: "Do say hello! Press (H) when you’re alongside, or in the Reasonable Sea, select your ship and click another boat to follow it and hail it. Traders buy and sell out here, and if they know about any islands they’ll tell you for nothing.",
    under: "fighting",
    about: "boat",
  },
  pirates: {
    title: "Pirates",
    text: "There’s a pirate about, and if they think they can catch you, they’ll ask for money. You can pay, or you can say no and fight. If you’d rather do neither, anchor in a harbour before they reach you, or come back to the Reasonable Sea, because they won’t follow you into either.",
    under: "fighting",
  },
  fight: {
    title: "A fight",
    text: "Oh, good, you take turns. On yours you can sail as far as your moves allow and give one order, whichever you’d like to do first. (Space) ends your turn, but if you’ve still got your order, it fires everything that can reach them before it does, unless you’ve told everybody to hold fire (C).",
    under: "fighting",
    about: "acts",
  },
  moving: {
    title: "Moving in a fight",
    text: `(W) goes ahead, and (Q) and (E) turn you, or you can click a marked hex. Under sail it costs twice as much to go close to the wind, and straight into it the crew has to row, which takes the whole turn and a lot of sighing. With an engine it’s ${MOVE.engine} moves for each hex ahead, whichever way the wind blows.`,
    under: "fighting",
    about: "steps",
  },
  firing: {
    title: "Firing",
    text: "It seems a bit rude, but turn sideways to them and get close, because more of your shots will hit, and only half the muskets can fire over the bow. (1) fires at their sails or engine, so they can’t get away. (2) fires at the ship, and then muskets hit the crew and guns hit the hull.",
    under: "fighting",
    about: "acts",
  },
  boarding: {
    title: "Boarding",
    text: "When you get this close in a fight on your voyage, you can send the crew across to take their ship (3), and the button tells you your chances. If it works, you get the whole ship, right down to the last spoon. If it doesn’t, nearly half your people won’t come back, so do read the button.",
    under: "fighting",
    about: "acts",
  },
  running: {
    title: "Getting away",
    text: "You can always run away, you know, and nobody here will mind. Get to the edge of the map, point outwards and press (7), while you’ve still got a move left and haven’t given your order. If you lose the boat you lose everything in it, but I’ve still got your things at home.",
    under: "fighting",
    about: "acts",
  },

  crew: {
    title: "More hands",
    text: "There’s room for more people in your boat! At home they’ll come along for a few provisions, and in a port they’ll want coin, so come ashore (F) and ask. Some ports have people with a trade, who do more for you, but they’ll want paying every day.",
    under: "ships",
    about: "crew",
  },
  ship: {
    title: "A bigger boat",
    text: `Would you like a bigger boat? It’ll hold more cargo, more people and more guns. Queue one under Boats in our workshop and change over on the Ship page when it’s ready, or just keep one you’ve beaten, but count your crew first, because a ${HULLS.cutter.name.toLowerCase()} needs ${HULLS.cutter.minHands} hands to sail properly.`,
    under: "ships",
    about: "class",
  },

  choices: {
    title: "A choice",
    text: "You’ve earned something nice! Every level from the second on offers you two things, and you keep one of them for good. Your record (I) says what they both do, and there’s no hurry, it’ll keep.",
    under: "ships",
    about: "level",
  },
  engine: {
    title: "An engine",
    text: "Oh, how handy, you can go straight there whichever way the wind blows! (W) gives you half speed and then full, (S) slows you down and then stops you, and (A) and (D) steer. If you run out of fuel or sunshine, everybody has to row.",
    under: "ships",
    about: "helm",
  },
  fuel: {
    title: "Fuel",
    text: "That’s how long your fuel will last at full speed. You can gather it along some shores, and any port sells coal, but only a few distant ones sell oil. A steamer fills its fuel hold first and then the cargo hold, and it burns coal, then bitumen, then timber, which only takes you half as far.",
    under: "ships",
    about: "gauge",
  },
  battery: {
    title: "The battery",
    text: "The engine runs your battery down and the sun fills it up again, even while you’re at anchor. Around noon it’ll fill up with the engine at full speed! After dark it lasts about five hours, or a little longer at half speed, so find somewhere to anchor before it’s flat.",
    under: "ships",
    about: "gauge",
  },

  claim: {
    title: "Your first island",
    text: `To ask for an island, anchor your flagship there and press (C), though a port will want to trade with you for a while first. An outpost takes ${planks} planks, ${canvas} canvas, ${provisions} provisions and one hand, who stays behind to look after it. In the Reasonable Sea, we’ll send over whatever goods you’re short of from home.`,
    under: "islands",
  },
  holding: {
    title: "Looking after an island",
    text: "Every island you take has a boat of its own. Choose a port for it to trade with, and the island’s linked, so it shares its stores with your others and doesn’t need you to visit. They all eat every day, so put food ashore with (Q), and look in on them with (T).",
    under: "islands",
    about: "empire",
  },
  regions: {
    title: "How you get the planet",
    text: `I counted for you! Hold ${REGION.hold} islands in a region and the whole region’s yours, and once you’ve got ${WIN.regions} regions out of ${all}, the island in the middle opens. Then there’s just whatever’s underneath it.`,
    under: "islands",
    about: "region",
  },
  guards: {
    title: "Guards",
    text: `It’s lovely having visitors, but outside the Reasonable Sea some of them are raiders. Go ashore (F) on each island you hold and leave some guards, about ${GUARD.easy} near Arcadia, ${GUARD.middling} halfway to the far side and ${GUARD.hard} in the hardest seas. If you build a fort, each guard counts as two.`,
    under: "islands",
    about: "empire",
  },
  unrest: {
    title: "An unhappy island",
    text: "Oh, somebody’s unhappy. Press (T) and it’ll tell you which island, and whether it needs food, guards or just a visit. I’d go soon, because if it gets much worse they’ll throw you out, and then you’d have to conquer them all over again.",
    under: "islands",
    about: "empire",
  },
  comfort: {
    title: "Too many islands",
    text: `That’s a lot of islands! You can keep an eye on ${COMFORT.islands}, and ${COMFORT.perLevel} more for each level you’ve reached, and any in a region with an office don’t count. Above that, unhappy islands get unhappier faster, and (T) shows you how much.`,
    under: "islands",
    about: "empire",
  },
  raids: {
    title: "Raids",
    text: "Somebody’s on their way to rob one of your islands, and (V) shows you which. If you’re there when they land, you can fight them at sea. If you can’t get there, I do hope you left somebody on guard.",
    under: "islands",
    about: "empire",
  },
  offices: {
    title: "A regional office",
    text: `You’ve got the whole region now, so why don’t you open an office? Go ashore (F) on one of your islands here and build it. For ${OFFICE.coin} coin a day, it’ll feed and visit any of your islands here that lose their link, so you won’t have to.`,
    under: "islands",
    about: "region",
  },

  powers: {
    title: "The other powers",
    text: "Oh, it turns out four other people want the whole planet too! (O) shows what each of them holds and how they feel about you. They like you to trade at their ports, and they’d rather you didn’t rob their boats.",
    under: "others",
    about: "powers",
  },
  envoys: {
    title: "Envoys and treaties",
    text: "You’ve got a visitor! Say yes (Y) or no (N), or write back later from (O), where you can also send gifts, offer a truce or a pact, or declare war. They don’t like being refused money, but they like being ignored even less.",
    under: "others",
    about: "envoy",
  },
  captains: {
    title: "Captains",
    text: "Hire a captain in port, and there’ll be two of you conquering. (K) sends them off to patrol, escort or raid, and a market on the chart is where you give them a trade route. If you set them a course on the chart, they’ll stop what they were doing and do that, until you tell them to resume.",
    under: "others",
    about: "captains",
  },

  depths: {
    title: "Deep water",
    text: "A cutter will do for the first crossing, or a skiff with an engine, but the next ones need more. If your boat’s one step short it’ll be badly battered, and if it’s any weaker than that the sea won’t let you out at all. You can always come home along the rim, but don’t go out on the ocean without a frigate.",
    under: "sailing",
    about: "helm",
  },
  edge: {
    title: "The edge",
    text: "The sea runs right off the edge of the world here, and it pulls harder the closer you get. If you see a red warning, do what it says straight away, whether that’s anchor (E) or turn back. I can’t fetch the boat back up from down there, or anything you had in it.",
    under: "edge",
    about: "helm",
  },
  hazards: {
    title: "Wrong water",
    text: "See that mark on the chart? The water’s gone wrong there, so cross a standing wave slowly, take in sail or stop the engine where the old light turns, and keep moving through a tide engine. It’s often worth it, because there’s usually something lovely just beside it.",
    under: "edge",
  },
  machinery: {
    title: "Old machinery",
    text: "Isn’t it nice that it still works? Anchor beside it and give it something to eat (B). The card tells you what it likes, and what it’ll do for you afterwards.",
    under: "edge",
    about: "edge",
  },
  creatures: {
    title: "Things that live out here",
    text: "Oh, look who’s come to see you! The card tells you what it does and what it wants. If it’s hungry, you can throw it something (B), and then it might bring you a present.",
    under: "edge",
    about: "edge",
  },
  landmarks: {
    title: "Places drawn in by hand",
    text: "Somebody’s been drawing little pictures on the islands. Anchor beside one to find out what it’s a picture of. On the whole chart (M), the words in quotes are what people say about a place in that region that you haven’t found yet.",
    under: "edge",
    about: "drawn",
  },

  hub: {
    title: "The island in the middle",
    text: "The island in the middle’s open! Take your best ship and any captains who are sailing with you, anchor there and go down (U). Any power you haven’t got a pact with will send somebody to stop you, and if you lose or leave, it shuts for a few days.",
    under: "middle",
    about: "hub",
  },
  machine: {
    title: "The machine",
    text: "You can do this one without hurting anybody. Get beside the machine and work on it (0), as many times as it takes. It’ll push you away every other round, but I don’t think it’s cross with you, so just go back.",
    under: "middle",
    about: "acts",
  },
} as const satisfies Record<string, Lesson>;
export type LessonId = keyof typeof LESSONS;
export const LESSON_IDS = Object.keys(LESSONS) as LessonId[];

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
  stopped:
    "No more tutorial cards, then. They're all in Help, and you can turn them on again in Settings.",
} as const;

/** The page of help, from the menu and from the title. */
export const HELP = {
  title: "Help",
  close: "Done",
  /** The box to tick, and what is said before anything has been given. */
  showAll: "Show every card, even the ones that haven't come up yet",
  none: "Nothing yet. Things are explained as they come up.",
  keys: { sea: "Keys at sea", fight: "Keys in a fight" },
} as const;
