import { ARCADIA } from "../content/arcadia";
import { SEA_CLAIMS } from "../content/claiming";
import { DEEP } from "../content/deep";
import type { StarterId } from "../content/drives";
import { HAPPENS } from "../content/events";
import type { Good } from "../content/goods";
import { HULLS } from "../content/hulls";
import { LEVELS } from "../content/levels";
import { PLANET } from "../content/planet";
import { EDEN } from "../content/seas/reasonable";
import { CREW, DAYLIGHT, DISC, HULL, SEED_LENGTH, SLOW_TICKS, START } from "../content/tuning";
import { fight, startBattle, takeSpoils } from "./battle";
import { passBeasts, throwFood } from "./beasts";
import { newShip } from "./berth";
import { afterGuard, blockade, runLine } from "./blockade";
import { christen, passBoats } from "./boats";
import { hireCaptain, matchOffer, orderCaptain, passCaptains, payOff, promote } from "./captains";
import { noGoods, settleFuel } from "./cargo";
import { awayFromShip, firstLanding, passClaims, respond } from "./claiming";
import { giveCourse, hailOnArrival, pilotCourse } from "./course";
import { hasSailed } from "./crews";
import { answer, declare, gift, introduce, passTerms, propose } from "./dealings";
import { crossingBar, lostAtSea, noteBlessings } from "./deep-passage";
import { depthRisk, passDepth, passLeak, returningHome, tooDeepAt } from "./deeps";
import { passDrive } from "./drives";
import { heed, passEvents, rest } from "./events";
import { gain } from "./experience";
import { buildShip, buySkiff, passFleet, putOn, sellShip, takeOff, takeShip } from "./fleet";
import { passCompany } from "./forays";
import { thePlanet } from "./frozen";
import { dist } from "./geometry";
import { anchorOf, handlingOf } from "./handling";
import { improve } from "./harbour";
import { abandon, build, claim, station } from "./holdings";
import { answerMachine, goDown, passHub, sealed, settleHub } from "./hub";
import { invest, passCollectors } from "./industry";
import { postGuards } from "./inner";
import { landAtAnchor } from "./landing";
import { loseShip, lostCargo } from "./loss";
import { buy, passPorts, sell } from "./market";
import { attack, barter, demand, hail, part, payToll, talk } from "./meeting";
import { freshNeon, passNeon, type Watched } from "./neon";
import { link } from "./network";
import { passNews } from "./news";
import { dismiss, passPeople, signOn, walkOut } from "./people";
import { choosePerk } from "./perks";
import { craft, hire, inPort, isLeaking, load, repair, settle, store, stow } from "./port";
import { meetNeighbours, passPowers, type Realms, seatPowers } from "./powers";
import { abandonJob, moveJob, passQueues, unqueue } from "./queue";
import { assault, passRaids, settleStake } from "./raids";
import { reasonable } from "./reasonableSea";
import { orderRefit } from "./refits";
import { onRim } from "./regions";
import { feed, passRim, weather } from "./rim";
import { seedRng } from "./rng";
import { syncRoster } from "./roster";
import { canAnchor, type Impact, sail } from "./sailing";
import { remember, written } from "./sea-memory";
import { seaTools } from "./sea-tools";
import { passageOfAdmiral } from "./seas/admiral";
import { dayOff } from "./seas/blue-effects";
import { diver } from "./seas/dive";
import { marketWater, stopAtRail } from "./seas/edge-water";
import { passWater } from "./seas/greenwood-water";
import { passIce } from "./seas/kopekiya-water";
import { marginalia } from "./seas/much-obliged-water";
import { thank } from "./seas/pleasure";
import { diveOrder, passDive } from "./seas/submarine";
import { lookAround, passSites, startWork, work } from "./sites";
import { clearSky, fillSky, passSky } from "./sky";
import { passHoldings } from "./stability";
import {
  type Command,
  type Game,
  type GameEvent,
  isHeld,
  refuse,
  secondsOf,
  ticksIn,
} from "./state";
import { passStorms, watchSky } from "./storm";
import { addStories } from "./story";
import { choose, passTales } from "./tales";
import { levelUp, startInSea, testIsland, topUp } from "./testing";
import { effectsOf, passTrades } from "./trades";
import { buyAtSea, buyOnShore } from "./ur-goods";
import { talk as converse, freshMemory, rememberPassage } from "./ur-people";
import { atCoast, generateWorld, islandById, regionAt, type World } from "./world";
import { salvage } from "./wrecks";

export { handlingOf } from "./handling";
export type { Command, Game, GameEvent } from "./state";
export { dayOf, isNight, secondsOf } from "./state";

/**
 * What a player begins: a game on the planet everybody plays on (D-071), with luck of its own. The
 * same for everybody are the land, what it is called, what there is on it and in the water, home, the
 * wind, and where the powers have their seats. Everything that is drawn by chance goes by `luck`: the
 * sky, who else is afloat, what the powers think and do, the news and what it does to prices, fights,
 * events, and what ships are called.
 * A test game begins the same, and never runs short: see testing.ts.
 */
export function embark(luck: string, drive: StarterId = "sail", testing = false): Game {
  const { world, realms } = readyPlanet();
  return begin(`${PLANET.mark}${luck}`, world, drive, testing, realms);
}

function readyPlanet() {
  const planet = thePlanet();
  addStories(planet.world);
  return planet;
}

/** A fresh test game for trying a sea's story, with the same planet as an ordinary start. */
export function embarkInSea(luck: string, region: number): Game {
  const { world, realms } = readyPlanet();
  return begin(`${PLANET.mark}${luck}`, world, "sail", true, realms, region);
}

/** A game on a planet made from its name, as all of them were once. For tests and bots. */
export function newGame(name: string, drive: StarterId = "sail", testing = false): Game {
  const seed = name.slice(0, SEED_LENGTH);
  return begin(seed, generateWorld(seed), drive, testing);
}

function begin(
  seed: string,
  world: World,
  drive: StarterId,
  testing: boolean,
  realms?: Realms,
  sea?: number,
): Game {
  const tick = sea === undefined ? 0 : ticksIn(DAYLIGHT / 2);
  const home = islandById(world, world.home);
  const ship = newShip(world, home, 0, START.provisions, "skiff", drive);
  if (drive === "steam") ship.hold.coal = START.coal;
  const game: Game = {
    seed,
    player: null,
    gender: "neither",
    visitedMarkets: [],
    rng: seedRng(`play:${seed}`),
    neon: freshNeon(seed, world.islands),
    tick,
    world,
    home: home.id,
    ship,
    region: regionAt(world, ship).id,
    started: drive,
    firstDrive: false,
    industry: [],
    wrecks: [],
    losses: 0,
    stores: noGoods(),
    jobs: [],
    xp: 0,
    perks: [],
    work: null,
    trades: [],
    coin: START.coin,
    boats: [],
    nextBoat: 1,
    quiet: 0,
    meeting: null,
    battle: null,
    stake: null,
    holdings: [],
    memory: freshMemory(),
    seas: {},
    inner: { guards: {}, open: [], broken: [], sellers: [], launched: false },
    deep: { order: [], legacy: false, sent: false, lost: false, shore: null },
    claims: {
      problems: [],
      things: [],
      forced: [],
      conflicts: [],
      burned: [],
      altar: null,
      rites: null,
      reply: null,
    },
    offices: { home: null, open: [] },
    wary: [],
    called: christen(seed),
    laidUp: [],
    locker: [],
    people: [],
    powers: [],
    domains: [],
    fleets: [],
    nextFleet: 1,
    captains: [],
    nextCaptain: 1,
    harbour: { level: 1, market: null },
    hub: sealed(),
    beasts: [],
    nextBeast: 1,
    tale: null,
    told: {},
    nextEvent: tick + ticksIn(HAPPENS.first),
    taught: [],
    sky: clearSky(seed),
    testing,
  };
  topUp(game);
  Object.assign(game, seatPowers(game, realms));
  game.inner.guards = postGuards(game);
  fillSky(game);
  home.seen = true;
  if (sea !== undefined) startInSea(game, sea);
  lookAround(game);
  game.claimedSkiffs = [];
  syncRoster(game);
  return game;
}

/** The orders that make sense alongside another boat, or in a fight. Letting go of the tiller always does. */
const WHILE_HELD: ReadonlySet<Command["type"]> = new Set([
  "rudder",
  "talk",
  "demand",
  "pay-toll",
  "barter",
  "attack",
  "part",
  "battle",
  "thanks",
  "spoils",
  "choose",
  "learn",
  "answer-machine",
]);

/** What needs somebody ashore. The priests see them first. */
const ASHORE: ReadonlySet<Command["type"]> = new Set([
  "work",
  "sea-buy",
  "ur-buy",
  "buy",
  "sell",
  "repair",
  "hire",
  "fit",
  "unfit",
  "refit",
  "sign-on",
  "buy-skiff",
]);

/**
 * Carry out one order. It counts at once, even while time is stopped. A test game is made good
 * after it, whatever it was and however it went.
 */
export function obey(game: Game, command: Command): GameEvent[] {
  settleFuel(game.ship);
  const anchored = game.ship.anchored && game.ship;
  const events = carryOut(game, command);
  if (anchored === game.ship && !game.ship.anchored) {
    const land = game.world.islands.find((i) => atCoast(i, game.ship));
    const sea = land && game.world.regions[land.region];
    if (land && sea && onRim(sea)) game.deep.shore = land.id;
  }
  // An opponent taking the first turn can finish a fight in the order that starts it.
  const end = events.find((e) => e.type === "battle-over");
  const how =
    end?.how ??
    (!game.battle && events.some((e) => e.type === "spoils")
      ? "spoils"
      : command.type === "battle" &&
          events.some((e) => e.type === "battle" && e.note.what === "round")
        ? "round"
        : null);
  if (how)
    for (const sea of SEA_CLAIMS)
      if (game.seas[sea.sea]) events.push(...(sea.onBattle?.(game, how, seaTools()) ?? []));
  settleFuel(game.ship);
  topUp(game);
  if (events[0]?.type !== "refused") syncRoster(game);
  noteBlessings(game, events);
  return events;
}

function carryOut(game: Game, command: Command): GameEvent[] {
  const { ship } = game;
  if (
    !isHeld(game) &&
    command.type !== "respond" &&
    command.type !== "conversation" &&
    awayFromShip(game)
  )
    return refuse("engaged");
  if (
    (game.claims.altar !== null || game.claims.reply) &&
    !(command.type === "rudder" && command.to === 0)
  )
    return command.type === "respond" ? respond(game, command) : refuse("engaged");
  if (
    (game.memory.active || game.memory.read) &&
    !(command.type === "rudder" && command.to === 0)
  ) {
    if (game.memory.read && command.type === "respond") return respond(game, command);
    return command.type === "conversation" ? converse(game, command) : refuse("engaged");
  }
  if (isHeld(game)) {
    if (
      game.meeting?.via !== undefined &&
      !["talk", "part", "rudder", "learn"].includes(command.type)
    )
      return refuse("engaged");
    if (!WHILE_HELD.has(command.type)) return refuse("engaged");
    // Whatever this is about, it may be the end of it.
    rest(game);
  }
  if (
    game.inner.ram &&
    !game.battle &&
    command.type !== "sail" &&
    command.type !== "rudder" &&
    command.type !== "learn"
  )
    return refuse("engaged");
  if (diver(game) && !isHeld(game)) return diveOrder(game, command, seaTools());
  if (ASHORE.has(command.type) && firstLanding(game)) return refuse("engaged");
  switch (command.type) {
    case "conversation":
      return converse(game, command);
    case "course":
    case "resume":
      return giveCourse(game, command);
    case "rudder":
      if (command.to !== 0) {
        if (game.course?.harvest) game.work = null;
        delete game.course;
      }
      ship.rudder = command.to;
      return [];
    case "sail":
      if (game.course?.harvest) game.work = null;
      delete game.course;
      ship.sail = command.set;
      return command.set > 0 ? weighAnchor(game) : [];
    case "anchor": {
      delete game.course;
      if (!command.down) return weighAnchor(game);
      if (!canAnchor(game.world, ship, anchorOf(game))) return [{ type: "anchor-dragged" }];
      // It stops the boat there and then. Kept speed would make a stop in port free.
      Object.assign(ship, { anchored: true, sail: 0, speed: 0 });
      return landAtAnchor(game);
    }
    case "work":
      if ("id" in command) return giveCourse(game, command);
      if (game.course?.harvest) delete game.course;
      if (command.on) return startWork(game);
      game.work = null;
      return [];
    case "patch":
      return patch(game);
    case "jettison":
      return jettison(game, command.good, command.amount);
    case "store":
      return store(game, command.good, command.amount);
    case "load":
      return load(game, command.good, command.amount);
    case "stow":
      return stow(game);
    case "craft":
      return craft(game, command.recipe);
    case "move-job":
      return moveJob(game, command.from, command.to);
    case "take-off":
      return unqueue(game, command.which);
    case "abandon-job":
      return abandonJob(game, command.which);
    case "repair":
      return repair(game);
    case "hire":
      return hire(game);
    case "settle":
      return settle(game, command.trade);
    case "sea-buy":
      return buyAtSea(game, command);
    case "ur-buy":
      return buyOnShore(game, command.what);
    case "buy":
      return buy(game, command.good, command.amount);
    case "sell":
      return sell(game, command.good, command.amount);
    case "hail":
      return hail(game, command.boat);
    case "talk":
      return talk(game);
    case "demand":
      return demand(game);
    case "pay-toll":
      return payToll(game);
    case "barter":
      return barter(game, command.way, command.good, command.amount);
    case "attack":
      return attack(game);
    case "part":
      return part(game);
    case "thanks":
      return thank(game);
    case "battle":
      return settled(game, fight(game, command.act));
    case "spoils":
      return settled(game, takeSpoils(game, command.choose, command.take));
    case "link":
      return link(game, command.island, command.to);
    case "claim":
      return claim(game, command.how);
    case "respond":
      return respond(game, command);
    case "assault":
      return assault(game);
    case "station":
      return station(game, command.hands);
    case "build":
      return build(game, command.building, command.island);
    case "improve":
      return improve(game);
    case "build-ship":
      return buildShip(game, command.hull);
    case "buy-skiff":
      return buySkiff(game, command.drive);
    case "first-drive":
      return refuse("not-now");
    case "warehouse":
      return invest(game, undefined, command.island);
    case "collector":
      return invest(game, command, command.island);
    case "salvage":
      return salvage(game, command.wreck);
    case "refit":
      return orderRefit(game, command.drive);
    case "take-ship":
      return takeShip(game, command.which);
    case "sell-ship":
      return sellShip(game, command.which);
    case "fit":
      return putOn(game, command.gear);
    case "unfit":
      return takeOff(game, command.gear);
    case "sign-on":
      return signOn(game);
    case "dismiss":
      return dismiss(game, command.role);
    case "abandon":
      return abandon(game, command.island);
    case "introduce":
      return introduce(game, command.to);
    case "gift":
      return gift(game, command.to, command.coin);
    case "propose":
      return propose(game, command.to, command.what);
    case "answer":
      return answer(game, command.to, command.yes);
    case "declare":
      return declare(game, command.on);
    case "hire-captain":
      return hireCaptain(game, command.which);
    case "order-captain":
      return orderCaptain(game, command.id, command.order);
    case "match-offer":
      return matchOffer(game, command.id);
    case "promote":
      return promote(game, command.id, command.which);
    case "pay-off":
      return payOff(game, command.id);
    case "go-down":
      return goDown(game);
    case "answer-machine":
      return answerMachine(game, command.answer);
    case "choose":
      return choose(game, command.choice);
    case "learn":
      if (!game.taught.includes(command.lesson)) game.taught.push(command.lesson);
      return [];
    case "perk":
      return choosePerk(game, command.id);
    case "feed":
      return feed(game, command.relic);
    case "test-level":
      return levelUp(game);
    case "submarine":
      return diveOrder(game, command, seaTools());
    case "test-island":
      return testIsland(game, command.island);
  }
}

/** Once a fight over an island is done with, somebody has the island. The same goes for the hub. */
function settled(game: Game, events: GameEvent[]): GameEvent[] {
  if (game.inner.ram) return [...events, ...afterGuard(game, events)];
  if (game.hub.fight && !game.battle) return [...events, ...settleHub(game, events)];
  return game.stake && !game.battle ? [...events, ...settleStake(game, events)] : events;
}

function weighAnchor(game: Game): GameEvent[] {
  const events = walkOut(game);

  game.ship.anchored = false;
  game.work = null;
  return events;
}

/** Over the side with it. Food may be missed by nobody aboard and still be noticed. */
function jettison(game: Game, good: Good, amount: number): GameEvent[] {
  const thrown = Math.min(amount, game.ship.hold[good]);
  game.ship.hold[good] -= thrown;
  lostCargo(game, good, thrown);
  return good === "provisions" ? throwFood(game, thrown) : [];
}

/** A quick mend at sea: enough to keep the water out. */
function patch(game: Game): GameEvent[] {
  const { ship } = game;
  const { timber, mends, upTo, still } = HULL.patch;
  if (ship.hull >= upTo) return refuse("sound-enough");
  if (tooDeepAt(game) > 0) return refuse("too-deep");
  if (ship.speed > still) return refuse("not-stopped");
  // Nothing takes goods in a test game.
  if (!game.testing) {
    if (ship.hold.timber < timber) return refuse("short");
    ship.hold.timber -= timber;
  }
  ship.hull = Math.min(upTo, ship.hull + mends);
  return [];
}

/**
 * Obey the commands, then advance the game one tick in place. Returns what happened.
 * While two boats are talking or fighting, orders still count but no time passes.
 */
export function step(game: Game, commands: readonly Command[], view?: Watched): GameEvent[] {
  const before = game.tick;
  const events = advance(game, commands);
  if (game.tick !== before) {
    passNeon(game, view);
    if (game.claims.conflicts.length) noteBlessings(game, events);
    events.push(...marginalia(game, view));
  }
  syncRoster(game, true);
  return events;
}

/** At the line, time passes for the rest of the world without another encounter. */
function atLine(game: Game, events: GameEvent[]) {
  if (game.wrecks.length) game.wrecks = game.wrecks.filter((w) => w.until > game.tick);
  passSky(game);
  passWorld(game, events, true, true);
  events.push(...passBoats(game, false));
  return events;
}

function advance(game: Game, commands: readonly Command[]): GameEvent[] {
  const events = commands.flatMap((c) => obey(game, c));
  if (isHeld(game)) return events;
  const { ship, world } = game;
  if (game.inner.ram) {
    game.tick++;
    events.push(...runLine(game));
    if (!game.inner.ram) meetNeighbours(game);
    return atLine(game, events);
  }
  const from = { x: ship.x, y: ship.y };
  if (game.course) events.push(...pilotCourse(game, ship, game.course));
  const risk = depthRisk(game);
  const hit = sail(ship, world, secondsOf(game), handlingOf(game));
  game.tick++;
  stopAtRail(game, ship);
  const bar = crossingBar(game, ship, from, ship);
  if (bar === "blockade") {
    events.push(...blockade(game, from));
    return game.battle ? events : atLine(game, events);
  }
  if (game.wrecks.length) game.wrecks = game.wrecks.filter((w) => w.until > game.tick);
  const far = dist(from, ship);
  events.push(...gain(game, (far / LEVELS.mile) * LEVELS.earns.sailed));
  hasSailed(ship, far);

  const spare = ship.hull < HULL.holed && returningHome(game, from);
  const sailed = game.tick;
  const lost = lostAtSea(game, from, bar);
  const depth = lost ? [] : passDepth(game, risk, from);
  if (lost || depth.some((e) => e.type === "turned-back")) {
    if (lost) game.tick += ticksIn(DEEP.days) - 1;
    game.region = regionAt(world, ship).id;
    events.push(...depth);
    // The crossing charged the flagship through this tick. Run the intervening
    // ticks in order, including the one just sailed, without another helm turn.
    return passDelay(game, events, sailed, lost);
  }
  const sailedTo = { x: ship.x, y: ship.y };
  events.push(...passDrive(game), ...passWater(game));
  if (hit) events.push(...collide(game, hit));
  events.push(...passIce(game), ...weather(game));
  passSky(game);
  events.push(...passStorms(game));
  const sea = written(world, game.region);
  if (sea?.onSail) {
    remember(game, sea);
    events.push(...sea.onSail(game));
  }
  events.push(...depth);
  // A leak must not finish the last point spared on a homeward passage, even
  // on the tick she reaches the shelf. Other damage has already been applied.
  if (isLeaking(game)) {
    let rate = 1;
    for (const sea of SEA_CLAIMS)
      if (sea.leak && game.seas[sea.sea]) rate *= sea.leak(game, events);
    passLeak(ship, spare, rate);
  }
  if (Math.hypot(ship.x, ship.y) > DISC.radius) return [...events, ...lose(game, "lost-over-rim")];
  if (ship.hull <= 0 && islandById(world, world.home).name === ARCADIA && reasonable(world, ship))
    ship.hull = EDEN.afloat;
  if (ship.hull <= 0) return [...events, ...lose(game, tooDeepAt(game) > 0 ? "foundered" : "sunk")];

  passWorld(game, events, false);
  // A tow or the Visitor can move her after the helm has had its turn.
  if (game.ship === ship && (ship.x !== sailedTo.x || ship.y !== sailedTo.y)) {
    const late = crossingBar(game, ship, sailedTo, ship);
    if (late === "blockade") {
      events.push(...blockade(game, sailedTo));
      return events;
    }
    if (lostAtSea(game, sailedTo, late)) {
      game.region = regionAt(world, ship).id;
      game.tick += ticksIn(DEEP.days) - 1;
      return passDelay(game, events, sailed + 1, true);
    }
  }
  if (game.ship.drive === "steam") settleFuel(game.ship);

  // A raid can have cost the player that ship.
  const region = regionAt(world, game.ship).id;
  events.push(...marketWater(game, region));
  if (region !== game.region) {
    game.region = region;
    meetNeighbours(game);
    events.push({ type: "entered-region", region });
  }
  // Last, because being hailed stops time. A raid may have stopped it already.
  if (isHeld(game)) return events;
  if (diver(game)) return [...events, ...passBoats(game, false)];
  const admiral = passageOfAdmiral(game);
  if (admiral) events.push(...startBattle(game, admiral.id, "them"));
  if (isHeld(game)) return events;
  events.push(...passBoats(game), ...hailOnArrival(game, hail));
  heed(game, events);
  if (!isHeld(game) && game.tick % SLOW_TICKS === 0) {
    events.push(...passTales(game));
    if (!isHeld(game)) events.push(...passEvents(game, SLOW_TICKS / ticksIn(1)));
  }
  return events;
}

function passDelay(game: Game, events: GameEvent[], first: number, lost: boolean) {
  const until = game.tick;
  for (let tick = first; tick <= until; tick++) {
    game.tick = tick;
    if (game.wrecks.length) game.wrecks = game.wrecks.filter((w) => w.until > tick);
    passSky(game);
    passWorld(game, events, true, lost);
    events.push(...passBoats(game, false));
  }
  return events;
}

/** During a refusal the flagship is out of play. Other ships and islands keep their clocks. */
function passWorld(game: Game, events: GameEvent[], away: boolean, lost = false) {
  rememberPassage(game);
  if (!lost) {
    if (diver(game)) events.push(...passDive(game, seaTools()));
    events.push(...passClaims(game));
  }
  if (game.tick % SLOW_TICKS === 0) {
    const days = SLOW_TICKS / ticksIn(1);
    if (!away) {
      events.push(...eat(game, days));
      mendSelf(game, days);
    }
    passSites(game, days);
    passCollectors(game);
    passPorts(game, days);
    events.push(...passHoldings(game, days), ...passRaids(game, days, away));
    events.push(...passPeople(game, days), ...passFleet(game));
    events.push(...passCaptains(game, days), ...passCompany(game));
    meetNeighbours(game);
    events.push(...passPowers(game, days), ...passTerms(game, days), ...passNews(game, days));
    const seen = lookAround(game);
    const { sighted, found } = LEVELS.earns;
    events.push(...gain(game, seen.islands * sighted + seen.sites * found));
    events.push(...passRim(game));
    if (!away) events.push(...passBeasts(game, days));
    events.push(...passHub(game, days));
    if (!away) events.push(...watchSky(game));
    // Wages and dues have been paid, and whoever comes to home for supplies has had them.
    topUp(game);
  }
  if (!away) events.push(...work(game, game.ship.hungry ? CREW.hungry : 1));
  events.push(...passQueues(game), ...passTrades(game));
}

/** Damage at the actual speed into the coast, after steering, current and inshore limits. */
export function collisionDamage(game: Game, speed: number): number {
  const { ship } = game;
  const force = Math.max(0, speed - HULL.gentle) / (HULLS.skiff.speed - HULL.gentle);
  const hurt = (HULL.worst * force ** HULL.curve * effectsOf(game).hurt) / HULLS[ship.kind].tough;
  return Math.min(ship.hull, HULL.mostAtOnce, hurt);
}

function collide(game: Game, { island, speed }: Impact): GameEvent[] {
  const { ship } = game;
  const damage = collisionDamage(game, speed);
  const was = ship.hull;
  ship.hull -= damage;
  const events: GameEvent[] = [{ type: "aground", island: island.id, damage }];
  if (was >= HULL.holed && ship.hull < HULL.holed && ship.hull > 0) events.push({ type: "holed" });
  return events;
}

/** The crew eats, except in port, where somebody's aunt sees to it, and in a test game. */
function eat(game: Game, days: number): GameEvent[] {
  const { ship } = game;
  if (inPort(game) || game.testing) ship.meal = 0;
  else ship.meal += ship.hands * CREW.eats * effectsOf(game).appetite * days;
  while (ship.meal >= 1 && ship.hold.provisions > 0) {
    ship.meal -= 1;
    ship.hold.provisions -= 1;
  }
  if (dayOff(game) && ship.meal >= 1) ship.meal = 0;
  const hungry = ship.meal >= 1;
  ship.meal = Math.min(ship.meal, 1);
  if (hungry === ship.hungry) return [];
  ship.hungry = hungry;
  return hungry ? [{ type: "hungry" }] : [];
}

/** Whatever mends the hull by itself does so at sea, and no better than a patch. */
function mendSelf(game: Game, days: number): void {
  const { ship } = game;
  if (ship.hull >= HULL.patch.upTo || inPort(game)) return;
  ship.hull = Math.min(HULL.patch.upTo, ship.hull + effectsOf(game).mends * days);
}

function lose(game: Game, how: "lost-over-rim" | "sunk" | "foundered"): GameEvent[] {
  loseShip(game, how);
  return [{ type: how }];
}
