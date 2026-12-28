/**
 * Things that happen: cards with a choice, that come up by themselves (T-902). Drafts, for Evan's edit.
 * Words and numbers can be changed freely. Saves hold the name of each card that has come up, and what
 * a choice is remembered `as`: take one out or rename it, and they won't open without a migration.
 */
import type { RoleId } from "./crew";
import type { AnswerId } from "./hub";
import type { OuterRing, PowerId } from "./powers";
import type { Tale } from "./talk";

/** Where the ship can be. Each is a different sort of place, but the rim is also at sea, and so is a ship. */
export type Place =
  /** Open water, under way or not. */
  | "sea"
  /** The same, in the outer ring. */
  | "rim"
  /** The same, with a trader not far off. */
  | "ship"
  /** At anchor beside an island that is nobody's, */
  | "empty"
  /** in a port that isn't the player's, and is open to them, */
  | "port"
  /** at home, */
  | "home"
  /** or at another island the player holds. */
  | "island";

/** From `least` to `most`, both included. */
export interface Span {
  least?: number;
  most?: number;
}

/**
 * Things about the game that can be counted. `spare` are hands who could leave the ship: not those with
 * names, nor the last one aboard. `provisions` are those aboard, and `islands` don't include home. */
export type Fact =
  "day" | "hands" | "spare" | "captains" | "islands" | "coin" | "provisions" | "hull" | "rig";

/** What has to be so for something to happen. All of it at once. */
export interface When extends Partial<Record<Fact, Span>> {
  rings?: readonly OuterRing[];
  night?: boolean;
  /** Somebody with this job is aboard. The words can call them {hand}. */
  role?: RoleId;
  /** This power is still standing, and isn't at war with the player. */
  talks?: PowerId;
  /** What a power thinks of the player. */
  view?: Partial<Record<PowerId, Span>>;
  /** The player is at war with somebody. */
  war?: true;
  /** The hub is settled, with this answer or with any. */
  hub?: AnswerId | "settled";
  /**
   * The player made one of these choices in another event, by what it is remembered `as`, at least so
   * many days ago. Something that follows can only happen once, so it has no `again`.
   */
  follows?: { event: string; as: readonly string[]; days: number };
}

/**
 * Something that can happen. In its words, {ship} is what the player's ship is called, {captain} is one
 * of their captains and {hand} is whoever has the job in `role`.
 */
export interface Happening extends Tale {
  at: readonly Place[];
  when?: When;
  /** How likely it is, next to the others that could happen. 1 if left out. */
  weight?: number;
  /** Days before it can happen again, once enough others have. If left out, it only ever happens once. */
  again?: number;
}

export const EVENTS = {
  // ---- At sea, anywhere
  bottle: {
    at: ["sea"],
    again: 60,
    title: "A bottle",
    text: "There's a bottle in the water with a letter in it. It's addressed to the sea, and it asks the sea, politely, to please fucking stop.",
    choices: [
      {
        says: "Answer it, as the sea",
        costs: { coin: 2 },
        as: "answered",
        after:
          "You write that the sea has received their letter and is looking into it. You throw in two coin for the trouble. It's the nicest the sea has ever been to anybody.",
      },
      {
        says: "Keep the bottle",
        after:
          "It's a good bottle. The letter goes in the drawer with the other letters nobody's going to answer.",
        gives: { goods: { salvage: 1 } },
      },
      {
        says: "Post it again",
        after:
          "You put it back. Off it goes, bobbing along like a man who's been told to try the next window.",
      },
    ],
  },
  reply: {
    at: ["sea"],
    when: { follows: { event: "bottle", as: ["answered"], days: 5 } },
    title: "A second bottle",
    text: "Another bottle for the sea, care of you. They're thrilled anybody wrote back. They sent a list, because of course they did.",
    choices: [
      {
        says: "See to the first item",
        costs: { goods: { timber: 4 } },
        after:
          "Item one is a dock the sea ate last spring. You send most of one back. They'd been passing a hat for years in case the sea ever wrote, and now the hat is yours.",
        gives: { coin: 30 },
      },
      {
        says: "Say that the sea regrets it",
        after:
          "It never once told them sorry before. They bake it a cake. The sea can't eat cake, so you eat the whole goddamn thing on its behalf, standing at the rail, a little choked up.",
        gives: { goods: { provisions: 8 } },
      },
      {
        says: "Let it float on",
        after: "You let it go by. That's the kind of bottle that's been copied to somebody.",
      },
    ],
  },
  rain: {
    at: ["sea"],
    again: 60,
    title: "Rain",
    text: "It's raining on the boat. Just the boat. There's blue sky twenty feet off in every direction, and one of the crew is taking it personally.",
    choices: [
      {
        says: "Put out the barrels",
        after:
          "The barrels fill right up. It tastes a little like somebody else's roof, and the beans come in like they've been waiting their whole dumb lives for it.",
        gives: { goods: { provisions: 6 } },
      },
      {
        says: "Go where it goes",
        after:
          "It rains on every rock for miles, one at a time, like a dog doing fence posts. You mark them as they get wet.",
        gives: { charts: true },
        or: {
          chance: 0.3,
          after:
            "Turns out it was the scout for something a lot bigger. The something a lot bigger shows up. Shit.",
          gives: { rig: -22 },
        },
      },
      {
        says: "Sail out from under it",
        after:
          "It takes a while to notice you're gone. Then it comes hustling after you, acting like it was headed that way anyhow.",
      },
    ],
  },
  vote: {
    at: ["sea"],
    when: { hands: { least: 4 }, spare: { least: 1 } },
    again: 60,
    title: "A vote",
    text: "The crew took a vote. It was close. Nobody will say what the hell the question was.",
    choices: [
      {
        says: "Ask for a recount",
        costs: { goods: { provisions: 4 } },
        after:
          "It takes all night and most of the biscuits. Same result, but now they have it in writing, on some damn good canvas.",
        gives: { goods: { canvas: 4 } },
      },
      {
        says: "Vote as well",
        after:
          "That settles it. Somebody hands you a hat with money in it, and three of them won't look you in the eye.",
        gives: { coin: 15 },
        or: {
          chance: 0.25,
          after:
            "Now it's a tie. One of them says he can't live like this, and at the next rock he quits living like this and gets off.",
          gives: { hands: -1 },
        },
      },
      {
        says: "Abide by it",
        after:
          "You say you'll abide by it. There's a cheer. Part of that cheer sounds scared shitless.",
      },
    ],
  },
  fish: {
    at: ["sea"],
    when: { talks: "bureau" },
    again: 60,
    title: "One fish",
    text: "One fish in the whole goddamn net. It's wearing a brass tag with a number, and the words “If found, please return”.",
    choices: [
      {
        says: "Eat it",
        as: "eaten",
        after:
          "Quiet supper. Somebody asks what the number was, and nobody will say. He tasted fine. He tasted like a guy with a job.",
        gives: { goods: { provisions: 5 } },
      },
      {
        says: "Keep the tag",
        as: "kept",
        after:
          "You let it go without its number. It swims one way, then the other way, then asks a rock. Poor little bastard.",
        gives: { goods: { metal: 1 } },
      },
      {
        says: "Return it",
        after:
          "You put it back. It hangs around next to the boat for a while, waiting on a receipt.",
      },
    ],
  },
  census: {
    at: ["sea", "port"],
    when: { talks: "bureau", follows: { event: "fish", as: ["eaten", "kept"], days: 4 } },
    title: "The fish count",
    text: "The Bureau has counted the fish, and is one short. The man with the list regards you for exactly as long as is polite. Then he proceeds to the next line.",
    choices: [
      {
        says: "Offer to be counted instead",
        after:
          "You are entered as a fish. There is an allowance, payable in advance. The crew thinks this is the funniest thing that has ever fucking happened.",
        gives: { coin: 28 },
        or: {
          chance: 0.4,
          after: "You are entered as a fish. Fish, it emerges, owe two years of dues.",
          gives: { coin: -16 },
        },
      },
      {
        says: "Pay for the fish",
        costs: { coin: 6 },
        after:
          "He had it down as beyond price, and is moved to learn that it was six coin. You are mentioned in a footnote.",
        gives: { view: { bureau: 3 } },
      },
      {
        says: "Look at the sky",
        after:
          "He looks at it too. After a while he writes something down, and it isn't you. Everybody starts breathing again.",
      },
    ],
  },
  form: {
    at: ["sea"],
    when: { talks: "bureau" },
    again: 60,
    title: "A form",
    text: "Nobody saw it come aboard. The form requires your name, your reason, and your reason for that.",
    choices: [
      {
        says: "Fill it in",
        after:
          "It takes you all evening. By morning it has gone, and there is a stamp on the mast to certify that the mast is in order.",
        gives: { view: { bureau: 2 } },
      },
      {
        says: "Fill it in as somebody else",
        as: "alias",
        after:
          "You put down that you're a Mr. Pellet, and that your reason is none of their damn business. The next mail brings a small refund for him.",
        gives: { coin: 8 },
      },
      {
        says: "Do the accounts on the back",
        after: "You do the accounts on the back. It's the better side.",
      },
    ],
  },
  alias: {
    at: ["ship"],
    when: { follows: { event: "form", as: ["alias"], days: 4 } },
    title: "Mr. Pellet",
    text: "The boat up ahead is looking for a Mr. Pellet, and the description they've got is you, right down to the hat. They say it's about the money.",
    choices: [
      {
        says: "Be Mr. Pellet",
        after:
          "Turns out Pellet was owed. They hand it over, and say they just wish he'd write more. You promise he'll write more.",
        gives: { coin: 45 },
        or: {
          chance: 0.45,
          after:
            "Turns out Pellet was a deadbeat. They were told to expect somebody taller, and they charge you for that too, the pricks.",
          gives: { coin: -28 },
        },
      },
      {
        says: "Say that he was lost at sea",
        costs: { goods: { provisions: 3 } },
        after:
          "So now there has to be a service. You say a few words about Pellet, who never existed, and halfway through you're crying like an idiot and you mean all of it. They pass a hat.",
        gives: { coin: 17 },
      },
      {
        says: "Point at the horizon",
        after:
          "They thank you and head for it. You've sent a lot of people to the horizon over the years, and not one of them ever came back to bitch about it.",
      },
    ],
  },
  watch: {
    at: ["sea"],
    when: { night: true },
    again: 60,
    title: "The night watch",
    text: "Somebody on the night watch has been signaling a light on the horizon for an hour, for the company. Now it wants to know who's in charge here. Good fucking question.",
    choices: [
      {
        says: "Say that you are",
        as: "charge",
        after:
          "Long pause. Then it sends congratulations, and a list of the local rocks, by name. Some of the names are pretty.",
        gives: { charts: true },
        or: {
          chance: 0.35,
          as: "charge",
          after: "Long pause. Then it sends congratulations, and a bill for the light.",
          gives: { coin: -14 },
        },
      },
      {
        says: "Say that it is",
        costs: { goods: { glow: 1 } },
        after:
          "Nothing, for a long time. Then right before dawn something gets lowered down next to the boat, wrapped, with a card. Nobody had ever told it that before.",
        gives: { goods: { glow: 2 } },
      },
      {
        says: "Put the lamp out",
        after:
          "You put the lamp out. A second later the horizon puts its lamp out too. Well, shit.",
      },
    ],
  },
  list: {
    at: ["sea"],
    when: { follows: { event: "watch", as: ["charge"], days: 4 } },
    title: "Whoever is in charge",
    text: "A rowboat has come alongside with a lamp in it, and nobody rowing. It understands that you are in charge. There are some things to sign for.",
    choices: [
      {
        says: "Sign for all of it",
        after:
          "It's only the stars, and a few of the bigger rocks. You sign for the goddamn stars. There's a little something for your trouble.",
        gives: { goods: { glow: 3 } },
        or: {
          chance: 0.35,
          after:
            "The last item is yours to keep. It's been trying to unload the thing for years, and you just put your name to it.",
          gives: { trade: "engine" },
        },
      },
      {
        says: "Say that you only meant the boat",
        costs: { goods: { provisions: 5 } },
        after:
          "It figured you looked young for it. It stays to supper, takes the stars back, and forgets its lamp. Good company, for a boat with nobody in it.",
        gives: { goods: { glow: 2 } },
      },
      {
        says: "Lie down until it goes",
        after:
          "You all lie flat on the deck like kids hiding from the landlord. After a while it says good night, to each of you, by name.",
      },
    ],
  },
  biscuit: {
    at: ["sea"],
    when: { provisions: { least: 1, most: 2 } },
    weight: 3,
    again: 40,
    title: "The last biscuit",
    text: "There's one biscuit left. The crew made it captain, so nobody can eat it.",
    choices: [
      {
        says: "Fish with it",
        after: "The captain goes down with the line. He is avenged several times, and fried.",
        gives: { goods: { provisions: 8 } },
        or: { chance: 0.35, after: "Something takes the biscuit, salutes, and fucks off." },
      },
      {
        says: "Relieve it of its command",
        promised: true,
        after:
          "You split it up. Everybody gets a crumb and a minute to think. It ran a tight ship, for a biscuit.",
        gives: { goods: { provisions: 2 } },
      },
      {
        says: "Salute",
        after:
          "You salute. You've served under worse. You've served under assholes who went soft in weather a lot drier than this.",
      },
    ],
  },
  patches: {
    at: ["sea"],
    when: { rig: { most: 60 } },
    weight: 2,
    again: 40,
    title: "Patches",
    text: "There's more patch in the sails than sail. The patches want to know what that makes them.",
    choices: [
      {
        says: "Say that they are the sails",
        after:
          "They take it really well. The rest of the canvas is the patches now, and it's pulling its goddamn weight for once.",
        gives: { rig: 14 },
      },
      {
        says: "Bring in some new canvas",
        costs: { goods: { canvas: 2 } },
        promised: true,
        after:
          "They work side by side. Nobody brings up who was here first. People could learn something.",
        gives: { rig: 50 },
      },
      {
        says: "Say that it is a good question",
        after: "You say that's a hell of a question. Then you go below, and stay there.",
      },
    ],
  },
  stew: {
    at: ["sea"],
    when: { role: "cook" },
    weight: 2,
    again: 60,
    title: "The stew",
    text: "{hand} has had the same stew going since coming aboard, and nobody has ever seen the bottom of the pot. Tonight something knocked on it. From below.",
    choices: [
      {
        says: "Let it out",
        after:
          "It climbs out, nods to {hand}, and goes over the side without a word. Where it was sitting there's a shitload of silverware.",
        gives: { goods: { salvage: 3 } },
        or: {
          chance: 0.35,
          after:
            "It had been holding the pot up. The stew goes through the deck, and then the next deck. That stew does not give a fuck about decks.",
          gives: { hull: -18 },
        },
      },
      {
        says: "Feed it",
        costs: { goods: { provisions: 3 } },
        after:
          "It settles down. In the morning there's more stew than there was. Nobody asks, and everybody has seconds.",
        gives: { goods: { provisions: 10 } },
      },
      {
        says: "Have something cold",
        after:
          "You have something cold. The knocking goes on till about ten, and by the end it just sounds hurt.",
      },
    ],
  },
  interest: {
    at: ["sea", "home"],
    when: { coin: { least: 120 } },
    title: "Interest",
    text: "You left your money alone in the dark for so long that some of it hooked up. There's a little more than there was.",
    choices: [
      {
        says: "Break it up",
        after: "You break it up. There are twelve new ones, and they won't say whose they are.",
        gives: { coin: 12 },
      },
      {
        says: "Leave it to it",
        as: "left",
        after: "You close the lid, nice and quiet. Good for them.",
      },
      {
        says: "Count it again",
        after:
          "You count it again, out loud, with the lid off, like somebody's dad. It comes to what it always did.",
      },
    ],
  },
  bank: {
    at: ["port", "home"],
    when: { follows: { event: "interest", as: ["left"], days: 12 } },
    title: "Your money",
    text: "The money you left alone has opened a bank. It would be pleased to see you, by appointment.",
    choices: [
      {
        says: "Make an appointment",
        after:
          "It's done well for itself. It slips you a little something toward a better purse, and doesn't make a big thing of it.",
        gives: { coin: 48 },
        or: {
          chance: 0.35,
          after:
            "It has reviewed your account, and is concerned. It will be retaining a portion until you are older.",
          gives: { coin: -20 },
        },
      },
      {
        says: "Ask for a loan",
        promised: true,
        after:
          "You borrow your own money, at four percent. You are asked to sign at both ends. Somebody in this deal is getting screwed, and it's a short list.",
        gives: { coin: 24 },
      },
      {
        says: "Wave through the window",
        after: "It sees you, and holds up one finger. It's with a customer, the little shit.",
      },
    ],
  },

  // ---- At sea, farther out
  lastweek: {
    at: ["sea"],
    when: { rings: ["middle", "rim"] },
    again: 60,
    title: "Last week",
    text: "The water up ahead is last week's. You can see yourselves out there, coming the other way, looking like crap.",
    choices: [
      {
        says: "Sail through it",
        after:
          "It's calmer than you remember. You come out the far side wearing last week's sails, from back when they were good sails.",
        gives: { rig: 40 },
        or: {
          chance: 0.3,
          after:
            "You come out with last week's dents on top of this week's dents. Should have left last week the hell alone.",
          gives: { hull: -14 },
        },
      },
      {
        says: "Throw them some timber",
        costs: { goods: { timber: 2 } },
        after:
          "You heave it back as far as you can. A second later there it is at the bottom of the hold, where it's been all week, with something growing on it that shines. One of the crew thinks this through, and has to lie down.",
        gives: { goods: { timber: 2, glow: 1 } },
      },
      {
        says: "Shout a warning",
        after:
          "They wave. You remember waving. You remember thinking, what the hell are those idiots yelling about?",
      },
    ],
  },
  chair: {
    at: ["sea"],
    when: { rings: ["middle", "rim"] },
    again: 60,
    title: "A chair",
    text: "There's a dining chair standing on the water, bolt upright, like it's waiting on a date. A rope goes down from each leg. All four are tight.",
    choices: [
      {
        says: "Pull on one",
        after:
          "Up come some spoons, a gravy boat, and a smell of soup. Whatever's on the other end lets go, very politely.",
        gives: { goods: { salvage: 3 } },
        or: {
          chance: 0.3,
          after: "Something pulls back, to show you how it's fucking done.",
          gives: { hull: -18 },
        },
      },
      {
        says: "Leave some supper on the seat",
        costs: { goods: { provisions: 2 } },
        as: "supper",
        after:
          "The next time anybody looks, the plate is clean and the chair's been pushed in. Somebody down there was raised right.",
      },
      {
        says: "Go around",
        after: "You go around. Nobody ever wants to be the first one to sit down.",
      },
    ],
  },
  dinner: {
    at: ["sea"],
    when: {
      spare: { least: 1 },
      rings: ["middle", "rim"],
      follows: { event: "chair", as: ["supper"], days: 5 },
    },
    title: "Eight chairs",
    text: "The chair's back, and it brought seven friends. No table yet. One of the places has a card with your name on it, spelled right, which is worse.",
    choices: [
      {
        says: "Sit down",
        after:
          "Nobody else shows. It's eleven courses of the same damn thing, and you go home with the leftovers.",
        gives: { goods: { provisions: 14, glow: 1 } },
        or: {
          chance: 0.3,
          after:
            "Everybody has to say a little something about themselves. One of yours is too good at it, and gets kept.",
          gives: { hands: -1 },
        },
      },
      {
        says: "Send your apologies, and a present",
        costs: { goods: { provisions: 4 } },
        after:
          "No hard feelings. Later a package comes up with a slice of everything, and three spoons you didn't know you were missing.",
        gives: { goods: { salvage: 3 } },
      },
      {
        says: "Go past, quietly",
        after:
          "Eight chairs turn a little as you go by, so as not to have their backs to you. That's just manners. It's also fucking horrible.",
      },
    ],
  },
  arrow: {
    at: ["sea"],
    when: { rings: ["middle", "rim"] },
    again: 60,
    title: "This way",
    text: "A row of lights just came on under the boat, one after another, as far out as you can see. The closest one is an arrow.",
    choices: [
      {
        says: "Follow it",
        after:
          "It goes to a hatch. The hatch is shut, but people have been leaving things next to it for years, the way people do with a door.",
        gives: { goods: { salvage: 3 } },
        or: {
          chance: 0.35,
          after:
            "It's an arrow for something a lot wider than you, and the something is right on time.",
          gives: { hull: -22 },
        },
      },
      {
        says: "Turn it around",
        costs: { goods: { timber: 2 } },
        after:
          "You lean on it with a pole till it points the other way. Way out there something huge slows down, thinks, says the hell with it, and puts down what it was carrying.",
        gives: { goods: { metal: 2 } },
      },
      {
        says: "Keep to the right",
        after:
          "What comes by on your left takes a long time coming by. It thanks you, with a horn you can feel in your ass.",
      },
    ],
  },
  bucket: {
    at: ["rim"],
    again: 60,
    title: "A bucket",
    text: "A bucket came up over the edge on a rope, and somebody has let it out across the water as far as you. The rope goes back the way it came.",
    choices: [
      {
        says: "Put something in it",
        costs: { goods: { provisions: 4 } },
        as: "filled",
        after:
          "It gets hauled in, hand over hand, for most of the afternoon. Then it comes back full of whatever the hell they've got too much of down there.",
        gives: { goods: { glow: 2 } },
      },
      {
        says: "Take what is in it",
        after: "There was something in the bottom. It was probably a sample. Oh well.",
        gives: { goods: { salvage: 4 } },
        or: {
          chance: 0.35,
          after: "There's a note in the bottom that says “Please don't”. The rope goes tight.",
          gives: { rig: -22 },
        },
      },
      {
        says: "Let it go home",
        after: "Off it goes, bumping along the top of the water like a dog that's been told.",
      },
    ],
  },
  below: {
    at: ["rim"],
    when: { spare: { least: 1 }, follows: { event: "bucket", as: ["filled"], days: 4 } },
    title: "From below",
    text: "The bucket's back, with a letter. They want to know what it's like up here, and if it's true about the sky.",
    choices: [
      {
        says: "Send them some of it",
        costs: { goods: { canvas: 3 } },
        after:
          "You send the bluest piece of sail you've got. They send back some of their sky, which is mostly lamps. Everybody thinks they got the better end of it.",
        gives: { goods: { glow: 3 } },
      },
      {
        says: "Ask what is down there",
        after:
          "They send a drawing of the disc from underneath, with everything marked that sticks through. That is a lot of shit sticking through.",
        gives: { charts: true },
        or: {
          chance: 0.25,
          after:
            "The answer is nine pages long, and beautiful, the son of a bitch. One of the crew finishes it first, folds it, and goes to see.",
          gives: { hands: -1 },
        },
      },
      {
        says: "Say that it is much the same",
        after:
          "You write that it's about the same. It isn't. It seemed like the kind thing to say.",
      },
    ],
  },
  painter: {
    at: ["rim"],
    again: 80,
    title: "Views of the edge",
    text: "There's a woman anchored out here painting the edge, for people who can't make the trip. She's sold every one of them but one, and that one is of you.",
    choices: [
      {
        says: "Buy it",
        costs: { coin: 12 },
        after:
          "It's you, from behind, as of tomorrow. Your ass looks fine. The rocks are really well done.",
        gives: { charts: true },
      },
      {
        says: "Sit for another",
        costs: { goods: { provisions: 6 } },
        after:
          "It takes two days, and she tells you not to look around. She sells it wet, to somebody standing behind you, and you get half. You never do see who.",
        gives: { coin: 28 },
      },
      {
        says: "Say that it isn't like you",
        after: "She looks at you, then at the picture, and says she can wait.",
      },
    ],
  },
  star: {
    at: ["rim"],
    when: { night: true, talks: "attendants" },
    weight: 2,
    again: 80,
    title: "A loose star",
    text: "One of the stars has come loose. It's hanging a lot lower than the others, on what looks like string. String, that's what's been holding all that shit up.",
    choices: [
      {
        says: "Cut it down",
        after:
          "It's warm, and about the size of a loaf of bread. The string goes back up pretty fast.",
        gives: { goods: { glow: 3 } },
        or: {
          chance: 0.35,
          after: "There was a lot more string than you figured, and there was other stuff on it.",
          gives: { rig: -25 },
        },
      },
      {
        says: "Tie it back up",
        costs: { goods: { fibre: 4 } },
        after:
          "Somebody up there takes in the slack. It is in the Attendants' minutes by morning, and you are underlined.",
        gives: { view: { attendants: 5 } },
      },
      {
        says: "Steer by it",
        after: "It's a little off, and so are you, and between the two of you it comes out right.",
      },
    ],
  },

  // ---- Near a ship
  namesake: {
    at: ["ship"],
    weight: 2,
    again: 80,
    title: "The other one",
    text: "The boat over there was the {ship} before you were. You can still read it under the new paint. They just noticed yours, and it got real quiet.",
    choices: [
      {
        says: "Flip a coin for it",
        after:
          "You win. They're good about it, better than you'd have been, and they pay you for the paint.",
        gives: { coin: 24 },
        or: {
          chance: 0.5,
          after: "You lose. They say you can go on using it weekends, for a fee. Fuckers.",
          gives: { coin: -10 },
        },
      },
      {
        says: "Paint each other out",
        costs: { goods: { canvas: 1 } },
        after:
          "You do half of theirs, and they do half of yours. It's good paint, and nobody stops at the name.",
        gives: { hull: 16, rig: 12 },
      },
      {
        says: "Pretend that you can't read",
        after: "So do they. It's a hell of a nice afternoon.",
      },
    ],
  },
  receipt: {
    at: ["ship"],
    when: { follows: { event: "auction", as: ["bought"], days: 4 } },
    title: "Two receipts",
    text: "The couple on the next boat have a receipt for yours. It's older than your receipt, and the handwriting's better. Son of a bitch.",
    choices: [
      {
        says: "Buy it from them",
        costs: { coin: 12 },
        after:
          "Now you own it twice. They hand over what they'd bought to go in it. She pats the rail on her way off, and you feel like shit.",
        gives: { goods: { planks: 2, canvas: 3 } },
      },
      {
        says: "Compare the two",
        after: "Yours has a stamp. They pay you to look after it for them till they retire.",
        gives: { coin: 28 },
        or: {
          chance: 0.45,
          after: "Theirs has two stamps. They're really nice about the rent.",
          gives: { coin: -14 },
        },
      },
      {
        says: "Wave",
        after: "They wave back. They stick around a while, talking about where the beds would go.",
      },
    ],
  },

  // ---- At anchor, by an island that is nobody's
  hermit: {
    at: ["empty"],
    again: 80,
    title: "One inhabitant",
    text: "He came out to this island to get the hell away from somebody. He's got a feeling it was you.",
    choices: [
      {
        says: "Say that you are sorry",
        costs: { goods: { provisions: 4 } },
        after:
          "He's had a comeback ready for eleven years, and it doesn't fit. He stands there holding it. Then he helps you load some timber.",
        gives: { goods: { timber: 7 } },
      },
      {
        says: "Offer him a berth",
        after:
          "He thinks it over, and gets his hat. He takes a good look at the rest of you, and says nobody will ever look for him here.",
        gives: { hands: 1 },
        or: {
          chance: 0.25,
          after:
            "He's thrilled. That night he gets the hell away from you again, and so does some of the food.",
          gives: { goods: { provisions: -6 } },
        },
      },
      {
        says: "Say that it was somebody else",
        after: "He's relieved. Then he's a little hurt.",
      },
    ],
  },
  flag: {
    at: ["empty"],
    again: 80,
    title: "A flag",
    text: "Somebody stuck a flag here and left. It says the island belongs to the bearer. It isn't a heavy flag.",
    choices: [
      {
        says: "Bear it",
        as: "bearer",
        after:
          "It doesn't feel any different. A crab walks you down to the water, and stands there till you're gone.",
        gives: { goods: { canvas: 2 } },
      },
      {
        says: "Dig under it",
        after:
          "There's a tin with the deeds to nine other islands, every damn one of them underwater, and some coin for when they come up.",
        gives: { coin: 20 },
        or: {
          chance: 0.35,
          after: "There's another flag under it. It says that digging is extra.",
          gives: { coin: -12 },
        },
      },
      {
        says: "Salute it",
        after: "It hangs there, dead still. The second you turn your back, it doesn't.",
      },
    ],
  },
  bearer: {
    at: ["sea", "port"],
    when: { follows: { event: "flag", as: ["bearer"], days: 5 } },
    title: "The bearer",
    text: "A man has rowed a long way with a folder. He is looking for the bearer of an island. It is in regard to the upkeep.",
    choices: [
      {
        says: "Say that you are",
        after:
          "There is rent as well as upkeep, and it has accrued. He counts it out for you, and you try to look like this kind of shit happens all the time.",
        gives: { coin: 38 },
        or: {
          chance: 0.45,
          after: "The upkeep exceeds the rent. It is mostly crab.",
          gives: { coin: -18 },
        },
      },
      {
        says: "Hand him the flag",
        costs: { goods: { canvas: 1 } },
        after: "He's the bearer now. He goes white as milk, and pays you to have never met him.",
        gives: { coin: 16 },
      },
      {
        says: "Say that you only sail here",
        after: "He writes down that the sea is occupied. Nobody says a damn word.",
      },
    ],
  },
  label: {
    at: ["empty", "port"],
    when: { talks: "salvage" },
    again: 80,
    title: "A label",
    text: "A man from the Company has tied a label to your bow. It reads “Unattended”. You are standing right fucking next to it.",
    choices: [
      {
        says: "Tie one to him",
        after:
          "He reads it, and then he reads the back. He sits down to wait for somebody to come collect him. By evening he's rowing, and he's not bad.",
        gives: { hands: 1 },
        or: {
          chance: 0.3,
          after: "He is collected, by eleven people and a ledger.",
          gives: { view: { salvage: -2 } },
        },
      },
      {
        says: "Buy the label",
        costs: { coin: 6 },
        after: "You tie it to a buoy a little farther on, and then to what was under the buoy.",
        gives: { goods: { salvage: 2 } },
      },
      {
        says: "Attend to something",
        after:
          "You attend to something, where he can see you do it. He hangs around a while, in case you stop.",
      },
    ],
  },

  // ---- In port
  dues: {
    at: ["port"],
    again: 60,
    title: "Harbour dues",
    text: "The harbourmaster requires the dues for the time you have been here. He also requires them for the time you are about to be.",
    choices: [
      {
        says: "Pay both",
        costs: { coin: 8 },
        after:
          "Nobody has ever made him look for the second stamp before. It takes four of them to find it, and one of them hugs you.",
        gives: { goodwill: 13 },
      },
      {
        says: "Say that a boat at anchor isn't anywhere",
        after:
          "He considers it. If that is so, people have been overcharged for years, and he refunds you some of it. You get the hell out before he considers it again.",
        gives: { coin: 20 },
        or: {
          chance: 0.4,
          after: "He considers it, and charges you for how long that took.",
          gives: { coin: -8, goodwill: -3 },
        },
      },
      {
        says: "Look for your purse",
        after:
          "You pat yourself down for your purse until it's somebody else's shift. It's an art, and you're a goddamn artist.",
      },
    ],
  },
  auction: {
    at: ["port"],
    again: 80,
    title: "Going, going",
    text: "The guy at the next table is selling your boat. He's describing it beautifully, the bastard. The bidding is up to nine coin.",
    choices: [
      {
        says: "Bid ten",
        costs: { coin: 10 },
        as: "bought",
        after:
          "Sold, to you. He's so happy that he throws in some chain, and shows you where the exits are.",
        gives: { goods: { metal: 2 } },
      },
      {
        says: "Ask what else he has",
        after:
          "He's got the lamp out of your cabin, and another one that was never yours. You get both, and you never saw him.",
        gives: { goods: { salvage: 2 } },
        or: {
          chance: 0.35,
          after: "He just let your purse go, for a lot less than was in it.",
          gives: { coin: -12 },
        },
      },
      {
        says: "Finish your soup",
        after: "You finish your soup. It's good soup. The boat goes for more than you paid.",
      },
    ],
  },
  wall: {
    at: ["port"],
    title: "A collection",
    text: "The port is collecting for a sea wall. It is to go all the way around, and keep the sea in.",
    choices: [
      {
        says: "Give them some ore for it",
        costs: { goods: { ore: 3 } },
        as: "gave",
        after:
          "They set it down where the wall is going to be. For now it's the wall. People bring their kids.",
        gives: { goodwill: 16 },
      },
      {
        says: "Sell them some",
        costs: { goods: { ore: 3 } },
        promised: true,
        after:
          "They pay what it would cost if it was the only ore in town. It's the only ore in town. You feel bad about it for about as long as it takes to count.",
        gives: { coin: 24 },
      },
      {
        says: "Wish them luck",
        after:
          "They say people have given them a shitload of luck already, and there's nowhere to put it.",
      },
    ],
  },
  ribbon: {
    at: ["port"],
    when: { follows: { event: "wall", as: ["gave"], days: 8 } },
    title: "The sea wall",
    text: "The sea wall is finished, and they're taking it around to show everybody who chipped in. It's four feet long. Two guys carry it.",
    choices: [
      {
        says: "Make a speech",
        after:
          "You kill it up there. People are weeping. The sea is asked to stand a little farther back.",
        gives: { goodwill: 14 },
        or: {
          chance: 0.3,
          after:
            "You go on for a while. You go on for a long goddamn while. By the end it's just you and the sea.",
          gives: { goodwill: -6 },
        },
      },
      {
        says: "Cut the ribbon",
        after: "There's a hell of a lot more ribbon than wall. They tell you to keep it.",
        gives: { goods: { canvas: 2 } },
      },
      {
        says: "Admire it",
        after:
          "They set it down so you can get a good look. And while you're looking, damned if it doesn't hold.",
      },
    ],
  },
  insurance: {
    at: ["port"],
    title: "The insurance",
    text: "There is a man here from the insurance. You do not have any insurance. He has come to inform you that it has paid.",
    choices: [
      {
        says: "Take the money",
        after:
          "He asks that you be more careful in future. You say you were being careful, and he writes down that this is how it usually happens.",
        gives: { coin: 24 },
        or: {
          chance: 0.4,
          after: "It has paid him. You owe him for the trip.",
          gives: { coin: -12 },
        },
      },
      {
        says: "Take out some more",
        costs: { coin: 8 },
        as: "insured",
        after:
          "You are now covered for anything that has already happened, and for one thing that hasn't.",
      },
      {
        says: "Say that you weren't there",
        after: "He goes back over the policy, and finds that nobody was.",
      },
    ],
  },
  claim: {
    at: ["sea", "port"],
    when: { follows: { event: "insurance", as: ["insured"], days: 6 } },
    title: "A claim",
    text: "The insurance is obliged to pay you for something by the end of the week. Enclosed is a list of what may have happened to you. Please select one.",
    choices: [
      {
        says: "The small fire",
        after:
          "You tell them about the fire. By the end you can smell it. You miss those curtains, and you never had any fucking curtains.",
        gives: { coin: 24 },
      },
      {
        says: "The whale",
        after:
          "By the time you're done everybody's bawling, and somebody has gone to get the money.",
        gives: { coin: 50 },
        or: {
          chance: 0.4,
          after:
            "They are very thorough. There has to have been a whale, and it is booked for four o'clock.",
          gives: { hull: -25 },
        },
      },
      {
        says: "Nothing",
        after: "You say that nothing happened. They put down that you are in shock.",
      },
    ],
  },

  // ---- At home
  post: {
    at: ["home"],
    again: 60,
    title: "The mail",
    text: "There's mail waiting for you at home. Somebody already opened it, read it and answered it. The answers are a lot fairer than yours would have been.",
    choices: [
      {
        says: "Send them",
        after: "Word gets around that you've mellowed. You haven't mellowed for shit.",
        gives: { view: { all: 1 } },
        or: {
          chance: 0.3,
          after: "One of them was marked “Draft”. It went to everybody, and it was honest as hell.",
          gives: { view: { all: -1 } },
        },
      },
      {
        says: "Find out who wrote them",
        costs: { goods: { provisions: 3 } },
        after:
          "She's been living behind the stores since spring. She can spell and she can row, which is two more things than most of these guys.",
        gives: { hands: 1 },
      },
      {
        says: "Put it all back",
        after:
          "You put it all back. Then you go out, and knock, and come in again like somebody with a clean conscience.",
      },
    ],
  },
  cloth: {
    at: ["home"],
    again: 60,
    title: "From the workshop",
    text: "The workshop made something while you were gone. Nobody ordered it. They put it on the good table, under a cloth, and now they're all standing around with their hands in their pockets.",
    choices: [
      {
        says: "Take off the cloth",
        after:
          "It's beautiful work. Nobody can say what the hell it is, but it comes apart into several things that have names.",
        gives: { goods: { salvage: 3 } },
        or: {
          chance: 0.25,
          after: "It sees you. It's been dying to go somewhere. Well, fuck.",
          gives: { trade: "engine" },
        },
      },
      {
        says: "Ask for another",
        costs: { goods: { ore: 4 } },
        after:
          "There's some banging. The second one is nothing like the first one. They make a third, to explain the difference, and that's the one you can have.",
        gives: { goods: { metal: 3 } },
      },
      {
        says: "Say that it is just what you wanted",
        after: "Nobody in the workshop goes home on time for a week. They're so goddamn happy.",
      },
    ],
  },

  // ---- On an island of the player's
  delegation: {
    at: ["island"],
    weight: 2,
    again: 60,
    title: "A word",
    text: "The island wants a word with you. It sent the one guy who didn't step back fast enough.",
    choices: [
      {
        says: "Promise it something",
        as: "promised",
        after: "He writes it down, and he writes down the date. He underlines the date. Oh, boy.",
        gives: { stability: 6 },
      },
      {
        says: "Give it something now",
        costs: { goods: { provisions: 5 } },
        after:
          "There's a supper, and then there's a speech about the supper. Nobody can remember what the hell the word was.",
        gives: { stability: 14 },
      },
      {
        says: "Hear him out",
        after:
          "He didn't prepare anything. He tells you about his knee for a while, and goes back and says you were really good about it.",
      },
    ],
  },
  something: {
    at: ["island"],
    when: { follows: { event: "delegation", as: ["promised"], days: 6 } },
    title: "The something",
    text: "Word of the something you promised has gotten around. They built a place to put it here, with a little fence. It's the little fence that gets you.",
    choices: [
      {
        says: "Give them an anchor",
        costs: { goods: { metal: 2 } },
        after:
          "It's the best something they've ever had. On holidays they lower it a few feet and haul it back up, and people take their hats off.",
        gives: { stability: 22 },
      },
      {
        says: "Unveil the place itself",
        after:
          "You yank a sheet off of nothing at all. Dead silence. Then the whole island goes apeshit. You can see it from every side.",
        gives: { stability: 14 },
        or: {
          chance: 0.4,
          after: "You yank a sheet off of nothing at all. They'd been hoping for a bigger one.",
          gives: { stability: -8 },
        },
      },
      {
        says: "Say that it is being engraved",
        after:
          "They nod. They ask how many letters. You say it's a surprise, because you're a coward.",
      },
    ],
  },
  statue: {
    at: ["island"],
    when: { islands: { least: 3 } },
    weight: 2,
    title: "A likeness",
    text: "They put up a statue of you, looking out to sea. It's got your nose. Nobody will say whose legs those are.",
    choices: [
      {
        says: "Pay for new legs",
        costs: { coin: 12 },
        after:
          "The new ones are worse. But somebody asked them, and nobody ever asked them shit about legs before.",
        gives: { stability: 16 },
      },
      {
        says: "Have it melted down",
        after:
          "They say that's real modest of you. They say it a few more times while it melts, not looking at you.",
        gives: { goods: { metal: 3 }, stability: -8 },
      },
      {
        says: "Stand beside it",
        after:
          "You stand next to it for an hour or so. People keep coming up and telling it how much it looks like you.",
      },
    ],
  },

  // ---- Captains, and the powers
  letter: {
    at: ["sea", "home"],
    when: { captains: { least: 1 } },
    weight: 2,
    again: 60,
    title: "A letter from a captain",
    text: "{captain} writes to say there's nothing to report. It's eleven pages long. The novelist Ebberwick got famous on less.",
    choices: [
      {
        says: "Answer in twelve",
        costs: { goods: { canvas: 2 } },
        after:
          "You had more to say than you thought. It gets passed around your captains, and the good parts get read out loud. There are good parts.",
        gives: { loyalty: 7 },
      },
      {
        says: "Ask for the short version",
        after: "The short version is a drawing of a rock. You were headed straight for the fucker.",
        gives: { charts: true },
        or: {
          chance: 0.35,
          after: "Nothing, for days. Then the short version shows up. It says “Fine”.",
          gives: { loyalty: -4 },
        },
      },
      {
        says: "File it",
        after: "You file it under N. There's a hell of a lot of nothing in there already.",
      },
    ],
  },
  inspector: {
    at: ["sea"],
    when: { talks: "bureau", rings: ["inner", "middle"] },
    title: "A second signature",
    text: "An inspector from the Bureau has rowed out to measure the sea, immediately beside you. He has recorded that it is satisfactory. The form has space for two names.",
    choices: [
      {
        says: "Sign it",
        as: "signed",
        after:
          "He's so relieved that he forgets his change. You wonder when anybody last signed anything for that poor bastard.",
        gives: { coin: 12 },
      },
      {
        says: "Measure it again with him",
        costs: { goods: { provisions: 3 } },
        after:
          "It has gone down an inch since lunch. He looks at the ruler for a long time. Then he gives it to you, and states that he never had one.",
        gives: { goods: { metal: 2 } },
      },
      {
        says: "Say that you will read it first",
        after:
          "He has brought a chair. By page forty he has another appointment. You didn't understand a goddamn word.",
      },
    ],
  },
  inch: {
    at: ["sea", "port"],
    when: { talks: "bureau", follows: { event: "inspector", as: ["signed"], days: 6 } },
    title: "An inch",
    text: "The sea has been found to be an inch short. The Bureau has looked into who approved it, and has identified one legible signature.",
    choices: [
      {
        says: "Make up the difference",
        costs: { coin: 14 },
        after:
          "It is calculated by the bucket. You are thanked in the report, which will not be published.",
        gives: { view: { bureau: 5 } },
      },
      {
        says: "Say that it was short when you signed",
        after:
          "They look into it. It was. There is a small reward for having noticed. You noticed jack shit, and you take it.",
        gives: { coin: 28 },
        or: {
          chance: 0.4,
          after: "They look into it. It was, which is worse. A copy goes to everybody.",
          gives: { view: { all: -1 } },
        },
      },
      {
        says: "Pour a bucket back in",
        after: "They measure it again, and say that every bit helps. They mean it, too.",
      },
    ],
  },
  introduction: {
    at: ["sea"],
    when: { talks: "unmoored", rings: ["middle", "rim"] },
    again: 90,
    title: "An introduction",
    text: "A captain from the Unmoored wants to know what the hell that is, over there. You tell her it's an island. She says yeah, she's heard that one.",
    choices: [
      {
        says: "Take her ashore",
        costs: { goods: { provisions: 3 } },
        after:
          "She stands on it for about a minute. She says it's awful still, and she's sorry for your loss.",
        gives: { view: { unmoored: 4 } },
      },
      {
        says: "Say that it is a slow boat",
        after:
          "Oh, sure, she sees it now. She leaves you some canvas, so the poor thing can keep up.",
        gives: { goods: { canvas: 4 } },
        or: {
          chance: 0.3,
          after:
            "She hails it. It doesn't answer, the rude son of a bitch, so she fires. You were damn near alongside.",
          gives: { rig: -18 },
        },
      },
      {
        says: "Talk about the wind",
        after:
          "You talk about the wind. She's related to some of it. There's an uncle she won't discuss.",
      },
    ],
  },
  minutes: {
    at: ["sea"],
    when: { talks: "attendants", view: { attendants: { least: -20 } } },
    again: 90,
    title: "The minutes",
    text: "One of the Attendants has been keeping the minutes of your voyage. They are very complete. He asks whether you meant what you said about the soup.",
    choices: [
      {
        says: "Stand by it",
        after:
          "You said the soup was shit. It is entered in ink, read aloud at their next meeting, and taken to be about something else.",
        gives: { view: { attendants: 3 } },
      },
      {
        says: "Ask to see the next page",
        after: "It's mostly rocks, and what you yell when you come to them.",
        gives: { charts: true },
        or: {
          chance: 0.25,
          after: "He lets you keep it. He says that he will not be needing it, as things turn out.",
          gives: { trade: "log" },
        },
      },
      {
        says: "Accept them as they are",
        after:
          "He asks if there is any other business. Everybody looks at the sea until there isn't.",
      },
    ],
  },
  tablecloth: {
    at: ["sea"],
    when: { war: true },
    weight: 2,
    again: 60,
    title: "A white tablecloth",
    text: "It's the enemy, in a little boat, under a white tablecloth. They ran out of forms to declare things with. They were wondering if you had any.",
    choices: [
      {
        says: "Sell them some",
        after: "They pay you in enemy money. It's the same goddamn money.",
        gives: { coin: 20 },
        or: {
          chance: 0.3,
          after: "They fill one out right there. It's about your sails.",
          gives: { rig: -18 },
        },
      },
      {
        says: "Give them yours",
        costs: { goods: { canvas: 2 } },
        after: "Word gets around. Both sides agree that this is one hell of a well-run war.",
        gives: { view: { all: 1 } },
      },
      {
        says: "Say that you are out of them too",
        after: "Everybody agrees to carry on without. It feels a little naked.",
      },
    ],
  },

  // ---- Once the machine has been told
  thursday: {
    at: ["sea", "home"],
    when: { hub: "keep" },
    weight: 4,
    again: 60,
    title: "Thursday",
    text: "The machine has written to its supervisor, which is you. It requests Thursday off. It has asked the sea, and the sea can manage.",
    choices: [
      {
        says: "Let it have Thursday",
        after:
          "On Thursday nothing leaves. People stand around on the beaches with no idea what the hell to do with their hands, and pick things up.",
        gives: { goods: { salvage: 4 } },
        or: {
          chance: 0.3,
          after: "On Friday there are two days of sea to get through, and you're in both of them.",
          gives: { hull: -20 },
        },
      },
      {
        says: "Do its Thursday for it",
        costs: { goods: { provisions: 6 } },
        after:
          "You do the sea for a day. It's mostly lifting. Your back is shot to shit, and you are paid at its rate, which was settled before there was money.",
        gives: { goods: { glow: 2, metal: 1 } },
      },
      {
        says: "Say that you will look at the schedule",
        after:
          "It has sent you the schedule. The schedule goes back a long way, and it is all one name.",
      },
    ],
  },
  piano: {
    at: ["sea"],
    when: { hub: "slow" },
    weight: 4,
    again: 60,
    title: "A piano",
    text: "The sea's taking its time now, so some things have had a chance to catch up with you. This one's a piano.",
    choices: [
      {
        says: "Give it a tow",
        costs: { goods: { fibre: 4 } },
        after:
          "You haul it to the next island. There's a woman on the beach who's had the bench ready for years. She pays you without looking up, and plays it wet.",
        gives: { coin: 32 },
      },
      {
        says: "Look inside",
        after: "There's a lot of notes in there, and some other stuff people lost.",
        gives: { goods: { salvage: 4 } },
        or: {
          chance: 0.3,
          after: "It was keeping the lid down on something. Fuck, fuck, fuck.",
          gives: { rig: -25 },
        },
      },
      {
        says: "Wave it past",
        after:
          "It's a long time before you can't hear it. Then it's quiet, and you'd give a lot to hear it.",
      },
    ],
  },
  ballot: {
    at: ["sea", "home"],
    when: { hub: "share" },
    weight: 4,
    again: 60,
    title: "Your vote",
    text: "Your ballot has arrived. There are three answers on it, and a line for anything else. You are voter nine million and six.",
    choices: [
      {
        says: "Sell it",
        after: "Turns out there's a market for them, and a smaller market for the pencils.",
        gives: { coin: 32 },
        or: {
          chance: 0.35,
          after:
            "The buyer is counting how many people sell theirs. The figure will be published, with names.",
          gives: { view: { all: -1 } },
        },
      },
      {
        says: "Help the woman next door with hers",
        costs: { goods: { provisions: 3 } },
        after:
          "It takes all evening. On the line for anything else she puts “Sorry”, and asks if there's another sheet. You go look at the water for a while.",
        gives: { view: { all: 1 } },
      },
      {
        says: "Vote",
        after: "It is returned within the week, asking whether that is your final handwriting.",
      },
    ],
  },
  applicant: {
    at: ["home", "port", "sea"],
    when: { hub: "settled" },
    weight: 2,
    title: "An application",
    text: "Somebody's applied for your job. His references are excellent. One of them is from you, and it's glowing as hell.",
    choices: [
      {
        says: "Let him do a day of it",
        costs: { goods: { provisions: 5 } },
        after:
          "By noon he's sold an island to itself. That evening he asks for his old job back, like a man who's seen some shit, and leaves you the take.",
        gives: { coin: 45 },
        or: {
          chance: 0.3,
          after: "By noon he has apologized to everybody, for everything. They've started a list.",
          gives: { view: { all: -1 } },
        },
      },
      {
        says: "Start him at the bottom",
        after: "He says the bottom needs scraping, and he's right, and he gets in and scrapes it.",
        gives: { hands: 1 },
      },
      {
        says: "Keep it on file",
        after:
          "You look in the file. That's a whole lot of people who think they could do this. Good luck, assholes.",
      },
    ],
  },
} as const satisfies Record<string, Happening>;
export type EventId = keyof typeof EVENTS;
export const EVENT_IDS = Object.keys(EVENTS) as EventId[];

/** When they come. In days, and *start values*. A day is four minutes of play. */
export const HAPPENS = {
  /** The first can't come before this. */
  first: 1,
  /** From one until the next can come, from least to most, */
  every: [4.6, 6],
  /** and how many a day do from then on, by where the ship is. A stop in port is over in seconds. */
  comes: { sea: 1.5, rim: 1.5, ship: 4, empty: 6, port: 60, home: 60, island: 60 },
  /** How long it is quiet for after a meeting, a fight or another card. */
  rests: 0.15,
  /** None is told again until this many others have been. */
  others: 20,
  /** How much likelier something is if it follows from what the player did. */
  follows: 6,
  /** How near a trader has to be to be near, in units. */
  near: 900,
  /** This near a hazard's reach, or with land this many seconds ahead, nobody is asked anything. */
  hazard: 400,
  land: 6,
  /** The same goes for this long before raiders land. */
  raid: 0.25,
} as const satisfies { comes: Record<Place, number>; [more: string]: unknown };
