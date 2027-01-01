import type { BoatKind } from "../content/boats";
import type { Guard, Seller } from "../content/breaking-in";
import type { HabitId } from "../content/captains";
import type { RoleId, TraitId } from "../content/crew";
import type { Giver } from "../content/deep";
import type { DriveId, StarterId } from "../content/drives";
import type { EventId } from "../content/events";
import type { Gender } from "../content/gender";
import type { Gear, Good, Goods, RecipeId } from "../content/goods";
import type { BuildingId, Stage } from "../content/holdings";
import type { AnswerId } from "../content/hub";
import type { HullId } from "../content/hulls";
import type { LessonId } from "../content/lessons";
import type { PerkId } from "../content/perks";
import type { Errand, NewsId, PowerId, TermsKind } from "../content/powers";
import type { Product } from "../content/reasonable";
import type { BeastKind } from "../content/rim";
import { SEA as divided, rules as join } from "../content/seas/over-my-dead-body-words";
import { sea as smallHours } from "../content/seas/small-hours-words";
import type { MarkId } from "../content/tales";
import type { TradeId } from "../content/trades";
import { DAY_SECONDS, DAYLIGHT, type Depth, TICKS_PER_SECOND } from "../content/tuning";
import type { UrPurchase } from "../content/ur-goods";
import type { Vec } from "./geometry";
import type { Facing, Hex } from "./hex";
import type { Neon } from "./neon";
import type { Rng } from "./rng";
import type { Flotilla } from "./roster";
import type { Rudder, Sail, Ship } from "./sailing";
import type { SeaMemory } from "./sea-memory";
import type { Sky } from "./sky";
import type { ConversationCommand, Memory } from "./ur-people";
import type { World } from "./world";

export type Source = { site: number } | { good: Product };
export type Collector = Source & { next: number };

/** The whole game. Plain data, so it can be saved as it stands. */
export interface Game {
  flotilla?: Flotilla;
  /** The islands that have had their boat, including older claims with a fleet skiff. */
  claimedSkiffs?: number[];
  /** The existing conversation cursor and Ur-Gamesh API. Saved under Ur-Gamesh with the other seas. */
  memory: Memory;
  seas: Record<string, SeaMemory>;
  inner: {
    guards: Record<number, Guard>;
    open: number[];
    broken: number[];
    sellers: Seller[];
    /** Bev or Dunmore has sold an engine, but neither has sold a bigger ship yet. */
    dieselOnly?: true;
    launched: boolean;
    yard?: "Temmet" | "Batu";
    launch?: { island: number; called: string };
    ram?: { side: number; foe: number; progress: number; from: Vec; to: Vec };
  };
  deep: {
    order: Giver[];
    legacy: boolean;
    sent: boolean;
    lost: boolean;
    shore: number | null;
    quay?: number;
    /** First arrival in the deep with a pilot. */
    entered?: number;
  };
  claims: {
    /** Null step means settled. A purchase or assault can claim the island without settling it. */
    problems: { island: number; step: number | null; since: number; claimed: boolean }[];
    things: string[];
    forced: number[];
    /** Null while open, true for an unnamed outcome. */
    conflicts: { island: number; result: null | true | string }[];
    /** Islands in Ur-Gamesh whose temple has burned. */
    burned: number[];
    /** Choice awaiting its single acknowledgement. No cost or handover until then. */
    reply: ClaimResponse | null;
    altar: number | null;
    rites: "offer" | "victims" | "travellers" | "prisoners" | null;
  };
  /** Markets where the flagship or a captain has dropped anchor. Sight alone does not count. */
  visitedMarkets: number[];
  seed: string;
  /** Games begun without the beach scene may have no named player. */
  player: string | null;
  gender: Gender;
  rng: Rng;
  neon: Neon;
  tick: number;
  world: World;
  home: number;
  ship: Ship;
  course?: Course;
  /** The region the ship is in. */
  region: number;
  /** What drove the first ship. */
  started: StarterId;
  /** Old saves and commands retain the field, but the free refit has lapsed. */
  firstDrive: boolean;
  industry: { island: number; warehouses: number; collectors: Collector[] }[];
  wrecks: (Vec & { id: number; name: string; until: number; salvage: number })[];
  /** Ships lost so far. */
  losses: number;
  /** The shared stock, including home. */
  stores: Goods;
  /**
   * Home's queue: what the workshop, the slip and the builders have been asked for, in the order
   * it will be made (D-078). Each island held has one of its own.
   */
  jobs: Job[];
  /** Experience. The player's level is read off it (D-079). */
  xp: number;
  /** What the player has picked with it, in the order they did (M12). */
  perks: PerkId[];
  /** The site being worked, and how far along the next load is (0 to 1). */
  work: { site: number; progress: number } | null;
  /** Strange trades not yet dealt with. */
  trades: HeldTrade[];
  /** Money. It isn't aboard, exactly, so it is never lost with the ship. */
  coin: number;
  /** Everybody else afloat within a day or so of the player. */
  boats: Boat[];
  /** The id the next boat gets. */
  nextBoat: number;
  /** The tick until which no pirate gives chase, having heard about the last one. */
  quiet: number;
  /** Two boats alongside, talking. Time stops until it is over. */
  meeting: Meeting | null;
  /** A fight. Time at sea stops until it is over. */
  battle: Battle | null;
  /** The island the present fight is about, if it is about one. */
  stake: { island: number; what: "assault" | "raid" } | null;
  /** Islands held, other than home, in the order they were taken. */
  holdings: Holding[];
  /** What looks after whole regions of them. */
  offices: Offices;
  /** Islands that won't have the player for now, and the tick that lasts until. */
  wary: { island: number; until: number }[];
  /** What the player's ship is called. */
  called: string;
  /** The player's other ships, wherever they are kept, and those on their way there. */
  laidUp: LaidUp[];
  /** Fittings that aren't on a ship. Any harbour of the player's can get at them, somehow. */
  locker: Gear[];
  /** Hands aboard who have names, one to a role. They are counted among the ship's hands. */
  people: Person[];
  /** The other powers, always all of them and in the same order, even one with nothing left. */
  powers: Power[];
  /** Islands the powers hold. No island is in here twice, nor held by the player as well. */
  domains: Domain[];
  /** What the powers have at sea. Near the player, a fleet has a boat, which knows its number. */
  fleets: Fleet[];
  nextFleet: number;
  /** People in command of the player's other ships. A ship is laid up or has one of these, not both. */
  captains: Captain[];
  nextCaptain: number;
  /** The settlement at home, and what is being done to it. */
  harbour: Harbour;
  /** The middle of the planet, and how far the player has got with it. */
  hub: Hub;
  /** What is swimming about, wherever the player is. */
  beasts: Beast[];
  nextBeast: number;
  /** A card with a choice on it, if one is up. Time stops until it is answered. */
  tale: { id: TaleId } | null;
  /** The last time each event was told, for those that have been. */
  told: Partial<Record<EventId, Telling>>;
  /** The tick before which nothing else happens. */
  nextEvent: number;
  /** What the player has been taught, in that order. */
  taught: LessonId[];
  /** The weather. */
  sky: Sky;
  /**
   * Whether this is a test game (D-080), which never runs short: see testing.ts. It is one from
   * the moment it is begun, or never: no order changes this.
   */
  readonly testing: boolean;
}

/** How far home has been built up. What each level is and brings is in `HARBOUR_LEVELS`. */
export interface Harbour {
  /** From 1, which is where it starts, to as many levels as there are. The next is built on home's queue. */
  level: number;
  /**
   * What its market has of each good it deals in, from the level that brings one. Null before
   * that. It has no count of the goods in `HARBOUR_MARKET.without`.
   */
  market: Partial<Goods> | null;
}

export interface Offices {
  /** The tick the one at home is finished, if there is one. The others are buildings on an island. */
  home: number | null;
  /** Regions that one of them is looking after now. */
  open: number[];
}

export interface Hub {
  /** "asking" once the machine is settled and has a question. Time stops until it is answered. */
  stage: "sealed" | "open" | "asking" | "settled";
  /** The tick before which nobody can go down. */
  ready: number;
  /** Whether whoever came to stop the player has been seen off. */
  cleared: boolean;
  /** What the present fight is about, if it is about the hub. */
  fight: "rivals" | "machine" | null;
  /** Times the player has gone down. */
  tries: number;
  /** What the machine was told, and when. */
  answer: AnswerId | null;
  settled: number | null;
}

/** Something alive, or near enough. */
export interface Beast extends Vec {
  id: number;
  kind: BeastKind;
  heading: number;
  /** The tick it loses interest, or the day is over for it. */
  until: number;
  /** Whether the player has seen it. */
  known: boolean;
  /** The tick it next does something: eats, brings something up, or gives warning. */
  next: number;
  /** Provisions the player has thrown to it. */
  had: number;
  /** Where it can be worked, if it can: always the last site in the list, which leaves when it does. */
  site: number | null;
}

/** When something was told, and what the choice that was made is remembered as, if it is. */
export interface Telling {
  at: number;
  as?: string;
}

/** Everything a card can be about. */
export type TaleId = MarkId | EventId;

/**
 * What really came of a choice, which can be less than the card would give. Null is for something
 * there was no use for; what the choice had nothing to do with isn't there at all.
 */
export interface Came {
  /** Gained, or lost if below 0. */
  goods: Partial<Goods>;
  /** There was no room for these, nor berths for so many hands. */
  left: Partial<Goods>;
  unberthed: number;
  coin: number;
  hull: number;
  rig: number;
  hands: number;
  view: Partial<Record<PowerId | "all", number>>;
  loyalty: number;
  goodwill?: number;
  stability?: number;
  trade?: TradeId | null;
  gadget?: Gear | null;
  /** Islands put on the chart. */
  charts?: number;
}

/** Somebody the player pays to sail one of their ships. */
export type Course = Vec & {
  chase?: number;
  from?: number;
  speed: 1 | 2;
  arrived?: true;
  harvest?: { site: number; progress: number };
};
export interface Captain {
  xp?: number;
  origin?: number;
  islander?: true;
  local?: true;
  course?: Course;
  id: number;
  name: string;
  habit: HabitId;
  /** From 0 to 100. */
  loyalty: number;
  /** Coin they are owed. Paid each day while there is any. */
  owed: number;
  called: string;
  ship: Ship;
  /** The island they are at, or bound for, if there is a leg. */
  island: number;
  /** The way they are on, or null in a harbour. */
  leg: Leg | null;
  /** The tick they are ready to sail again. */
  ready: number;
  /** Unlike a stop to trade, the return from a refused crossing cannot be interrupted. */
  putBack?: true;
  /** What to do until told otherwise, or null if nobody has said. */
  order: Order | null;
  /** What a power has offered them to leave, and take the ship. */
  offer: { by: PowerId; coin: number; until: number } | null;
}

/** A way between two islands, and the ticks somebody left and gets there. */
export type Leg = Pick<Fleet, "from" | "left" | "lands"> & {
  /** World units per day at departure, before eating into the cargo. */
  pace?: number;
  /** An unguided frigate follows the rim for this whole leg. */
  rim?: true;
  /** The cargo's origin, if a diversion brought the ship to another island. */
  loaded?: number;
};

/** Selling voyage. The saved kind stays compatible with earlier voyages. */
export interface Supply {
  market: { sell: Good; buy?: Good; budget: number };
  kind: "supply";
  from: number;
  to: number;
}
export type Order =
  /** Sell at a visited market. */
  | Supply
  /** Keep raiders off every island the player has in a region. */
  | { kind: "patrol"; region: number }
  /** Sail with the player, and fight beside them. */
  | { kind: "escort" }
  /** Go after the shipping of a power the player is at war with. */
  | { kind: "raid"; on: PowerId };

/** Somebody looking for a ship to command. */
export type Applicant = Pick<Captain, "name" | "habit">;

/** Somebody else with plans for the planet. */
export interface Power {
  id: PowerId;
  coin: number;
  /** The island it is run from, or null once it has none left. */
  seat: number | null;
  /** What it thinks of the player, and of each of the others, from -100 to 100. */
  view: number;
  toward: Record<PowerId, number>;
  /** Whom it is at war with, other than the player. They always are with it too. */
  wars: PowerId[];
  /** What has been agreed with the player. */
  terms: Terms;
  /** What its envoy wants from the player, if one is waiting for an answer. */
  wants: Demand | null;
  /** The tick it next decides anything, and the one before which it won't hear the player again. */
  thinks: number;
  hears: number;
}

export interface Terms {
  kind: TermsKind;
  /** The tick a truce ends. Everything else lasts until somebody ends it. */
  until: number | null;
  /** Coin a day, who pays it, and the tick it stops. */
  tribute: { by: Side; coin: number; until: number } | null;
}

export interface Demand {
  what: "tribute" | "truce" | "pact";
  /** Coin a day, for tribute. */
  coin: number;
  until: number;
}

/** An island a power holds. */
export interface Domain {
  island: number;
  by: PowerId;
  /** What it could put up against an attack, in the same terms as a ship's strength. */
  strength: number;
  since: number;
}

export interface Fleet {
  id: number;
  by: PowerId;
  why: Errand;
  strength: number;
  from: number;
  to: number;
  /** The ticks it left and gets there. */
  left: number;
  lands: number;
  /** It has handed its coin over to the player already. */
  robbed?: boolean;
}

/** A ship of the player's with somebody else minding it. */
export interface LaidUp {
  called: string;
  ship: Ship;
  /** The island it is kept at. */
  island: number;
  /** The tick it is there and ready to sail. Until then it is being brought home. */
  ready: number;
  how: "kept" | "coming";
}

export interface Person {
  name: string;
  role: RoleId;
  trait: TraitId;
  /** Coin they are owed. Paid each day while there is any. */
  owed: number;
}

/** Something a queue can make: a recipe's worth, a hull, or the step up to a level of home's. */
export type Item =
  | { recipe: RecipeId }
  | { hull: HullId }
  | { level: number }
  /** Something to go by, for the ship the player is in when it is ordered. */
  | { drive: DriveId };

/**
 * An item on a queue. `ticks` is the work it still takes, which is done only while it is in hand:
 * among the first few not yet made, as many as there are benches. At 0 it is made. A hull is
 * launched and a level reached there and then; what a recipe makes waits on the queue, in nobody's
 * way, for the ship to come for it or for room in the stores.
 */
export type Job =
  | {
      recipe: RecipeId;
      ticks: number;
      /** How much of what it made is still waiting for room in the stores, once some has gone in. */
      left?: number;
    }
  /** With what the ship will be called. */
  | { hull: HullId; called: string; ticks: number }
  | { level: number; ticks: number }
  /** With what the ship it is for is called. No two of the player's have one name. */
  | { drive: DriveId; for: string; ticks: number };

/** An island that is yours for as long as you look after it. */
export interface Holding {
  /** The island this boat trades with. Null while waiting for a link. */
  link: number | null;
  linkedAt: number | null;
  island: number;
  how: "agreement" | "outpost" | "force";
  /** The tick it was taken. */
  since: number;
  stores: Goods;
  /** Its queue, as home has one. */
  jobs: Job[];
  /** From 100 down to 0, when it stops being yours. */
  stability: number;
  stage: Stage;
  /** The tick it last entered a worse stage, or was taken. The next one waits a while after this. */
  warned: number;
  /** Hands stationed there. */
  garrison: number;
  buildings: BuildingId[];
  building: { id: BuildingId; ready: number } | null;
  /** The tick you were last there. */
  visited: number;
  /** How far through its next provision it is, and how far along the next thing it makes (0 to 1). */
  meal: number;
  making: number;
  /** Whether the present hunger has been announced, and the tick before which no other will be. */
  saidHungry: boolean;
  quiet: number;
  /**
   * Raiders known to be on their way: when they land and how strong they are. With `by`, it is a
   * fleet of that power's, come to stay.
   */
  raid: { lands: number; strength: number; by?: PowerId } | null;
  /** The tick before which nobody will try again. */
  rested: number;
}

/** Somebody else's ship. It sails by the player's rules, on the same wind. */
export interface Boat {
  id: number;
  kind: BoatKind;
  name: string;
  ship: Ship;
  coin: number;
  /** Where it is going, and which port is there, if one is. */
  bound: (Vec & { island: number | null }) | null;
  mood: "sailing" | "chasing" | "fleeing";
  /** The tick until which it has had enough of the player: it won't hail, chase or be hailed. */
  shy: number;
  /** The power it sails for, and the number of the fleet it is, if either. */
  flag?: PowerId;
  fleet?: number;
  /**
   * The captain of the player's in command of it, if one is. Its ship is a copy of theirs, which is
   * brought up to date after a fight, and before the boat is out of sight.
   */
  captain?: number;
  /** The boat it hunts with, for a pirate that goes where another one does. */
  lead?: number;
}

export interface Meeting {
  via?: number;
  boat: number;
  /** Who hailed whom. */
  by: "you" | "them";
  /** Coin they want before they will let you go, if they are that sort. */
  toll: number | null;
  /** What has been tried already. Each is once a meeting. */
  talked: boolean;
  demanded: boolean;
}

export type Side = "you" | "them";
export type Part = "hull" | "rig";
/** What muskets are pointed at. */
export type Aim = "hull" | "rig" | "crew";
export type Target = "ship" | "rig" | "hold";
export type Weapon = "muskets" | "guns" | "chaser";

/** A ship in a fight. Its hull, rig and hands are the real ship's, and stay changed afterwards. */
export interface Fighter {
  side: Side;
  /** Which boat it is, or null for the player's own ship. */
  boat: number | null;
  at: Hex;
  facing: Facing;
  /** Movement left this turn, and what the turn began with. */
  moves: number;
  most: number;
  /** Whether it has taken its one action this turn. */
  acted: boolean;
  /** Standing firing orders, kept until changed for this ship. */
  target: Target;
  /** The enemy picked on the map, by place in the fight. */
  enemy?: number;
  /** Braced until its next turn. */
  braced: boolean;
  /** Hands aboard when the fight began. */
  began: number;
  /** How it left the fight, if it has. */
  out: "struck" | "fled" | "sunk" | null;
  /** A captain of the player's who has been left to get on with it, for the rest of the fight. */
  alone?: true;
}

export interface Battle {
  /** Land, among the hexes within FIELD.radius of the middle. */
  land: Hex[];
  /** Where the wind blows toward, and how hard (0 to 1). */
  wind: { to: Facing; strength: number };
  /** The current: every so many rounds, everything moves one hex. */
  drift: { to: Facing; every: number } | null;
  /**
   * The player's ship is always first, then the boat the fight began with, then whoever joined it.
   * A fighter's number is its place in this list.
   */
  fighters: Fighter[];
  /** Whose turn it is, as a place in the list. */
  turn: number;
  round: number;
  /** "spoils" once the other side is beaten and it is for the player to say what happens. */
  stage: "fight" | "spoils";
  /** The latest things that happened, oldest first. */
  log: BattleNote[];
  /** The machine, in the fight that is about it. Work beside it settles it. */
  works?: Works;
}

export interface Works {
  at: Hex;
  /** Turns of work done, and how many it takes. */
  done: number;
  needs: number;
}

/** The ship behind a fighter, and who sails it. Null for the player. */
export interface Entrant {
  ship: Ship;
  painted?: boolean;
  boat: Pick<Boat, "name" | "kind"> | null;
}

/** Something that happened in a fight. `who` and `at` are places in the list of fighters. */
export type BattleNote =
  | { what: "round"; round: number }
  | { what: "moved"; who: number; from: Hex; to: Hex; facing: Facing }
  | { what: "turned"; who: number; facing: Facing }
  | { what: "drifted"; who: number; from: Hex; to: Hex }
  /** `by` is left out for muskets, and `felled`, hands lost to a hit on the hull, if there were none. */
  | {
      what: "fired";
      who: number;
      at: number;
      by?: Weapon;
      aim: Aim;
      shots: number;
      hits: number;
      lost: number;
      felled?: number;
    }
  | { what: "braced"; who: number }
  | { what: "mended"; who: number; part: Part; by: number }
  | { what: "boarded"; who: number; at: number; won: boolean; lost: number; felled: number }
  | { what: "struck"; who: number }
  | { what: "sank"; who: number }
  /** Work done on the machine, and the machine moving somebody away from it. */
  | { what: "tended"; who: number; done: number; needs: number }
  | { what: "pushed"; who: number; from: Hex; to: Hex }
  | { what: "fled"; who: number };

/** One step of movement. */
export type Step = "ahead" | "port" | "starboard";

export type BattleAct =
  | { do: "sail"; path: Step[] }
  | { do: "aim"; target: Target }
  | { do: "aim"; at: number }
  /** Fire everything. A specific weapon or part also requires that shot to be legal. */
  | { do: "fire"; at: number; aim: Aim | "ship"; by?: Weapon }
  | { do: "brace" }
  | { do: "mend"; part: Part }
  | { do: "board"; at: number }
  /** Work on the machine, from beside it. */
  | { do: "tend" }
  /** Let the rest of a beaten pirate pack go. */
  | { do: "stop" }
  /** Leave over the edge of the map. */
  | { do: "flee" }
  /** Let a captain do as they think best with what is left of this turn, or of the whole fight. */
  | { do: "leave-to-them"; always?: boolean }
  /** End the turn. The other side then takes its own, all at once. */
  | { do: "end" };

/** What to do with a beaten ship. */
export type Spoils = "sink" | "loot" | "release" | "commandeer" | "send";

export interface HeldTrade {
  id: TradeId;
  /** The tick it ends by itself, if it does. */
  until: number | null;
  /** The island it wants to be taken to, if it does. */
  to: number | null;
}

export interface ClaimResponse {
  island: number;
  step: number | "welcome" | "altar" | "conflict" | "offer" | "victims";
  choice: number;
}
export type Command =
  | ConversationCommand
  | { type: "submarine"; action: "dive" | "fire" | "return" }
  | { type: "sea-buy"; drive: DriveId }
  | { type: "sea-buy"; item: string }
  | { type: "ur-buy"; what: UrPurchase }
  | { type: "rudder"; to: Rudder }
  | { type: "sail"; set: Sail }
  | { type: "anchor"; down: boolean }
  | { type: "work"; on: boolean }
  | { type: "patch" }
  | { type: "jettison"; good: Good; amount: number }
  | { type: "store" | "load"; good: Good; amount: number }
  /** The whole hold into the stores in reach, from the deck. */
  | { type: "stow" }
  /** These three put an item on the queue of the place the ship is at: craft, build-ship and improve. */
  | { type: "craft"; recipe: RecipeId }
  /**
   * Of the queue here, by place in it. An item not yet in hand can be moved among the others not
   * in hand, or taken off for all it cost. One in hand can only be abandoned, for nothing.
   */
  | { type: "move-job"; from: number; to: number }
  | { type: "take-off"; which: number }
  | { type: "abandon-job"; which: number }
  | { type: "repair" }
  | { type: "hire" }
  | { type: "settle"; trade: TradeId }
  /** In any port. */
  | { type: "buy" | "sell"; good: Good; amount: number }
  /** At sea, with another boat. */
  | { type: "hail"; boat: number }
  | { type: "talk" }
  | { type: "demand" }
  | { type: "pay-toll" }
  | { type: "barter"; way: "buy" | "sell"; good: Good; amount: number }
  | { type: "attack" }
  | { type: "part" }
  | { type: "thanks" }
  | { type: "battle"; act: BattleAct }
  /** `take` is cargo to bring along: from their hold when looting, from your old one when commandeering. */
  | { type: "spoils"; choose: Spoils; take: Partial<Goods> }
  /** Choose a trade link from anywhere. */
  | { type: "link"; island: number; to: number }
  /** At anchor beside an island. */
  | { type: "claim"; how: "agreement" | "outpost" }
  | ({ type: "respond" } & ClaimResponse)
  | { type: "assault" }
  | { type: "station"; hands: number }
  | { type: "build"; island?: number; building: BuildingId }
  /** At a connected depot: put the step up to its next level on the queue. */
  | { type: "improve" }
  /** In a harbour of yours. `which` is a place in the list of ships laid up. */
  | { type: "build-ship"; hull: HullId }
  | { type: "buy-skiff"; drive: StarterId }
  | { type: "first-drive"; drive: StarterId }
  | { type: "warehouse"; island?: number }
  | ({ type: "collector"; island?: number } & Source)
  | { type: "salvage"; wreck: number }
  | { type: "refit"; drive: DriveId }
  | { type: "take-ship"; which: number }
  | { type: "sell-ship"; which: number }
  | { type: "fit"; gear: Gear }
  | { type: "unfit"; gear: Gear }
  /** At a port with somebody looking for a berth. */
  | { type: "sign-on" }
  /** In any port: somebody with a name or, without a role, one of the other hands. */
  | { type: "dismiss"; role: RoleId | null }
  /** From anywhere. */
  | { type: "abandon"; island: number }
  /** Dealings with another power, by letter. The answer comes at once. */
  | { type: "introduce"; to: PowerId }
  | { type: "gift"; to: PowerId; coin: number }
  | { type: "propose"; to: PowerId; what: Proposal }
  | { type: "answer"; to: PowerId; yes: boolean }
  | { type: "declare"; on: PowerId }
  /** At a port with somebody looking for a ship. `which` is a place in the list of ships laid up. */
  | { type: "course"; id: number | null; to: Vec; speed: 1 | 2; site?: number; chase?: number }
  | { type: "work"; on: false; id: number | null }
  | { type: "resume"; id: number | null }
  | { type: "hire-captain"; which: number }
  /** By letter, from anywhere. */
  | { type: "order-captain"; id: number; order: Order | null }
  | { type: "match-offer"; id: number }
  /** By letter too, once the captain is at rest in a harbour of the player's. */
  | { type: "promote"; id: number; which: number }
  | { type: "pay-off"; id: number }
  /** At anchor beside the hub, once it is open. */
  | { type: "go-down" }
  | { type: "answer-machine"; answer: AnswerId }
  /** The card that is up. `choice` is a place in its list. */
  | { type: "choose"; choice: number }
  /** A lesson has been read, and isn't given again. */
  | { type: "learn"; lesson: LessonId }
  /** One of the two that a level brings. There is no changing it afterwards. */
  | { type: "perk"; id: PerkId }
  /** At anchor beside old machinery. */
  | { type: "feed"; relic: number }
  /** Go up a level, for the asking. Refused in any game but a test game. */
  | { type: "test-level" }
  | { type: "test-island"; island: number };

/** What the player can ask of a power. Tribute can be offered, or asked for. */
export type Proposal = "peace" | "truce" | "pact" | "pay" | "be-paid";

/** Why an order couldn't be carried out. */
export type Refusal =
  | "not-in-port"
  | "short"
  | "busy"
  | "fitted"
  | "no-sails"
  | "part"
  | "no-part"
  | "crew-full"
  | "no-site"
  | "site-shut"
  | "not-stopped"
  | "sound-enough"
  | "no-coin"
  | "hold-full"
  | "engaged"
  | "too-far"
  | "slow-hail"
  | "home-border"
  | "shy"
  | "unarmed"
  | "not-now"
  | "not-yours"
  | "goodwill"
  | "on-guard"
  | "no-hands"
  | "built"
  | "no-room"
  | "too-small"
  | "no-slot"
  | "no-yard"
  | "no-harbour"
  | "at-war"
  | "pact"
  | "too-soon"
  | "too-heavy"
  | "not-home"
  | "improving"
  | "top-level"
  | "not-ruled"
  | "served"
  | "sealed"
  /** The queue has no room for it, the player's level is too low for it, or it is already in hand. */
  | "queue-full"
  | "level"
  | "started"
  | "too-deep"
  /** That choice has been made. */
  | "chosen"
  /** It is something only a test game does. */
  | "not-a-test";

/** How a captain feels about it all. */
export type CaptainMood = "content" | "sour" | "for-sale";

export type Mood = 0 | 1 | 2;

export type GameEvent =
  | { type: "claim-log"; text: string }
  | { type: "aground"; island: number; damage: number }
  | { type: "anchor-dragged" }
  | { type: "entered-region"; region: number }
  | { type: "lost-over-rim" }
  | { type: "sunk" }
  /** Lost to water too deep for the ship. */
  | { type: "foundered" }
  | { type: "deep-ahead" }
  | { type: "too-deep"; depth: Depth }
  | { type: "turned-back" }
  | { type: "deep-left" }
  | { type: "holed" }
  | { type: "hungry" }
  /** The fuel aboard has come to a warning, or the battery: there is little left, or none. */
  | { type: "supply"; left: "low" | "out" }
  /** What it burns best has run out, and it will burn this instead. */
  | { type: "burning"; good: Good }
  | { type: "refused"; why: Refusal }
  | { type: "hold-full" }
  | { type: "site-empty"; site: number }
  | { type: "site-mood"; site: number; mood: Mood }
  | { type: "site-shut"; site: number }
  | { type: "find"; good: Good }
  | { type: "trade"; trade: TradeId }
  | { type: "trade-over"; trade: TradeId }
  | { type: "job-done"; recipe: RecipeId }
  /** The player has reached this level. */
  | { type: "level"; level: number }
  /** The hold was put in the stores. `left` is what there was no room for. */
  | { type: "stowed"; stored: Partial<Goods>; left: Partial<Goods>; loaded?: Partial<Goods> }
  | { type: "bought"; good: Good; amount: number; coin: number }
  | { type: "sold"; good: Good; amount: number; coin: number }
  /** Another boat wants a word. Time stops. */
  | { type: "hailed"; boat: number; toll: number | null }
  /** Something heard from another boat, now on the chart. */
  | { type: "rumour"; island: number }
  /** With what is moving the prices of a port, if that is what they talked about. */
  | { type: "gossip"; news?: PortNews }
  /** They handed over coin rather than fight, or would not. */
  | { type: "gave-in"; boat: number; coin: number }
  | { type: "stood-up"; boat: number }
  | { type: "parted"; boat: number }
  /**
   * `start` and `ships` are copies of how it all was before anyone moved, one ship for each fighter,
   * so the opening turn can be played back even if it was also the last.
   */
  | { type: "battle-joined"; boat: number; first: Side; start: Battle; ships: Entrant[] }
  | { type: "battle"; note: BattleNote }
  /** "won" leads to spoils; the others end it. "lost" costs the ship. "tended" is winning by work. */
  /** With the captains who were in it beside the player, if any were. */
  | {
      type: "battle-over";
      how: "won" | "lost" | "fled" | "they-fled" | "they-sank" | "tended";
      captains?: number[];
    }
  | { type: "spoils"; choose: Spoils; boat: number }
  | { type: "claimed"; island: number; how: Holding["how"] }
  /** `why` is null if you let it go yourself, or else says who has it now. */
  | { type: "holding-lost"; island: number; why: "revolt" | PowerId | null; ships?: string[] }
  | { type: "stage"; island: number; stage: Stage; worse: boolean }
  | { type: "holding-hungry"; island: number }
  | { type: "built"; island: number; building: BuildingId }
  /** Home has reached this level. */
  | { type: "improved"; level: number }
  | { type: "made-at"; island: number; recipe: RecipeId }
  | { type: "raid-coming"; island: number; days: number; strength: number; by?: PowerId }
  | { type: "raid"; island: number; held: boolean; hands: number; lost: Partial<Goods> }
  /** A new ship is ready, or a prize has been brought in. */
  | { type: "launched"; called: string; hull: HullId; island: number }
  | { type: "brought-in"; called: string; hull: HullId; island: number }
  /** The player's ship goes by something else from now on. */
  | { type: "refitted"; called: string; drive: DriveId }
  | { type: "found-gadget"; gear: Gear }
  /** What an engine was made round is back in the locker, as nothing goes by that engine any more. */
  | { type: "part-saved"; gear: Gear }
  | { type: "signed-on"; role: RoleId }
  | { type: "person-lost"; person: Person; how: "fight" | "unpaid" }
  | { type: "unpaid" }
  | { type: "region-won"; region: number }
  | { type: "region-lost"; region: number }
  /** An office has begun looking after its region, or stopped. "lost" is the office itself. */
  | { type: "office-open"; region: number }
  | { type: "office-shut"; region: number; why: "coin" | "region" | "unrest" | "lost" }
  /** Before long there will be no coin to pay them all with. */
  | { type: "office-pay"; days: number }
  /** News of the other powers. `from` is who had it before, if a power did. */
  | { type: "taken"; by: PowerId; island: number; from: PowerId | null }
  | { type: "fell"; power: PowerId }
  | { type: "powers-war"; between: [PowerId, PowerId] }
  | { type: "powers-peace"; between: [PowerId, PowerId] }
  /** What is agreed with the player has changed, and who changed it. */
  | { type: "terms"; power: PowerId; kind: TermsKind; by: Side }
  | { type: "tribute"; power: PowerId; by: Side; coin: number }
  | { type: "tribute-over"; power: PowerId; paid: boolean }
  | { type: "envoy"; power: PowerId; wants: Demand }
  /** Of captains. "mood" is news only when it changes. */
  | { type: "captain-hired"; id: number }
  | { type: "captain-mood"; id: number; mood: CaptainMood }
  | { type: "captain-offer"; id: number; by: PowerId; coin: number }
  /** `ship` is false if they brought it back. */
  | { type: "captain-gone"; name: string; called: string; by: PowerId | null; ship: boolean }
  | { type: "captain-raid"; id: number; on: PowerId; won: boolean; coin: number }
  | { type: "captain-sunk"; name: string; called: string }
  /** What they had been told to do is over, by itself: an island it was about is lost, or the war is. */
  | { type: "captain-idle"; id: number; why: "island" | "peace" | "deep" }
  /** Of the hub. `alarmed` are the powers that minded. "hub-shut" is having to come back another day. */
  | { type: "hub-open"; alarmed: PowerId[] }
  | { type: "hub-cleared" }
  | { type: "hub-shut"; days: number }
  | { type: "hub-asks" }
  | { type: "won"; answer: AnswerId }
  /** A card has come up, and what came of it. `other` is whether chance took it the other way. */
  | { type: "tale"; id: TaleId }
  | { type: "told"; id: TaleId; choice: number; other: boolean; came: Came }
  /** Of the edge: something seen for the first time, and something it did to the ship. */
  | { type: "hazard-seen"; hazard: number }
  | { type: "hazard"; hazard: number; hull: number; rig: number }
  | { type: "relic-seen"; relic: number }
  | { type: "relic-fed"; relic: number }
  | { type: "relic-stopped"; relic: number }
  | { type: "beast-seen"; beast: BeastKind }
  | { type: "beast-gone"; beast: BeastKind }
  | { type: "beast-ate"; beast: BeastKind; good: Good; amount: number }
  /** It has been given enough, has brought something up, is about to go, or took the player along. */
  | { type: "beast-fed"; beast: BeastKind }
  | { type: "beast-brought"; beast: BeastKind; good: Good }
  | { type: "beast-leaving"; beast: BeastKind }
  | { type: "carried-off"; beast: BeastKind }
  /** Of storms. `from` is which way it is from the ship, and the rest is what it cost, in points. */
  | { type: "clay"; clean: boolean }
  | { type: "storm-coming"; dust?: true; strength: number; from: number }
  | { type: "storm-here"; strength: number }
  | { type: "storm-rips" }
  | { type: "storm-hurts" }
  | { type: "storm-over"; rig: number; hull: number }
  /** Only from ports the player has seen. */
  | ({ type: "port-news" } & PortNews)
  /** What a power says to a gift, or to something the player proposed. */
  | { type: "answered"; power: PowerId; to: "gift" | Proposal; yes: boolean };

/** Something has moved the price of a good in a port, up if `times` is over 1. */
export interface PortNews {
  island: number;
  what: NewsId;
  good: Good;
  times: number;
}

export const refuse = (why: Refusal): GameEvent[] => [{ type: "refused", why }];

export function secondsOf(game: Pick<Game, "tick">): number {
  return game.tick / TICKS_PER_SECOND;
}

const daysOf = (game: Pick<Game, "tick">) => secondsOf(game) / DAY_SECONDS;

export function dayOf(game: Pick<Game, "tick"> & Partial<Pick<Game, "seas">>): number {
  const skipped = Object.values(game.seas ?? {}).reduce(
    (days, m) => days + Number(m.facts.calendarDays ?? 0),
    0,
  );
  return Math.floor(daysOf(game)) + 1 + skipped;
}

export function longNight(game: Partial<Pick<Game, "seas">>, region: string | undefined) {
  if (region !== smallHours) return false;
  const end = game.seas?.[smallHours]?.facts.ending;
  return !end || end === "goat";
}
export function isNight(
  game: Pick<Game, "tick"> & Partial<Pick<Game, "seas" | "region" | "world" | "ship">>,
): boolean {
  const region = game.region === undefined ? undefined : game.world?.regions[game.region];
  if (region?.name === divided && game.ship) return game.ship.x < region.x + join.offset;
  return (
    daysOf(game) % 1 >= DAYLIGHT ||
    (game.region !== undefined && longNight(game, game.world?.regions[game.region]?.name))
  );
}

/** Whether time at sea is stopped, waiting for the player to finish something. */
export const isHeld = (
  game: Pick<Game, "meeting" | "battle" | "tale" | "hub" | "claims" | "memory">,
): boolean =>
  game.memory.active !== null ||
  game.memory.read !== null ||
  game.claims.reply !== null ||
  game.claims.altar !== null ||
  game.meeting !== null ||
  game.battle !== null ||
  game.tale !== null ||
  game.hub.stage === "asking";

export function boatById(game: Pick<Game, "boats">, id: number): Boat {
  const boat = game.boats.find((b) => b.id === id);
  if (!boat) throw new Error(`no boat ${id}`);
  return boat;
}

export function ticksIn(days: number): number {
  return Math.round(days * DAY_SECONDS * TICKS_PER_SECOND);
}
