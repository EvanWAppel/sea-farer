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
    text:
      "Here, I’ll give you a push! (W) puts up more sail, (S) takes some in, and (A) and (D) steer " +
      "once you’re moving. In the Reasonable Sea the wind’s always behind you, and you can select " +
      "a ship and click where you’d like to go for half speed, or double-click for full.",
    under: "sailing",
    about: "helm",
  },
  storms: {
    title: "Storms",
    text:
      "There goes the washing! Outside the Reasonable Sea, storms follow the wind, tear sails, slow " +
      "engines, stop solar boats and sometimes break hulls. Anchor (E) in water your boat can manage " +
      "with a sound hull and you’ll be quite safe, then (X) lets you wait it out.",
    under: "weather",
    about: "helm",
  },
  cloud: {
    title: "Cloud",
    text:
      "Oh, the sun’s gone in. Your battery fills more slowly under a cloud, or runs down as it does " +
      "at night. Away from home a storm lets hardly any light through and stops a solar boat altogether.",
    under: "weather",
    about: "helm",
  },
  goal: {
    title: "What you are here for",
    text:
      "I asked about those muskets for your voyage. We’ve got timber and ore along our coast, and if you " +
      "bring salvage from a wreck or a port, we can make them in the workshop. How many islands did " +
      "you want again, or was it the whole planet?",
    under: "sailing",
  },
  wind: {
    title: "The wind",
    text:
      "See the long needle? That’s where the wind’s going, and the little red one points the way " +
      "you’re facing. Outside the Reasonable Sea, steer out of the shaded wedge so your sails can " +
      "catch it, and you’ll go fastest with it behind you.",
    under: "sailing",
    about: "helm",
  },
  anchor: {
    title: "The anchor",
    text:
      "Oh, you can stop here! Come to a halt and drop anchor (E) so you can gather things, trade or " +
      "come ashore. It comes up all by itself when you set off with (W).",
    under: "sailing",
    about: "place",
  },
  chart: {
    title: "The whole chart",
    text:
      "I put a little mark by each place you can gather things. Open the chart with (M) to see " +
      "everywhere you’ve been or heard about, and press it again to close it. The sea runs downhill " +
      "from our spring at the top of the rim to the far side, so allow a little longer coming home " +
      "and follow the red mark on the compass.",
    under: "sailing",
    about: "chart",
  },
  time: {
    title: "The long way round",
    text:
      "It’s a long way round, isn’t it? (1), (2) and (3) change how fast time goes. (Space) stops it " +
      "altogether, so you can look at the chart and give orders for as long as you like.",
    under: "sailing",
    about: "clock",
  },

  sites: {
    title: "Gathering",
    text:
      "Just anchor here and your crew will gather what they can, unless you stop them with (G). " +
      "You’re welcome to stay at home and on the calm shores you hold in the Reasonable Sea. " +
      "Elsewhere, I’d leave as soon as the place gets uneasy, before it asks for a bargain.",
    under: "living",
    about: "place",
  },
  hold: {
    title: "The hold",
    text:
      "Oh, you’ve nearly filled the boat! She’s a quarter slower when she’s full, so anchor at home " +
      "or at an island you hold and put the cargo ashore with (Q). Open your boat’s details and the × throws one overboard, " +
      "if you can spare it.",
    under: "living",
    about: "hold",
  },
  home: {
    title: "Stores and the workshop",
    text:
      "(Q) puts your cargo ashore and tops up food and fuel from our shelves. If you " +
      "come in (F) and open the workshop, the stores are at the top. Queue planks from timber and " +
      "metal from ore, then muskets for the voyage, and we’ll carry on while you’re away.",
    under: "living",
    about: "shore",
  },
  food: {
    title: "Food",
    text:
      "Have you eaten? Your crew needs feeding every day and you’re running low, so I’d try a garden, " +
      "a shoal or a port that sells provisions. Nobody starves to death, but everything takes half as " +
      "long again.",
    under: "living",
    about: "food",
  },
  ports: {
    title: "Ports",
    text:
      "Come ashore (F) and you can trade, hire hands and get the boat mended. They sell what they’ve " +
      "got plenty of quite cheaply and pay about double for what they’re short of. Once one of your " +
      "ships drops anchor here, you can look up prices and set a trade route from the chart.",
    under: "living",
    about: "shore",
  },
  damage: {
    title: "Damage",
    text:
      "We can mend your hull at home, or any port will do. Below half, slow almost to a stop and " +
      "patch it with timber (P). I’d do it before you get down to a third and the sea comes in.",
    under: "living",
    about: "hull",
  },

  boats: {
    title: "Other boats",
    text:
      "Do say hello! Use (H) alongside, or in the Reasonable Sea select your ship and click another " +
      "boat to follow and hail it. Traders buy and sell out here, and they’ll tell you about islands " +
      "for free if they know any.",
    under: "fighting",
    about: "boat",
  },
  pirates: {
    title: "Pirates",
    text:
      "There’s a pirate about, and if they think they can catch you they’ll ask for money. You can " +
      "pay or refuse and fight. I’d anchor in a harbour before they get here, since they won’t follow " +
      "you in, any more than they’ll follow you into the Reasonable Sea.",
    under: "fighting",
  },
  fight: {
    title: "A fight",
    text:
      "Oh, good, you take turns. You can sail as far as your moves allow and give one order each " +
      "turn, whichever you’d like to do first. (Space) fires everything that bears if you still have an order, then ends the turn, unless you hold fire (C).",
    under: "fighting",
    about: "acts",
  },
  moving: {
    title: "Moving in a fight",
    text:
      "Try (W) to go ahead, (Q) and (E) to turn, or click a marked hex. Under sail it costs twice as " +
      "much to go close to the wind, and the crew spends the whole turn rowing straight into it. With " +
      `an engine it’s ${MOVE.engine} per hex ahead whichever way the wind blows.`,
    under: "fighting",
    about: "steps",
  },
  firing: {
    title: "Firing",
    text:
      "I’d turn sideways and get close, so all the muskets you brought along can fire and more " +
      "will hit. Only half can fire over the bow. (1) stops them getting away by hitting sails or " +
      "engine, and (2) fires muskets at the crew and guns at the hull.",
    under: "fighting",
    about: "acts",
  },
  boarding: {
    title: "Boarding",
    text:
      "If you get this close in a fight on your voyage, you can send the crew across (3), and the " +
      "button tells you your chances. If they manage it, you get the whole ship, right down to the " +
      "last spoon. If they don’t, nearly half your people won’t come back.",
    under: "fighting",
    about: "acts",
  },
  running: {
    title: "Getting away",
    text:
      "You can come home, you know. Reach the edge of the map, point outwards and use (7) with a move " +
      "to spare before giving another order. If you lose the boat, everything aboard goes too, but " +
      "I’ve still got your things at home.",
    under: "fighting",
    about: "acts",
  },

  crew: {
    title: "More hands",
    text:
      "We’ve got people here who’ll work and fight for provisions, if you’ve room to feed them. Come " +
      "ashore (F) to hire them, or pay coin in a port. Some ports have people with a trade who’ll " +
      "want paying every day.",
    under: "ships",
    about: "crew",
  },
  ship: {
    title: "A bigger boat",
    text:
      "A bigger boat would hold more cargo, hands and guns. Queue one under Boats in our workshop and " +
      "switch on the Ship page when it’s ready, or keep one you’ve beaten. Mind you, a " +
      `${HULLS.cutter.name.toLowerCase()} needs ${HULLS.cutter.minHands} hands to sail properly.`,
    under: "ships",
    about: "class",
  },

  choices: {
    title: "A choice",
    text:
      "From level two on, you get to keep one of two things at each level. Have a look in your record " +
      "(I) to see what they do before you decide. Take your time, it’ll keep.",
    under: "ships",
    about: "level",
  },
  engine: {
    title: "An engine",
    text:
      "Oh, how handy, you can go straight there whichever way the wind blows! (W) gives you half " +
      "speed, then full, (S) slows you down and stops you, and (A) and (D) steer. If you run out, " +
      "everybody rows.",
    under: "ships",
    about: "helm",
  },
  fuel: {
    title: "Fuel",
    text:
      "That’s how long you’ve got at full speed. You can gather fuel along the shore, buy coal in any " +
      "port or oil in a few distant ones. A steamer fills the fuel hold first, then the cargo hold, " +
      "and burns coal, then bitumen, then timber, which only takes you half as far.",
    under: "ships",
    about: "gauge",
  },
  battery: {
    title: "The battery",
    text:
      "Your engine uses up the charge and sunlight puts it back, even at anchor. Around noon you can " +
      "fill up going full speed! After dark I’d look for an anchorage within about five hours, a " +
      "little longer at half speed.",
    under: "ships",
    about: "gauge",
  },

  claim: {
    title: "Your first island",
    text:
      "Anchor your flagship and press (C) to ask about taking over, though ports like you to trade first. " +
      `For an outpost you’ll need ${planks} planks, ${canvas} canvas, ${provisions} provisions and one hand. ` +
      "Here in the Reasonable Sea we’ll send what you’re short of, and each new island sends a skiff and crew.",
    under: "islands",
  },
  holding: {
    title: "Looking after an island",
    text:
      "They’d love to see you about every five days, and they do eat every day. Go ashore (F) with " +
      "provisions, and check (T) to see how everyone’s getting on. Leave them alone long enough and " +
      "they’ll go back to looking after themselves.",
    under: "islands",
    about: "empire",
  },
  regions: {
    title: "How you get the planet",
    text:
      `I counted for you! Hold ${REGION.hold} islands in a region and it’s yours, and ${WIN.regions} ` +
      `regions out of ${all} will open the island in the middle. Then there’s just whatever’s ` +
      "underneath it.",
    under: "islands",
    about: "region",
  },
  guards: {
    title: "Guards",
    text:
      "It’s lovely having visitors, but outside the Reasonable Sea raiders do take things. Leave " +
      `guards when you go ashore (F), about ${GUARD.easy} near Arcadia, ${GUARD.middling} halfway to the far side ` +
      `and ${GUARD.hard} in the hardest seas. ` +
      "In a fort each counts for two.",
    under: "islands",
    about: "empire",
  },
  unrest: {
    title: "An unhappy island",
    text:
      "Oh, somebody’s unhappy. Have a look at (T) to see if they need food, guards or just a visit. " +
      "I’d go soon, before the island revolts.",
    under: "islands",
    about: "empire",
  },
  comfort: {
    title: "Too many islands",
    text:
      `That’s a lot of people to visit! You can manage ${COMFORT.islands} islands and ` +
      `${COMFORT.perLevel} more each level, apart from regions with an office. Beyond that, unhappy ` +
      "islands lose stability faster, and (T) shows how much.",
    under: "islands",
    about: "empire",
  },
  raids: {
    title: "Raids",
    text:
      "Someone’s coming to rob you, and (V) shows where. If you’re there when they land, you can meet " +
      "them at sea. Otherwise I do hope you left somebody on guard.",
    under: "islands",
    about: "empire",
  },
  offices: {
    title: "A regional office",
    text:
      "Now you’ve got the region, why don’t you open an office? Go ashore (F) on one of your islands " +
      `here and build one. For ${OFFICE.coin} coin a day they’ll feed each other and you can visit ` +
      "when you like.",
    under: "islands",
    about: "region",
  },

  powers: {
    title: "The other powers",
    text:
      "Oh, four other people want the whole planet too! (O) shows what each power holds and how they " +
      "feel about you. They do like it when you trade at their ports, though they’d rather you didn’t " +
      "rob their boats.",
    under: "others",
    about: "powers",
  },
  envoys: {
    title: "Envoys and treaties",
    text:
      "You’ve got a visitor! Answer with (Y) or (N), or write back later from (O), where you can send " +
      "gifts, offer truces and pacts or declare war. They mind being refused money, but they mind " +
      "being ignored even more.",
    under: "others",
    about: "envoy",
  },
  captains: {
    title: "Captains",
    text:
      "I know someone who’d love a boat of their own. After your first local claim, choose Assign " +
      "route beside a spare ship at home to hire a captain and crew. (K) gives them supply, patrol, " +
      "escort or raid orders, and a course on the chart pauses those orders until you resume them.",
    under: "others",
    about: "captains",
  },

  depths: {
    title: "Deep water",
    text:
      "I’d turn back at the warning, dear, or your boat will slow down and come apart. " +
      "Either way round the rim, the first crossing takes a cutter or a skiff with an engine, " +
      "and the crossings get rougher the farther you go from Arcadia. For the ocean between the rim " +
      "and the inner seas you’ll need a frigate.",
    under: "sailing",
    about: "helm",
  },
  edge: {
    title: "The edge",
    text:
      "The sea runs right off the edge here, faster the closer you get. If you see a red warning, " +
      "anchor (E) or turn back straight away. I can’t get the boat or anything aboard back from down " +
      "there.",
    under: "edge",
    about: "helm",
  },
  hazards: {
    title: "Wrong water",
    text:
      "See that mark on the chart? I’d cross a standing wave slowly, take in sail or stop the engine " +
      "where the old light turns, and keep moving through a tide engine. There’s often something " +
      "lovely just beside it.",
    under: "edge",
  },
  machinery: {
    title: "Old machinery",
    text:
      "Isn’t it nice that it still works? Anchor beside it and feed it with (B). The card tells you " +
      "what it eats and what you’ll get back.",
    under: "edge",
    about: "edge",
  },
  creatures: {
    title: "Things that live out here",
    text:
      "Oh, look who’s come to see you! The card tells you what it does and what it wants. If it’s " +
      "hungry you can throw it something with (B).",
    under: "edge",
    about: "edge",
  },
  landmarks: {
    title: "Places drawn in by hand",
    text:
      "Somebody’s been drawing little pictures on the islands. Anchor alongside one to see what they " +
      "meant. On the whole chart (M), the words in quotes are what people say about a place in that " +
      "region you haven’t found yet.",
    under: "edge",
    about: "drawn",
  },

  hub: {
    title: "The island in the middle",
    text:
      "It’s open! Take your best ship and any captains sailing with you, anchor there and go down " +
      "with (U). Powers without a pact will send someone to stop you, and if you lose or leave it’ll " +
      "shut for a few days.",
    under: "middle",
    about: "hub",
  },
  machine: {
    title: "The machine",
    text:
      "You can do this without hurting anybody. Get beside the machine and work on it with (0) as " +
      "many times as it takes. It’ll push you away every other round, so just come back.",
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
