/**
 * Things that happen: cards with a choice, that come up by themselves (T-902). Drafts, for Evan's edit.
 * Words and numbers can be changed freely. Saves hold the name of each card that has come up, and what
 * a choice is remembered `as`: take one out or rename it, and they won't open without a migration.
 */
import type { RoleId } from "./crew";
import type { AnswerId } from "./hub";
import type { PowerId } from "./powers";
import type { Tale } from "./talk";
import type { Band } from "./tuning";

/** Where the ship can be. Each is a different sort of place, but the rim is also at sea, and so is a ship. */
export type Place =
  /** Open water, under way or not. */
  | "sea"
  /** The same, in a hard sea on the rim. */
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
  bands?: readonly Band[];
  edge?: true;
  night?: boolean;
  /** Somebody with this job is aboard. The words can call them {hand}. */
  role?: RoleId;
  /** This power is still standing, and isn't at war with the player. */
  talks?: PowerId;
  /** What a power thinks of the player. */
  view?: Partial<Record<PowerId, Span>>;
  /** The ship goes by sails, and not by an engine. */
  sails?: true;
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
 * of their captains and {hand} is whoever has the job in `role`. In any card's, {works} is what wears
 * out on the ship: its sails, or its engine.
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
        says: "Write back as the sea",
        costs: { coin: 2 },
        as: "answered",
        after:
          "You write back that the sea got their letter and is looking into it, and that it's had a lot on. You put in two coin for the trouble, and you sign it with a wavy line. It's the nicest the sea has ever been to anybody.",
      },
      {
        says: "Keep the bottle",
        after:
          "It's a good bottle. The letter goes in the drawer, with all the other letters that nobody's going to answer.",
        gives: { goods: { salvage: 1 } },
      },
      {
        says: "Throw it back in",
        after:
          "You throw it back, letter and all, and it bobs away like a man who's been told to try the next window. Somebody has drawn a little fist on the cork, and it shakes it at you the whole way out.",
      },
    ],
  },
  reply: {
    at: ["sea"],
    when: { follows: { event: "bottle", as: ["answered"], days: 5 } },
    title: "A second bottle",
    text: "Somebody wrote to the sea, and you wrote back pretending to be the sea. They're thrilled. Now there's another bottle, with a list of everything that the sea owes them.",
    choices: [
      {
        says: "Fix the first thing on the list",
        costs: { goods: { timber: 4 } },
        after:
          "First on the list is a dock that the sea wrecked last spring, so you send the timber for a new one. They'd been passing a hat for years, to thank the sea if it ever wrote back. Now the money's yours, and so is the hat.",
        gives: { coin: 30 },
      },
      {
        says: "Write back that the sea is sorry",
        after:
          "Nobody ever got a sorry out of the sea before. They send it a pile of food, and a cake. The sea can't eat cake, so you eat the whole goddamn thing on its behalf, standing at the rail, a little choked up.",
        gives: { goods: { provisions: 8 } },
      },
      {
        says: "Let it float by",
        after:
          "You let it go by. There were forty-one things on that list, and number six was a dog. Tonight somebody's going to sit on a beach and wait to hear from the sea.",
      },
    ],
  },
  rain: {
    at: ["sea"],
    again: 60,
    title: "Rain",
    text: "It's raining on the boat. Just the boat. It's one little cloud, with blue sky twenty feet off in every direction, and one of the crew is taking it personally.",
    choices: [
      {
        says: "Put out the barrels",
        after:
          "The barrels fill right up. The water tastes a little like somebody else's roof, but it's good enough to boil every dried bean on the boat, and you eat like kings.",
        gives: { goods: { provisions: 6 } },
      },
      {
        says: "Follow the cloud",
        after:
          "The cloud rains on every rock for miles, one at a time, like a dog doing fence posts. You mark each one on the chart as it gets wet.",
        gives: { charts: true },
        or: {
          chance: 0.3,
          after:
            "The cloud was only the scout for a much bigger storm. It leads you right to it. The much bigger storm goes for your {works}.",
          gives: { rig: -22 },
        },
      },
      {
        says: "Sail out from under it",
        after:
          "The cloud takes a while to notice you're gone. It goes on raining on the place where you were, good and hard, really making its point. Then it comes hustling after you, acting like it was headed that way anyhow.",
      },
    ],
  },
  vote: {
    at: ["sea"],
    when: { hands: { least: 4 }, spare: { least: 1 } },
    again: 60,
    title: "A vote",
    text: "The crew took a vote. It was close. Nobody will tell you what the hell they were voting on.",
    choices: [
      {
        says: "Ask for a recount",
        costs: { goods: { provisions: 4 } },
        after:
          "The recount takes all night and most of the biscuits, and it comes out the same. But they'd written their votes on some damn good canvas, and you get to keep the ballots.",
        gives: { goods: { canvas: 4 } },
      },
      {
        says: "Cast a vote too",
        after:
          "You vote yes, to whatever it is, and that settles it. The winners are so happy that they pass around a hat and give you the money. Three of the losers won't look you in the eye.",
        gives: { coin: 15 },
        or: {
          chance: 0.25,
          after:
            "You vote, and now it's a tie. One of the crew says he can't live like this, and at the next rock he gets off the boat for good.",
          gives: { hands: -1 },
        },
      },
      {
        says: "Go along with the result",
        after:
          "You say you'll go along with it, whatever it is. There's a cheer, and some of the people cheering look scared shitless. That night there's a spoon on your pillow with a ribbon on it, and you can't tell if that's good.",
      },
    ],
  },
  fish: {
    at: ["sea"],
    when: { talks: "bureau" },
    again: 60,
    title: "One fish",
    text: "You pull in the net, and there's one goddamn fish in it. It's wearing a brass tag from the Bureau, with a number, and the words “If found, please return”.",
    choices: [
      {
        says: "Eat it",
        as: "eaten",
        after:
          "It's a quiet supper. Nobody wants to talk about the tag. The fish is fine. It tastes like a guy with a job.",
        gives: { goods: { provisions: 5 } },
      },
      {
        says: "Keep the tag, free the fish",
        as: "kept",
        after:
          "You keep the brass, and you let the fish go without its number. Now it doesn't know who it is. It swims one way, then the other way, then asks a rock.",
        gives: { goods: { metal: 1 } },
      },
      {
        says: "Put it back, tag and all",
        after:
          "The fish hangs around next to the boat, waiting for a receipt. In the end one of the crew writes it one. It reads it, both sides, and off it goes to work.",
      },
    ],
  },
  census: {
    at: ["sea", "port"],
    when: { talks: "bureau", follows: { event: "fish", as: ["eaten", "kept"], days: 4 } },
    title: "The fish count",
    text: "A man from the Bureau has come to see you, with a list of every fish in the sea. He is one short. It is the one with the tag, which you caught. He regards you for exactly as long as is polite.",
    choices: [
      {
        says: "Offer to be the missing fish",
        after:
          "You are entered on the list as a fish. Fish receive an allowance, payable in advance. The crew thinks this is the funniest thing that has ever fucking happened.",
        gives: { coin: 28 },
        or: {
          chance: 0.4,
          after: "You are entered on the list as a fish. Fish, it emerges, owe two years of dues.",
          gives: { coin: -16 },
        },
      },
      {
        says: "Pay for the fish",
        costs: { coin: 6 },
        after:
          "He had the fish down as priceless, and is moved to learn that it was six coin. The Bureau's report calls you honest, in a footnote.",
        gives: { view: { bureau: 3 } },
      },
      {
        says: "Say nothing, and look at the sky",
        after:
          "He looks at it too. After a while he writes something down, and it isn't your name. Everybody starts breathing again.",
      },
    ],
  },
  form: {
    at: ["sea"],
    when: { talks: "bureau" },
    again: 60,
    title: "A form",
    text: "There's a form from the Bureau on the deck, and nobody saw it come aboard. It requires your name, your reason for sailing, and your reason for that.",
    choices: [
      {
        says: "Fill it out",
        after:
          "It takes you all evening. By morning the form has been collected, and there is a stamp on the bucket to certify that it is a bucket.",
        gives: { view: { bureau: 2 } },
      },
      {
        says: "Fill it out under a fake name",
        as: "alias",
        after:
          "You put down that you're a Mr. Pellet, and that your reason is none of their damn business. The Bureau sends Mr. Pellet a small refund. You keep it for him.",
        gives: { coin: 8 },
      },
      {
        says: "Use the back as scrap paper",
        after:
          "You do the ship's accounts on the back, because the front is for the Bureau. Somebody has already started on the front. Under “reason for sailing” it says “because of Dennis”, in pencil, and there's nobody aboard called Dennis.",
      },
    ],
  },
  alias: {
    at: ["ship"],
    when: { follows: { event: "form", as: ["alias"], days: 4 } },
    title: "Mr. Pellet",
    text: "Mr. Pellet is the fake name you gave the Bureau. The boat up ahead is looking for him, and the description they've got is you, right down to the hat. They say it's about some money.",
    choices: [
      {
        says: "Say you're Mr. Pellet",
        after:
          "They owe Pellet money. They hand it all over, and say that they just wish he'd write more. You promise he'll write more.",
        gives: { coin: 45 },
        or: {
          chance: 0.45,
          after:
            "Pellet owes them money. They were told to expect somebody taller, and they charge you for that too, the pricks.",
          gives: { coin: -28 },
        },
      },
      {
        says: "Say he was lost at sea",
        costs: { goods: { provisions: 3 } },
        after:
          "So now there has to be a wake, and you're feeding it. You say a few words about Pellet, who never existed, and halfway through you're crying like an idiot and you mean all of it. They give you some coin for his family.",
        gives: { coin: 17 },
      },
      {
        says: "Say he went that way",
        after:
          "They thank you, and head for the horizon to look for him. They've knitted him a scarf. You've sent a lot of people to the horizon over the years, and not one of them ever came back to bitch about it.",
      },
    ],
  },
  watch: {
    at: ["sea"],
    when: { night: true },
    again: 60,
    title: "The night watch",
    text: "There's a light on the horizon, and somebody on the night watch has been signaling back and forth with it for an hour, for the company. Now it wants to know who's in charge here. Good fucking question.",
    choices: [
      {
        says: "Signal that you are",
        as: "charge",
        after:
          "Long pause. Then the light sends congratulations, and a list of the local rocks, by name. Some of the names are pretty.",
        gives: { charts: true },
        or: {
          chance: 0.35,
          as: "charge",
          after: "Long pause. Then the light sends congratulations, and a bill for the hour.",
          gives: { coin: -14 },
        },
      },
      {
        says: "Signal that the light is",
        costs: { goods: { glow: 1 } },
        after:
          "The light doesn't answer for a long time. Nobody ever told it that it was in charge before. Right before dawn you find a package tied to the boat, shining through the paper, with a thank-you card.",
        gives: { goods: { glow: 2 } },
      },
      {
        says: "Put your lamp out",
        after:
          "You put your lamp out. A second later the light on the horizon goes out too. You stand there in the dark with one hand on the lamp, and you'd bet money that somebody out there is standing exactly the same way.",
      },
    ],
  },
  list: {
    at: ["sea"],
    when: { follows: { event: "watch", as: ["charge"], days: 4 } },
    title: "Whoever is in charge",
    text: "You told a light on the horizon that you were in charge. Now a rowboat has pulled up, with a lamp in it and nobody rowing. It's brought a list of everything you're in charge of, and would like you to sign.",
    choices: [
      {
        says: "Sign for all of it",
        after:
          "It's only the stars, and a few of the bigger rocks. You sign for the goddamn stars. The rowboat leaves you a little glow for your trouble.",
        gives: { goods: { glow: 3 } },
        or: {
          chance: 0.35,
          after:
            "It's the stars, a few of the bigger rocks, and a thing that hums. The rowboat's been trying to unload that last one for years. You've signed for it, so now it's aboard.",
          gives: { trade: "engine" },
        },
      },
      {
        says: "Say you only meant this boat",
        costs: { goods: { provisions: 5 } },
        after:
          "The list is mostly stars, and the rowboat did think you looked young for it. It takes them back, stays to supper, and goes off without its lamp. It's good company, for a boat with nobody in it.",
        gives: { goods: { glow: 2 } },
      },
      {
        says: "Hide until it goes",
        after:
          "You all lie flat on the deck like kids hiding from the landlord. Somebody's stomach growls. After a while the rowboat says good night to each of you, by name, and then it says good night to the barrel, because the barrel is the cook.",
      },
    ],
  },
  biscuit: {
    at: ["sea"],
    when: { provisions: { least: 1, most: 2 } },
    weight: 3,
    again: 40,
    title: "The last biscuit",
    text: "The food's down to one last biscuit. The crew made it captain, so nobody's allowed to eat it.",
    choices: [
      {
        says: "Use it as bait",
        after:
          "The captain goes down with the hook. The fish that ate him gets eaten, and so do all its friends.",
        gives: { goods: { provisions: 8 } },
        or: {
          chance: 0.35,
          after:
            "A hand comes up out of the water, takes the biscuit off the hook, salutes it, and goes back down. Now you've got no fish, no biscuit and no captain.",
        },
      },
      {
        says: "Relieve it of command, and eat it",
        promised: true,
        after:
          "You split it up, and everybody gets a crumb. Then somebody looks under where it was sitting. The captain had been hiding a couple more biscuits from you, the crooked little bastard.",
        gives: { goods: { provisions: 2 } },
      },
      {
        says: "Salute it",
        after:
          "You salute the biscuit. You've served under worse. You've served under assholes who went soft in weather a lot drier than this.",
      },
    ],
  },
  patches: {
    at: ["sea"],
    when: { sails: true, rig: { most: 60 } },
    weight: 2,
    again: 40,
    title: "Patches",
    text: "Your sails have been mended so often that there's more patch than sail. Now the patches have started talking. They want to know if they're still patches, or what.",
    choices: [
      {
        says: "Tell them they're the sails now",
        after:
          "The patches take it really well. They pull twice as hard, and it shames the old canvas into pulling its goddamn weight for once.",
        gives: { rig: 14 },
      },
      {
        says: "Sew in some new canvas",
        costs: { goods: { canvas: 2 } },
        promised: true,
        after:
          "The patches and the new canvas work side by side. Nobody brings up who was here first. People could learn something.",
        gives: { rig: 50 },
      },
      {
        says: "Say it's a good question",
        after:
          "You say that's a hell of a question. Then you go below, and stay there. You can hear them up there past midnight, arguing about it. One of them used to be a shirt, and he's taking it the hardest.",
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
          "Something climbs out, nods to {hand}, and goes over the side without a word. It had been sitting on a shitload of silverware, and it's left that for you.",
        gives: { goods: { salvage: 3 } },
        or: {
          chance: 0.35,
          after:
            "Whatever it was, it had been holding the pot up. The stew goes through the deck, and then through the next deck. That stew does not give a fuck about decks.",
          gives: { hull: -18 },
        },
      },
      {
        says: "Feed it",
        costs: { goods: { provisions: 3 } },
        after:
          "The knocking stops. In the morning there's more stew than there was. Nobody asks, and everybody has seconds.",
        gives: { goods: { provisions: 10 } },
      },
      {
        says: "Leave the lid on, and eat something cold",
        after:
          "You eat something cold. The knocking goes on till about ten. It tries a tune at one point, and it's a good tune, and nobody joins in. By the end it just sounds hurt.",
      },
    ],
  },
  interest: {
    at: ["sea", "home"],
    when: { coin: { least: 120 } },
    title: "Interest",
    text: "You left your money alone in the dark for so long that some of the coins hooked up. Now there are little ones. So that's how interest works.",
    choices: [
      {
        says: "Take the little ones",
        after: "There are twelve little ones, and they won't say whose they are. They spend fine.",
        gives: { coin: 12 },
      },
      {
        says: "Leave them all alone together",
        as: "left",
        after:
          "You close the lid, nice and quiet, and put a cloth over it. You tell the crew to keep it down on that side of the boat. They want to know why, and you go red.",
      },
      {
        says: "Count it again",
        after:
          "You count it again, out loud, with the lid off, like somebody's dad. That kills the mood. It comes to what it always did.",
      },
    ],
  },
  bank: {
    at: ["port", "home"],
    when: { follows: { event: "interest", as: ["left"], days: 12 } },
    title: "Your money",
    text: "The coins you left alone in the dark have done well, and have opened a bank. It would be pleased to see you, by appointment.",
    choices: [
      {
        says: "Make an appointment",
        after:
          "Your money's moved up in the world. It gives you some coin toward a better purse, and it's kind enough not to say what the old one was like to live in.",
        gives: { coin: 48 },
        or: {
          chance: 0.35,
          after:
            "The bank has reviewed your account, and is concerned. It will be keeping some of your coin until you are older.",
          gives: { coin: -20 },
        },
      },
      {
        says: "Ask for a loan",
        promised: true,
        after:
          "You borrow your own money, at four percent. You sign once as the borrower, and once as the bank. Somebody in this deal is getting screwed, and it's a short list.",
        gives: { coin: 24 },
      },
      {
        says: "Wave through the window",
        after:
          "Your money sees you, and holds up one finger. It's with a customer, the little shit. It's got a desk. It's got a plant. You wait ten minutes, and then you find that you're sort of proud.",
      },
    ],
  },

  // ---- At sea, in tougher waters
  lastweek: {
    at: ["sea"],
    when: { bands: ["middling", "hard"] },
    again: 60,
    title: "Last week",
    text: "It's still last week in the water up ahead. You can see yourselves out there, coming the other way, looking like crap.",
    choices: [
      {
        says: "Sail through it",
        after:
          "It's calmer than you remember. You come out the far side with last week's {works}, from back when everything still worked.",
        gives: { rig: 40 },
        or: {
          chance: 0.3,
          after:
            "You come out with last week's dents on top of this week's dents. Should have left last week the hell alone.",
          gives: { hull: -14 },
        },
      },
      {
        says: "Throw last week's you some timber",
        costs: { goods: { timber: 2 } },
        after:
          "You heave it across to them. A second later you find it at the bottom of your own hold, because you caught it last week, and it's been down there ever since, growing something that shines. One of the crew thinks this through, and has to lie down.",
        gives: { goods: { timber: 2, glow: 1 } },
      },
      {
        says: "Shout a warning to yourselves",
        after:
          "They wave. You remember waving, last week. You remember thinking, what the hell are those idiots yelling about?",
      },
    ],
  },
  chair: {
    at: ["sea"],
    when: { bands: ["middling", "hard"] },
    again: 60,
    title: "A chair",
    text: "There's a dining chair standing on the water, bolt upright, like it's waiting on a date. A rope goes down into the water from each leg, pulled tight.",
    choices: [
      {
        says: "Pull on a rope",
        after:
          "Up come some spoons, a gravy boat, and a smell of soup. Whatever's down there lets go of the other end, very politely.",
        gives: { goods: { salvage: 3 } },
        or: {
          chance: 0.3,
          after:
            "Something down there pulls back, to show you how it's fucking done. You let go, but not before some planks do.",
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
        after:
          "You go around. That seat's being kept for somebody, and you'd rather not be there when they show up. The whole crew takes their hats off to it as you go past, and nobody could tell you why.",
      },
    ],
  },
  dinner: {
    at: ["sea"],
    when: {
      spare: { least: 1 },
      bands: ["middling", "hard"],
      follows: { event: "chair", as: ["supper"], days: 5 },
    },
    title: "Eight chairs",
    text: "That chair you left supper on is back, and it's brought seven friends. You're invited to dinner. There's a card on one of them with your name on it, spelled right, which is worse.",
    choices: [
      {
        says: "Sit down to dinner",
        after:
          "Nobody else shows up. Dinner comes up from below, eleven courses of the same damn soup, and you go home with the leftovers.",
        gives: { goods: { provisions: 14, glow: 1 } },
        or: {
          chance: 0.3,
          after:
            "Every guest has to say a little something about themselves. One of your crew is so good at it that the chairs keep him.",
          gives: { hands: -1 },
        },
      },
      {
        says: "Send your apologies, and some food",
        costs: { goods: { provisions: 4 } },
        after:
          "The chairs don't take it badly. Later a package floats up with a thank-you note, a pile of silverware, and three spoons of your own that you didn't know were missing.",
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
    when: { bands: ["middling", "hard"] },
    again: 60,
    title: "This way",
    text: "A row of lights just came on under the water, one after another, as far out as you can see. The closest one is an arrow.",
    choices: [
      {
        says: "Follow it",
        after:
          "The lights lead to a hatch in the sea floor. It's shut. There's a pile of stuff beside it that people have left over the years, hoping it'll open. You fish some of it up, and get out before it does.",
        gives: { goods: { salvage: 3 } },
        or: {
          chance: 0.35,
          after:
            "The arrow wasn't for you. It was for something a lot wider, which is right on time, and you're in its lane. It doesn't stop, and some of your planks go with it.",
          gives: { hull: -22 },
        },
      },
      {
        says: "Turn the arrow around",
        costs: { goods: { timber: 2 } },
        after:
          "You lean on it with some timber till it points the other way. Way out there something huge slows down, thinks, says the hell with it, and drops what it was carrying. You go get it.",
        gives: { goods: { metal: 2 } },
      },
      {
        says: "Keep to the right",
        after:
          "Something huge goes by on your left, and takes a long time doing it. There are little windows, and in one of them somebody's brushing their teeth. It thanks you, with a horn you can feel in your ass.",
      },
    ],
  },
  bucket: {
    at: ["rim"],
    when: { edge: true },
    again: 60,
    title: "A bucket",
    text: "There's a bucket floating next to the boat, on a rope. The rope runs all the way back to the edge of the planet, and over it. Somebody down there let it out.",
    choices: [
      {
        says: "Put some food in it",
        costs: { goods: { provisions: 4 } },
        as: "filled",
        after:
          "Somebody hauls it back over the edge, hand over hand, for most of the afternoon. Then it comes back full of glow. They must have too much of it down there.",
        gives: { goods: { glow: 2 } },
      },
      {
        says: "Take what's in it",
        after:
          "There's some good junk in the bottom, and you take the lot. Under it there's a little card that says “Happy birthday, Mother”. Oh well.",
        gives: { goods: { salvage: 4 } },
        or: {
          chance: 0.35,
          after:
            "There's a note in the bottom that says “Please don't”. The rope goes tight, right through your {works}.",
          gives: { rig: -22 },
        },
      },
      {
        says: "Leave it alone",
        after:
          "Off it goes, back to the edge, bumping along the top of the water like a dog that's been told. Just before it goes over somebody down there gives the rope a little shake, to see if it's really empty.",
      },
    ],
  },
  below: {
    at: ["rim"],
    when: {
      edge: true,
      spare: { least: 1 },
      follows: { event: "bucket", as: ["filled"], days: 4 },
    },
    title: "From below",
    text: "The bucket you filled is back, with a letter from the people under the edge. They want to know what it's like up here, and if it's true about the sky.",
    choices: [
      {
        says: "Send them a piece of blue sail",
        costs: { goods: { canvas: 3 } },
        after:
          "You send the bluest piece you've got, and tell them it's sky. They send back some of their sky, which is mostly lamps. Everybody thinks they got the better end of it.",
        gives: { goods: { glow: 3 } },
      },
      {
        says: "Ask what it's like down there",
        after:
          "They send a drawing of the disc from underneath, with every island marked where it sticks through. That is a lot of shit sticking through.",
        gives: { charts: true },
        or: {
          chance: 0.25,
          after:
            "The answer is nine pages long, and beautiful, the son of a bitch. One of the crew reads it, folds it up, and climbs over the edge to go see.",
          gives: { hands: -1 },
        },
      },
      {
        says: "Say it's about the same up here",
        after:
          "You write that it's about the same up here. It isn't. It seemed like the kind thing to say.",
      },
    ],
  },
  painter: {
    at: ["rim"],
    when: { edge: true },
    again: 80,
    title: "Views of the edge",
    text: "There's a woman anchored out here painting the edge, for people who can't make the trip. She's sold every painting but one, and that one is of you.",
    choices: [
      {
        says: "Buy it",
        costs: { coin: 12 },
        after:
          "It's you, from behind, looking out over these waters. Your ass looks fine. The islands are so well done you could steer by them.",
        gives: { charts: true },
      },
      {
        says: "Pose for another one",
        costs: { goods: { provisions: 6 } },
        after:
          "It takes two days, and you're not allowed to look round. She sells it while it's still wet, to somebody standing right behind you, and gives you half the money. You never do see who.",
        gives: { coin: 28 },
      },
      {
        says: "Say it doesn't look like you",
        after:
          "She looks at you, then at the picture, and says she can wait. She says everybody comes round to it in the end. She's left the eyes till last, and she starts mixing a tired sort of blue.",
      },
    ],
  },
  star: {
    at: ["rim"],
    when: { night: true, talks: "attendants" },
    weight: 2,
    again: 80,
    title: "A loose star",
    text: "One of the stars has come loose. It's hanging a lot lower than the others, on a piece of string. String. That's what's been holding all that shit up.",
    choices: [
      {
        says: "Cut it down",
        after:
          "The star's warm, and about the size of a loaf of bread. The string goes back up pretty fast.",
        gives: { goods: { glow: 3 } },
        or: {
          chance: 0.35,
          after:
            "There was a lot more string than you figured, and there was other stuff tied to it. All of it comes down on your {works}.",
          gives: { rig: -25 },
        },
      },
      {
        says: "Tie it back up",
        costs: { goods: { fibre: 4 } },
        after:
          "You tie it on, and somebody up there takes in the slack. The Attendants write everything down, and by morning it's in their minutes that you put a star back. They've underlined your name.",
        gives: { view: { attendants: 5 } },
      },
      {
        says: "Steer by it",
        after:
          "The star's a little off, and so are you, and between the two of you it comes out right.",
      },
    ],
  },

  // ---- Near a ship
  namesake: {
    at: ["ship"],
    weight: 2,
    again: 80,
    title: "The other one",
    text: "That boat over there was called the {ship} before yours was. You can still read the name under the new paint. They've just read yours, and it's gone real quiet over there.",
    choices: [
      {
        says: "Flip a coin for the name",
        after:
          "You win, so the name's yours, and they pay you for all the wear they put on it. They're good about it, better than you'd have been.",
        gives: { coin: 24 },
        or: {
          chance: 0.5,
          after: "You lose. They say you can go on using the name weekends, for a fee. Fuckers.",
          gives: { coin: -10 },
        },
      },
      {
        says: "Fix up each other's boats",
        costs: { goods: { canvas: 1 } },
        after:
          "You work on half of theirs, and they work on half of yours, planks, {works} and paint. When it comes to the names, everybody paints very carefully around them.",
        gives: { hull: 16, rig: 12 },
      },
      {
        says: "Pretend you can't read",
        after:
          "So do they. It's a hell of a nice afternoon. You swap a ham for some onions, and everybody's very careful to call everybody “you there”. When they go they pat your rail, just the once, on the spot where the paint's worn.",
      },
    ],
  },
  receipt: {
    at: ["ship"],
    when: { follows: { event: "auction", as: ["bought"], days: 4 } },
    title: "Two receipts",
    text: "A guy in port was selling your boat, so you bought it off him. Now it turns out that he'd already sold it, to the couple on the next boat over. Their receipt is older than yours. Son of a bitch.",
    choices: [
      {
        says: "Buy it from them",
        costs: { coin: 12 },
        after:
          "Now you've bought your own boat twice. They hand over what they'd bought to fix it up. She pats the rail on her way off, and you feel like shit.",
        gives: { goods: { planks: 2, canvas: 3 } },
      },
      {
        says: "Compare receipts",
        after:
          "Yours has a stamp, so the boat's yours. They pay you to keep it nice till they can retire and buy it off you.",
        gives: { coin: 28 },
        or: {
          chance: 0.45,
          after:
            "Theirs has two stamps, so the boat's theirs. You can stay on it. They're really nice about the rent.",
          gives: { coin: -14 },
        },
      },
      {
        says: "Wave",
        after:
          "They wave back. They stick around a while, talking about where in your boat the beds would go. He thinks along the wall. She thinks under the window. She's right, goddamn it, and you move your bunk that night.",
      },
    ],
  },

  // ---- At anchor, by an island that is nobody's
  hermit: {
    at: ["empty"],
    again: 80,
    title: "One inhabitant",
    text: "One man lives on this island. He came out here to get the hell away from somebody, and he's got a feeling it was you.",
    choices: [
      {
        says: "Say you're sorry, and feed him",
        costs: { goods: { provisions: 4 } },
        after:
          "He's had a comeback ready for eleven years, and it only works if you don't say sorry. He stands there holding it. Then he puts it away, and helps you load some timber.",
        gives: { goods: { timber: 7 } },
      },
      {
        says: "Offer him a place in the crew",
        after:
          "He thinks it over, and gets his hat. He takes a good look at the rest of you, and says nobody will ever look for him here.",
        gives: { hands: 1 },
        or: {
          chance: 0.25,
          after:
            "He's thrilled. That night he gets the hell away from you again, and takes some of the food with him.",
          gives: { goods: { provisions: -6 } },
        },
      },
      {
        says: "Say it was somebody else",
        after:
          "He's relieved. He shakes your hand, and he goes back up the beach. Then he stops, and turns round, and he's a little hurt. Eleven years, he says, and nobody's even come to look.",
      },
    ],
  },
  flag: {
    at: ["empty"],
    again: 80,
    title: "A flag",
    text: "Somebody stuck a flag here and left. It says the island belongs to the bearer, meaning whoever's carrying the flag. It isn't a heavy flag.",
    choices: [
      {
        says: "Take the flag",
        as: "bearer",
        after:
          "You pull up the flag, and the island's yours. It doesn't feel like much. A crab walks you down to the water, and stands there till you're gone.",
        gives: { goods: { canvas: 2 } },
      },
      {
        says: "Dig under it",
        after:
          "There's a tin down there, with the deeds to nine other islands, every damn one of them underwater. It's also got some coin in it, for when they come up.",
        gives: { coin: 20 },
        or: {
          chance: 0.35,
          after: "There's another flag under it. It says there's a fee for digging.",
          gives: { coin: -12 },
        },
      },
      {
        says: "Salute it",
        after:
          "It hangs there, dead still. The second you turn your back, it doesn't. You turn round quick and it's hanging there again, and it looks pleased with itself. You do this for longer than you'd want written down.",
      },
    ],
  },
  bearer: {
    at: ["sea", "port"],
    when: { follows: { event: "flag", as: ["bearer"], days: 5 } },
    title: "The bearer",
    text: "You took a flag that said that whoever carried it owned an island. A man has now rowed a long way, with a folder, to find the owner. It is in regard to the upkeep.",
    choices: [
      {
        says: "Say you're the owner",
        after:
          "You owe upkeep on the island, but you are owed more rent. He counts it out for you, and you try to look like this kind of shit happens all the time.",
        gives: { coin: 38 },
        or: {
          chance: 0.45,
          after: "You are owed rent on the island, but you owe more upkeep. It is mostly crab.",
          gives: { coin: -18 },
        },
      },
      {
        says: "Hand him the flag",
        costs: { goods: { canvas: 1 } },
        after:
          "Now he owns the island, and the upkeep. He goes white as milk, and pays you to have never met him.",
        gives: { coin: 16 },
      },
      {
        says: "Say you only sail here",
        after:
          "He writes down that the owner is away, and rows on to look for them. He has very small oars. Nobody says a damn word till he's gone, and then everybody says how well he's doing, for his age.",
      },
    ],
  },
  label: {
    at: ["empty", "port"],
    when: { talks: "salvage" },
    again: 80,
    title: "A label",
    text: "The Company salvages whatever's been abandoned. One of its men has tied a label to your bow that reads “Unattended”. You are standing right fucking next to it.",
    choices: [
      {
        says: "Tie one to him",
        after:
          "He reads it, and sits down to wait for somebody from the Company to come collect him. Nobody does. By evening he's rowing for you, and he's not bad.",
        gives: { hands: 1 },
        or: {
          chance: 0.3,
          after:
            "He is collected, by eleven people and a ledger. They write down whose idea it was.",
          gives: { view: { salvage: -2 } },
        },
      },
      {
        says: "Buy the label from him",
        costs: { coin: 6 },
        after:
          "You row the label over to some wreckage and tie it on. Now the wreckage is unattended, officially, and you help yourself.",
        gives: { goods: { salvage: 2 } },
      },
      {
        says: "Look busy",
        after:
          "You coil the same rope nine times, where he can see you do it. He hangs around in case you stop. You don't, so he has to take his label back.",
      },
    ],
  },

  // ---- In port
  dues: {
    at: ["port"],
    again: 60,
    title: "Harbour dues",
    text: "The harbourmaster requires the dues for the time you have been here. He also requires the dues for the time you are about to be here.",
    choices: [
      {
        says: "Pay both",
        costs: { coin: 8 },
        after:
          "Nobody has ever paid both before. It takes four of them to find the second stamp, and one of them hugs you.",
        gives: { goodwill: 13 },
      },
      {
        says: "Argue that a boat isn't really in port",
        after:
          "He considers it. If boats are not in port, then people have been overcharged for years, and he refunds you some of it. You get the hell out before he considers it again.",
        gives: { coin: 20 },
        or: {
          chance: 0.4,
          after:
            "He considers it, finds that you are in port, and charges you for how long that took.",
          gives: { coin: -8, goodwill: -3 },
        },
      },
      {
        says: "Pretend to look for your purse",
        after:
          "You pat yourself down, very slowly, one pocket at a time, until his shift is over and he goes home. It's an art, and you're a goddamn artist.",
      },
    ],
  },
  auction: {
    at: ["port"],
    again: 80,
    title: "Going, going",
    text: "You're having soup, and the guy at the next table is auctioning off your boat. He's describing it beautifully, the bastard. The bidding is up to nine coin.",
    choices: [
      {
        says: "Bid ten",
        costs: { coin: 10 },
        as: "bought",
        after:
          "Sold, to you. It's the same boat you showed up in. He's so happy that he throws in some chain, and then he shows you around it and points out the exits.",
        gives: { goods: { metal: 2 } },
      },
      {
        says: "Ask what else he's got",
        after:
          "He's got the lamp out of your cabin, and another one that was never yours. He gives you both to keep your mouth shut.",
        gives: { goods: { salvage: 2 } },
        or: {
          chance: 0.35,
          after: "He's got your purse. He just sold it, for a lot less than was in it.",
          gives: { coin: -12 },
        },
      },
      {
        says: "Finish your soup",
        after:
          "You finish your soup. It's good soup. The boat goes for more than you ever paid for it, and then you go sail off in it.",
      },
    ],
  },
  wall: {
    at: ["port"],
    title: "A collection",
    text: "The port is collecting for a wall. It is to go all the way around the edge of the planet, and keep the sea in.",
    choices: [
      {
        says: "Give them some ore for it",
        costs: { goods: { ore: 3 } },
        as: "gave",
        after:
          "They set your ore down where the wall is going to be. For now it's the wall. People bring their kids to see it.",
        gives: { goodwill: 16 },
      },
      {
        says: "Sell them some ore for it",
        costs: { goods: { ore: 3 } },
        promised: true,
        after:
          "They pay what it would cost if it was the only ore in town. It's the only ore in town. You feel bad about it for about as long as it takes to count.",
        gives: { coin: 24 },
      },
      {
        says: "Wish them luck",
        after:
          "They say people have given them a shitload of luck already, and there's nowhere to put it. They show you the shed. It's mostly horseshoes, and a man asleep who won a raffle.",
      },
    ],
  },
  ribbon: {
    at: ["port"],
    when: { follows: { event: "wall", as: ["gave"], days: 8 } },
    title: "The sea wall",
    text: "You gave ore for a wall to keep the sea in. It's finished, and they're taking it around to show everybody who chipped in. It's four feet long. Two guys carry it.",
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
        after:
          "The ribbon's a hell of a lot longer than the wall. They don't know what to do with the rest of it, so they give it to you.",
        gives: { goods: { canvas: 2 } },
      },
      {
        says: "Admire it",
        after:
          "They set it down in the shallows so you can get a good look. And while you're looking, damned if it doesn't hold.",
      },
    ],
  },
  insurance: {
    at: ["port"],
    title: "The insurance",
    text: "There is a man here from the insurance. You do not have any insurance. He has come to inform you that your claim has been paid.",
    choices: [
      {
        says: "Take the money",
        after:
          "He asks that you be more careful in future. You say you were being careful, and he writes down that this is how it usually happens.",
        gives: { coin: 24 },
        or: {
          chance: 0.4,
          after: "The claim was paid to him. You owe him for the trip.",
          gives: { coin: -12 },
        },
      },
      {
        says: "Buy some insurance",
        costs: { coin: 8 },
        as: "insured",
        after:
          "You are now covered for anything that has already happened, and for one thing that hasn't.",
      },
      {
        says: "Say it wasn't your claim",
        after:
          "He goes back over the policy. It was taken out on a Wednesday, by somebody who gave their name as “Hat”. He takes the money home with him, and will be writing to Hat.",
      },
    ],
  },
  claim: {
    at: ["sea", "port"],
    when: { follows: { event: "insurance", as: ["insured"], days: 6 } },
    title: "A claim",
    text: "A letter from your insurance. It is obliged to pay you for an accident by the end of the week, and you have not had one. Enclosed is a list. Please select one.",
    choices: [
      {
        says: "Claim for a small fire",
        after:
          "You tell them about the fire. By the end you can smell it. You miss those curtains, and you never had any fucking curtains. They pay for the curtains.",
        gives: { coin: 24 },
      },
      {
        says: "Claim for a whale",
        after:
          "You tell them about the whale that hit you. By the time you're done everybody's bawling, and somebody has gone to get the money.",
        gives: { coin: 50 },
        or: {
          chance: 0.4,
          after:
            "They are very thorough. There can be no claim without a whale, so one has been booked to hit you at four o'clock. It is punctual.",
          gives: { hull: -25 },
        },
      },
      {
        says: "Say nothing happened",
        after:
          "You say nothing happened. They put down that you are in shock. They send a blanket, and a leaflet called “Afterwards”, and you read it twice, and some of it's a little close to home.",
      },
    ],
  },

  // ---- At home
  post: {
    at: ["home"],
    again: 60,
    title: "The mail",
    text: "There's mail at home. Somebody already opened it and wrote everybody back for you. The answers haven't gone out yet, and they're a lot nicer than yours would have been.",
    choices: [
      {
        says: "Send the answers",
        after:
          "The nice answers go out with your name on them. Word gets around that you've mellowed. You haven't mellowed for shit.",
        gives: { view: { all: 1 } },
        or: {
          chance: 0.3,
          after:
            "One of the answers was only a rough draft. It said what you really think of everybody, and everybody read it.",
          gives: { view: { all: -1 } },
        },
      },
      {
        says: "Find out who wrote them",
        costs: { goods: { provisions: 3 } },
        after:
          "You leave some food out, and the writer comes to get it. She's been living behind the stores since spring. She can spell and she can row, which is two more things than most of these guys.",
        gives: { hands: 1 },
      },
      {
        says: "Don't send them",
        after:
          "You put it all back how you found it. Then you go out, and knock, and come in again like somebody with a clean conscience.",
      },
    ],
  },
  cloth: {
    at: ["home"],
    again: 60,
    title: "From the workshop",
    text: "The workshop made something while you were gone. Nobody ordered it. They put it on the good table, under a cloth, and now they're all standing around waiting for you to look.",
    choices: [
      {
        says: "Take off the cloth",
        after:
          "It's beautiful work. Nobody can say what the hell it is, but it comes apart into a lot of useful junk.",
        gives: { goods: { salvage: 3 } },
        or: {
          chance: 0.25,
          after:
            "It hums. It's been dying to go somewhere, and it's picked you to go with. By the time you've put the cloth back, it's already under your deck.",
          gives: { trade: "engine" },
        },
      },
      {
        says: "Ask for another one",
        costs: { goods: { ore: 4 } },
        after:
          "They take your ore, and there's some banging. The second one is nothing like the first one. They make a third, to explain the difference, and that one's mostly good metal, so you take it.",
        gives: { goods: { metal: 3 } },
      },
      {
        says: "Say it's just what you wanted",
        after:
          "You tell them it's just what you wanted, and you never even lift the cloth. They're so goddamn happy that nobody in the workshop goes home on time for a week.",
      },
    ],
  },

  // ---- On an island of the player's
  delegation: {
    at: ["island"],
    weight: 2,
    again: 60,
    title: "A word",
    text: "The people on this island want a word with you. They sent the one guy who didn't step back fast enough.",
    choices: [
      {
        says: "Promise them something",
        as: "promised",
        after:
          "You don't say what. He writes down “something”, and he writes down the date. He underlines the date. Oh, boy.",
        gives: { stability: 6 },
      },
      {
        says: "Give them a supper",
        costs: { goods: { provisions: 5 } },
        after:
          "There's a supper, and then there's a speech about the supper. Nobody can remember what the hell they wanted a word about.",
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
    text: "You promised the people here something, and never said what. They've built a place to put it, with a little fence around it. It's the little fence that gets you.",
    choices: [
      {
        says: "Give them an anchor",
        costs: { goods: { metal: 2 } },
        after:
          "It's the best something they've ever had. On holidays they lower the anchor a few feet and haul it back up, and people take their hats off.",
        gives: { stability: 22 },
      },
      {
        says: "Unveil the empty spot",
        after:
          "You yank a sheet off of nothing at all. Dead silence. Then the whole island goes apeshit. It's the best nothing they've ever seen.",
        gives: { stability: 14 },
        or: {
          chance: 0.4,
          after:
            "You yank a sheet off of nothing at all. They look at the nothing. Then they look at you.",
          gives: { stability: -8 },
        },
      },
      {
        says: "Say it's still being engraved",
        after:
          "They nod, and ask how many letters it is. You say it's a surprise, because you're a coward. They've got a sweepstake going. An old woman tells you that she's got eleven, and she squeezes your arm, and waits to see if your face moves.",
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
          "The new legs are worse. But you asked everybody on the island what kind they'd like, and nobody ever asked them shit about legs before.",
        gives: { stability: 16 },
      },
      {
        says: "Have it melted down",
        after:
          "They say that's real modest of you. They say it a few more times while it melts, not looking at you.",
        gives: { goods: { metal: 3 }, stability: -8 },
      },
      {
        says: "Stand next to it",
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
    text: "{captain} writes to say there's nothing to report. It's eleven pages long. The poet Ebberwick got famous on less.",
    choices: [
      {
        says: "Write back twelve pages",
        costs: { goods: { canvas: 2 } },
        after:
          "You had more to say than you thought. Your letter gets passed around your captains, and the good parts get read out loud. There are good parts.",
        gives: { loyalty: 7 },
      },
      {
        says: "Ask for the short version",
        after:
          "The short version is a drawing of these waters, with one rock circled. You were headed straight for the fucker.",
        gives: { charts: true },
        or: {
          chance: 0.35,
          after:
            "You don't hear anything for days. Then the short version shows up. It says “Fine”, and all your captains have signed it.",
          gives: { loyalty: -4 },
        },
      },
      {
        says: "File it",
        after:
          "You file it under N, for nothing. There's a hell of a lot in there already. On your way out you see that page nine has “are you eating?” at the bottom, very small, and you take that page with you.",
      },
    ],
  },
  inspector: {
    at: ["sea"],
    when: { talks: "bureau", bands: ["easy", "middling"] },
    title: "A second signature",
    text: "An inspector from the Bureau has rowed out to measure how deep the sea is, immediately beside you. He has recorded that it is satisfactory. The form requires a second signature.",
    choices: [
      {
        says: "Sign it",
        as: "signed",
        after:
          "He's so relieved that he rows off and leaves his lunch money on your deck. You wonder when anybody last signed anything for that poor bastard.",
        gives: { coin: 12 },
      },
      {
        says: "Measure it again with him",
        costs: { goods: { provisions: 3 } },
        after:
          "The sea has gone down an inch since lunch. He looks at the ruler for a long time. Then he gives it to you, and states that he never had one.",
        gives: { goods: { metal: 2 } },
      },
      {
        says: "Say you'll read it first",
        after:
          "It is ninety pages long, and he has brought a chair. By page forty he has another appointment, and goes. You didn't understand a goddamn word of it.",
      },
    ],
  },
  inch: {
    at: ["sea", "port"],
    when: { talks: "bureau", follows: { event: "inspector", as: ["signed"], days: 6 } },
    title: "An inch",
    text: "The sea has been measured again, and is an inch short. The Bureau has looked into who signed for it last time. One signature was legible. It is yours.",
    choices: [
      {
        says: "Pay for the missing inch",
        costs: { coin: 14 },
        after:
          "It is charged by the bucket. You are thanked in the report, which will not be published.",
        gives: { view: { bureau: 5 } },
      },
      {
        says: "Say it was short when you signed",
        after:
          "They look into it, and you are right. There is a small reward for having noticed. You noticed jack shit, and you take it.",
        gives: { coin: 28 },
        or: {
          chance: 0.4,
          after:
            "They look into it, and you are right, which means that you signed for a short sea. A copy goes to everybody.",
          gives: { view: { all: -1 } },
        },
      },
      {
        says: "Pour a bucket back in",
        after:
          "They measure it again, and say that every bit helps. They mean it, too. One of them asks if he might hold the bucket. He has worked there for thirty years, and it is the first time he has put any back.",
      },
    ],
  },
  introduction: {
    at: ["sea"],
    when: { talks: "unmoored", bands: ["middling", "hard"] },
    again: 90,
    title: "An introduction",
    text: "The Unmoored don't believe in land. One of their captains wants to know what the hell that is, over there. You tell her it's an island. She says yeah, she's heard that one.",
    choices: [
      {
        says: "Take her ashore",
        costs: { goods: { provisions: 3 } },
        after:
          "She stands on it for about a minute. She says it's creepy how it doesn't move, and she's sorry you people have to live like this.",
        gives: { view: { unmoored: 4 } },
      },
      {
        says: "Say it's a slow boat",
        after:
          "Oh, sure, she sees it now. She leaves you some canvas to pass along, so the poor thing can keep up. You don't pass it along.",
        gives: { goods: { canvas: 4 } },
        or: {
          chance: 0.3,
          after:
            "She hails the island. It doesn't answer, which is rude, so she fires on it. You were right in between, and your {works} got the worst of it.",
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
    text: "The Attendants keep the minutes of everything, and one of them has been writing down whatever you say. It is very complete. He asks whether you meant what you said about the soup.",
    choices: [
      {
        says: "Stand by it",
        after:
          "You said the soup was shit, and you stand by it. It is entered in ink, read aloud at their next meeting, and taken to be about life.",
        gives: { view: { attendants: 3 } },
      },
      {
        says: "Ask to see the next page",
        after:
          "The next page is tomorrow's. It's mostly rocks, and what you yell when you come to them.",
        gives: { charts: true },
        or: {
          chance: 0.25,
          after:
            "The next page is tomorrow's, and so is the rest of the book. He lets you keep it. He says that he will not be needing it, as things turn out.",
          gives: { trade: "log" },
        },
      },
      {
        says: "Approve the minutes",
        after:
          "He asks if there is any other business. Everybody looks at the sea until there isn't. He writes that down, and how long it took, and that the one at the end had been crying.",
      },
    ],
  },
  tablecloth: {
    at: ["sea"],
    when: { war: true },
    weight: 2,
    again: 60,
    title: "A white tablecloth",
    text: "It's the enemy, in a little boat, waving a white tablecloth. They aren't giving up. They want to declare more war on you, but they've run out of the form for it, and they were wondering if you had any.",
    choices: [
      {
        says: "Sell them some",
        after:
          "They pay you in enemy money. It's the same goddamn money. It's got the same man on it, and you'd been told that theirs had horns.",
        gives: { coin: 20 },
        or: {
          chance: 0.3,
          after:
            "They fill one out right there. It declares war on your {works}, effective immediately.",
          gives: { rig: -18 },
        },
      },
      {
        says: "Give them some for free",
        costs: { goods: { canvas: 2 } },
        after:
          "You cut some out of canvas. Word gets around. Both sides agree that this is one hell of a well-run war.",
        gives: { view: { all: 1 } },
      },
      {
        says: "Say you're out of them too",
        after:
          "Everybody agrees to carry on the war without paperwork. It feels a little naked. They shake hands all round before they go, and one of them says good luck, and then he remembers, and says he takes it back.",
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
    text: "The machine that keeps the sea moving has written to its supervisor, which is you. It requests Thursday off. It has asked the sea, and the sea can manage.",
    choices: [
      {
        says: "Let it have Thursday",
        after:
          "On Thursday the sea stands still, and so does everything floating in it. You go around picking things up like it's a yard sale.",
        gives: { goods: { salvage: 4 } },
        or: {
          chance: 0.3,
          after:
            "On Friday the sea has two days of moving to get through, and you're in the way. Thursday hits you first, and then Friday does.",
          gives: { hull: -20 },
        },
      },
      {
        says: "Run the sea for it that day",
        costs: { goods: { provisions: 6 } },
        after:
          "You run the sea for a day. It's mostly lifting. Your back is shot to shit, and you are paid at the machine's rate, which was settled before there was money.",
        gives: { goods: { glow: 2, metal: 1 } },
      },
      {
        says: "Say you'll look at the schedule",
        after:
          "It has sent you the schedule. The schedule goes back a long way, and every day on it is the machine's.",
      },
    ],
  },
  piano: {
    at: ["sea"],
    when: { hub: "slow" },
    weight: 4,
    again: 60,
    title: "A piano",
    text: "You had the sea slowed down, so a lot of things that used to go over the edge just float around now. This one's a piano.",
    choices: [
      {
        says: "Tow it to somebody",
        costs: { goods: { fibre: 4 } },
        after:
          "You haul it to the next island. There's a woman on the beach who's had the bench ready for years. She pays you without looking up, and plays it wet.",
        gives: { coin: 32 },
      },
      {
        says: "Look inside",
        after:
          "There's a lot of notes in there, and some other stuff people lost. Nine spoons, a set of teeth, and a wedding ring that's been tied to middle C so it'd ring.",
        gives: { goods: { salvage: 4 } },
        or: {
          chance: 0.3,
          after:
            "Something had been living in there. It leaves through your {works}. Fuck, fuck, fuck.",
          gives: { rig: -25 },
        },
      },
      {
        says: "Let it float by",
        after:
          "The waves play it as it goes. It's a long time before you can't hear it. Then it's quiet, and you'd give a lot to hear it again.",
      },
    ],
  },
  ballot: {
    at: ["sea", "home"],
    when: { hub: "share" },
    weight: 4,
    again: 60,
    title: "Your vote",
    text: "The machine that keeps the sea moving is asking everybody what to do next, because you told it to. Your ballot has arrived. It has three answers, and a line for anything else. You are voter nine million and six.",
    choices: [
      {
        says: "Sell your vote",
        after:
          "There's a market for votes, and you get a good price. There's also a smaller market, for the pencils.",
        gives: { coin: 32 },
        or: {
          chance: 0.35,
          after:
            "The buyer is counting how many people sell their votes. The figure will be published, with names.",
          gives: { view: { all: -1 } },
        },
      },
      {
        says: "Help an old woman with hers",
        costs: { goods: { provisions: 3 } },
        after:
          "It takes all evening. On the line for anything else she writes “Sorry”, and asks if there's another sheet. You go look at the water for a while. She tells people you were nice.",
        gives: { view: { all: 1 } },
      },
      {
        says: "Vote",
        after:
          "Your ballot is returned within the week, asking whether that is your final handwriting. Somebody has put a small tick next to your answer, and then, in a different ink, a question mark.",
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
        says: "Let him do your job for a day",
        costs: { goods: { provisions: 5 } },
        after:
          "By noon he's sold an island to itself. That evening he asks for his old job back, like a man who's seen some shit, and leaves you the money.",
        gives: { coin: 45 },
        or: {
          chance: 0.3,
          after:
            "By noon he has apologized to everybody, for everything you ever did. They've started a list.",
          gives: { view: { all: -1 } },
        },
      },
      {
        says: "Start him at the bottom",
        after:
          "He looks at the bottom of the boat, says it needs scraping, and gets in and scrapes it. He's right, too.",
        gives: { hands: 1 },
      },
      {
        says: "Keep it on file",
        after:
          "You look in the file. That's a whole lot of people who think they could do your job. One of them's your own cook, back in the spring, and the reasons are pretty good.",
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
