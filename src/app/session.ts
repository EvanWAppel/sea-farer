import { OFFER } from "../content/captain-words";
import { TOGETHER } from "../content/company-words";
import { CROSSINGS } from "../content/crossings";
import { ISLAND_NEWS, inside, POINTS_FOR } from "../content/empire-words";
import { BATTLE, MEETING, SPOILS_WORDS } from "../content/fight-words";
import { GOOD_IDS, GOODS, type Goods, RECIPES } from "../content/goods";
import { HULLS } from "../content/hulls";
import { LEVEL_WORDS } from "../content/levels";
import { NEON } from "../content/neon";
import { ENVOY, HEARD, NOTIFIED } from "../content/power-words";
import type { PowerId } from "../content/powers";
import { labels as court } from "../content/seas/much-obliged-words";
import { SITE_KINDS } from "../content/sites";
import { STANDING_WORDS, STANDINGS } from "../content/standing";
import { MARKET, NOTICE, REFUSED } from "../content/text";
import { TRADES } from "../content/trades";
import { HULL, TICKS_PER_SECOND } from "../content/tuning";
import { DUST } from "../content/ur-dangers";
import { SKY_LINE, SKY_WORDS, WAIT } from "../content/weather";
import { boatInReach, boatsInSight } from "../sim/boats";
import { noGoods } from "../sim/cargo";
import { claimCards } from "../sim/claiming";
import { dangerAhead, depthRisk, forecast, tooDeepAt } from "../sim/deeps";
import { crossingAt, depthAt } from "../sim/depths";
import { burnsFuel } from "../sim/drives";
import { type Command, type Game, type GameEvent, obey, step } from "../sim/game";
import { dist, type Vec, wrap } from "../sim/geometry";
import { claimsHere, domainOn, holdingOn } from "../sim/holdings";
import type { Watched } from "../sim/neon";
import { EDGE_RISKS, type EdgeRisk, edgeRisk } from "../sim/pilot";
import { atHome, isLeaking, portHere } from "../sim/port";
import type { Sail, Ship } from "../sim/sailing";
import { diver } from "../sim/seas/dive";
import { cursed } from "../sim/seas/much-obliged-water";
import { siteById } from "../sim/sites";
import {
  type BattleAct,
  type Boat,
  boatById,
  type Captain,
  isHeld,
  type Refusal,
  type TaleId,
} from "../sim/state";
import { stormBy, stormOn, unsafeAtAnchor } from "../sim/storm";
import { conversation } from "../sim/ur-people";
import {
  answerTo,
  type Crewed,
  canPay,
  captainNews,
  crewed,
  crewTellings,
  isLetter,
  isStill,
  isUnpaid,
  type Known,
  muster,
  type Telling,
  tellingsOf,
  turned,
  unpaidTelling,
} from "./captain-news";
import { type OfferReport, offerFrom } from "./captains";
import {
  type Commander,
  commandersOf,
  companyLine,
  isCompany,
  joinedNotes,
  passTurn,
  scatter,
} from "./company";
import { wayWords } from "./edge";
import { edgeLine } from "./edge-news";
import { fleetLine } from "./fleet-news";
import { improvedLine } from "./harbour";
import {
  type Dealt,
  dealtLine,
  deedsSince,
  doingLine,
  type Heard,
  ignoredBy,
  isHeard,
  isTold,
  portLine,
  remember,
  replyTo,
  rumourNotice,
  standings,
  trucesOver,
} from "./hearsay";
import { type News, unread } from "./hub";
import { hubLine } from "./hub-news";
import type { Levelled } from "./levels";
import { byKind, type IslandEvent, isNews, newsOf } from "./news";
import { crewName, crewRegion, officialName, officialRegion } from "./places";
import { type Deed, type Envoy, envoyFrom, shortOf } from "./powers";
import {
  fallenIn,
  type Joined,
  openingOf,
  type Scene,
  type SceneNote,
  sceneOf,
  showNote,
  standUp,
} from "./replay";
import { cutOffBy, lenderOn } from "./ships";
import { type SkyNews, skyLine, stormOver } from "./sky-news";
import type { Happening } from "./sounds";
import type { Told } from "./tales";
import {
  gaveInLine,
  gossipLine,
  newsLine,
  partedLine,
  refusedLine,
  rumourLine,
  sentLine,
  stoodUpLine,
} from "./talking";
import { whyRefused } from "./trial";
import { endingOf, foodDays, listed, listGoods } from "./words";

const TICK_MS = 1000 / TICKS_PER_SECOND;
/** Longest stretch one frame may cover, so a sleeping tab doesn't sail on without you. */
const MAX_FRAME_MS = 100;
const NOTICE_MS = 9000;
/** For the ones worth reading twice. */
const LONG_NOTICE_MS = 18_000;
/** For raiders on their way. */
const RAID_NOTICE_MS = 30_000;
/** As many notices as there is room for. */
const MOST_NOTICES = 3;
/** How often to check on the rim. */
const EDGE_TICKS = TICKS_PER_SECOND / 2;
const WAKE_LENGTH = 70;
const WAKE_GAP = 9;

export type Speed = 1 | 2 | 4;

export interface Notice {
  id: number;
  text: string;
  left: number;
  /** What it tells of, if that is something on islands you hold. More of the same is added to it. */
  news?: { kind: string; events: IslandEvent[] };
  /** Islands it can point out on the chart. */
  show?: number[];
  /** Bad enough not to be pushed out by anything that isn't. */
  urgent?: boolean;
  /** What came of something the player just tried. There is one at a time, over and above the rest. */
  reply?: boolean;
  /** About the ship itself, so nothing may hide it. */
  ship?: boolean;
  /** News of what the powers do among themselves, a line for each thing. There is one notice for all of it. */
  rumours?: string[];
  /** What has happened to captains. More of the same is added to it. */
  captains?: Telling[];
}

type Place = Pick<Ship, "x" | "y" | "heading">;

const placeOf = ({ x, y, heading }: Ship): Place => ({ x, y, heading });

/** Part way from one place to another. */
const between = (from: Place, to: Place, t: number): Place => ({
  x: from.x + (to.x - from.x) * t,
  y: from.y + (to.y - from.y) * t,
  heading: from.heading + wrap(to.heading - from.heading) * t,
});

const keyOf = ({ id, offer }: Pick<Captain, "id" | "offer">): string => `${id} ${offer?.until}`;

/** Whether it is what the player just asked for: an island claimed, or let go. */
const isOwnDoing = (e: IslandEvent): boolean =>
  e.type === "claimed" || (e.type === "holding-lost" && e.why === null);

/** Nothing gathered or made yet. */
function isFresh({ stores, ship, jobs }: Game): boolean {
  const idle = GOOD_IDS.every((g) => g === "provisions" || stores[g] + ship.hold[g] === 0);
  return idle && jobs.length === 0 && ship.gear.length === 0;
}

const sunkIn = (events: readonly GameEvent[]): string[] =>
  events.flatMap((e) => (e.type === "captain-sunk" ? [e.called] : []));

/** What there is more of in a hold than there was. */
const gainedSince = (had: Goods, has: Goods): Goods =>
  noGoods(Object.fromEntries(GOOD_IDS.map((g) => [g, Math.max(0, has[g] - had[g])])));

/** A game being played: turns real time into ticks, queues orders, and collects what to show. */
export class Session {
  speed: Speed | typeof WAIT.speed = 1;
  paused = false;
  /** Stopped by an open menu, whatever the player's own pause says. */
  held = false;
  notices: Notice[] = [];
  /** Timed cards that fit on the last HUD layout. Headless sessions have no height limit. */
  visibleNotices?: ReadonlySet<number>;
  wake: Vec[] = [];
  watched: Watched | undefined;
  /** The warning to show while the rim is a danger. */
  adrift: string | null = null;
  /** Islands being pointed out on the chart, and for how many more seconds. */
  point: { islands: readonly number[]; left: number } | null = null;
  /** The last thing said while a dialog or a fight was open. It is shown there, not behind it. */
  aside: string | null = null;
  /** What came of the last choice on a card, until the player has read it and put the card away. */
  told: Told | null = null;
  /** News that has a page of its own, until the player has read it. */
  #unread: News | null = null;
  /** Levels the player has reached and not yet been told of on a card (T-W06). */
  #levelled: Levelled | null = null;
  /** The fight as it is shown: behind the real one while the other side's turn plays back. */
  scene: Scene | null = null;
  /** What has happened in the fight but hasn't been shown yet. */
  pending: SceneNote[] = [];
  /** How the fight ended, once it has, until the player has seen it and moved on. */
  ended: "lost" | "fled" | "they-fled" | "they-sank" | "tended" | null = null;
  /** What came out of the water with the last order. It matters when they have just sunk. */
  salvaged: Goods = noGoods();
  /** Captains' ships that didn't get away once the player had left the fight, or lost it, by name. */
  #sunk: string[] = [];
  /** The captain's ship whose crew are to sail a beaten one home, if that is what was just ordered. */
  #lender: string | null = null;
  /** That the ship just moved into can't get home, if the old one could. */
  #cutOff: string | null = null;
  /** Boats of captains who are to get on with it from their next turn on, for the rest of the fight. */
  leftAlone = new Set<number>();
  /** Names of those lost in the fight who aren't in the scene's log any more. */
  #fallen: string[] = [];
  /** Names of those aboard before the last thing that happened, and of the captains and their ships. */
  #aboard: string[] = [];
  #commanders: Commander[] = [];
  #risk: EdgeRisk = "none";
  #owed = 0;
  #before: Place | null = null;
  #boatsBefore = new Map<number, Place>();
  #chasers = new Set<number>();
  #noticeId = 0;
  #dismissedAlarm: string | null = null;
  #dismissedSky: { id: number; text: string } | null = null;
  /** The port that has just seen the player off, until they are told. */
  #repelled: number | null = null;
  /** What has happened on the player's islands since they were last told. */
  #news: IslandEvent[] = [];
  /** What happened in a fight that is worth hearing once it is over. */
  #untold: string[] = [];
  /** What has been heard of the powers since the game was opened, newest first. */
  heard: Heard[] = [];
  /** What the player has done to them since then. */
  deeds: Deed[] = [];
  /** How the powers stood before the last thing that happened, */
  #stood: ReturnType<typeof standings> = [];
  /** and what has changed between them and the player since. */
  #dealt: Dealt[] = [];
  /** News of the powers, and of the ports, that hasn't been in a notice yet. */
  #rumours: string[] = [];
  /** Which of those are about a port. Once read, they aren't said again along with something newer. */
  #fromPorts = new Set<string>();
  /** The envoy the player has put aside, by when it goes home. It is still on the powers' screen. */
  #setAside: number | null = null;
  /** How good the player's own crew was before the last thing that happened. */
  #crew: Crewed;
  /** The captains before it, */
  #captains: Known[] = [];
  /** and what has happened to them that hasn't been in a notice yet. */
  #ofCaptains: Telling[] = [];
  /** Whether the player has been told that there is no pay, since there last was. */
  #toldUnpaid = false;
  /** Offers for them that the player has put aside, by whose they are and when they run out. */
  #offersAside = new Set<string>();
  /** Regions whose two names the player has been told since the game was opened. */
  #introduced = new Set<number>();
  /** The boat that was alongside when the player began to wait for a storm to pass, and whether food was low. */
  #waited: { boat: number | null; low: boolean } = { boat: null, low: false };
  /** Whether the player has been told that the hull lets in water, and that the ship is going down. */
  #leaks = false;
  #sinks = false;
  /** Whoever is listening to all this, told of each thing as it is shown. */
  hear: ((happening: Happening) => void) | null = null;

  constructor(readonly game: Game) {
    this.#crew = crewed(game);
    // Nobody is holding a key yet, even if they were when the game was saved.
    this.order({ type: "rudder", to: 0 });
    if (game.player === null && isFresh(game)) this.notify(NOTICE.start, LONG_NOTICE_MS);
    if (game.battle) this.scene = sceneOf(game);
    this.#unread = unread(game);
  }

  /** Whether something is open over the sea that has its own place for words. */
  get #busy(): boolean {
    const { held, scene, told, game } = this;
    if (this.#unread !== null || this.#levelled !== null) return true;
    return held || scene !== null || told !== null || isHeld(game);
  }

  /**
   * The page about the hub that is up, which nobody gets past without reading, or answering. It waits
   * for a fight, a meeting or a card to be over.
   */
  get page(): News | "question" | null {
    if (this.scene || this.card || this.game.meeting) return null;
    return this.game.hub.stage === "asking" ? "question" : this.#unread;
  }

  /** Put the news away, once it has been read. A question is there until it is answered. */
  turnPage(): void {
    this.#unread = null;
    this.aside = null;
  }

  /**
   * The level, or levels, to tell the player of on a card. It waits its turn behind a fight, a
   * meeting, conversation, choice or page. Time waits for it.
   */
  get levelled(): Levelled | null {
    if (this.scene || this.card || this.page || isHeld(this.game)) return null;
    return this.#levelled;
  }

  /** Put the card about a level away, once it has been read. */
  closeLevel(): void {
    this.#levelled = null;
    this.aside = null;
  }

  /** What the card that is up is about, answered or not, if there is one. */
  get card(): TaleId | null {
    return this.game.tale?.id ?? this.told?.id ?? null;
  }

  /** Put the card away, once it has been answered and read. */
  closeCard(): void {
    this.told = null;
    this.aside = null;
  }

  /** Everybody with a name who was lost in this fight. A lost ship takes whoever is left with it. */
  get missing(): string[] {
    const fallen = this.scene ? [...this.#fallen, ...fallenIn(this.scene)] : [];
    return this.ended === "lost" && !cursed(this.game)
      ? [...new Set([...fallen, ...this.#aboard])]
      : fallen;
  }

  /** Remember who is aboard, who is in command, and who is out there. Once a ship is lost, there is nobody left to ask. */
  #muster(): void {
    this.#captains = muster(this.game);
    this.#crew = crewed(this.game);
    this.#aboard = this.game.people.map((p) => p.name);
    this.#commanders = commandersOf(this.game);
  }

  /**
   * The notices to show now, from the top. The first are what the player should know of at once, and
   * then the newest, as the last may be out of sight. The chart's pointing hides whatever isn't about
   * the ship or an answer to the player.
   */
  get shown(): Notice[] {
    const all = this.point ? this.notices.filter((n) => n.ship || n.reply) : this.notices;
    const isFirst = (n: Notice) => Number(n.urgent || n.reply || false);
    return all.toSorted((a, b) => isFirst(b) - isFirst(a) || b.id - a.id);
  }

  /** A click acknowledges just this occurrence, even if a new notice has the same words. */
  dismissNotice(notice: Notice): void {
    if (!this.notices.includes(notice)) return;
    this.notices = this.notices.filter((n) => n !== notice);
    if (notice.text === this.adrift) this.dismissAlarm();
  }

  dismissAlarm(): void {
    this.#dismissedAlarm = this.adrift;
  }

  /** A warning can appear first as a timed notice, then on its own. */
  get alarm(): string | null {
    if (this.adrift === this.#dismissedAlarm) return null;
    return this.shown.some((n) => n.text === this.adrift) ? null : this.adrift;
  }

  /** Point these islands out on the chart for a while. A notice about nowhere else has done its job. */
  pointOut(islands: readonly number[]): void {
    this.notices = this.notices.filter((n) => !n.show?.every((id) => islands.includes(id)));
    this.point = { islands, left: POINTS_FOR };
  }

  readNeon(): void {
    if (this.game.neon.asked || this.#busy || this.point) return;
    // Don't push another notice out or lose the only question to a full stack of warnings.
    if (this.notices.length >= MOST_NOTICES) return;
    this.game.neon.asked = true;
    this.notify(NEON.crew);
  }

  frame(realMs: number): void {
    if (this.point) this.point.left -= realMs / 1000;
    if (this.point && this.point.left <= 0) this.point = null;
    if (this.paused || this.#busy) return;
    const ms = Math.min(realMs, MAX_FRAME_MS);
    // A hidden one waits its turn.
    for (const n of this.shown)
      if (!n.urgent || !this.visibleNotices || this.visibleNotices.has(n.id)) n.left -= ms;
    this.notices = this.notices.filter((n) => n.left > 0);
    this.#owed += ms * this.speed;
    const { isWaiting } = this;
    while (this.#owed >= TICK_MS && !this.#busy) {
      this.#owed -= TICK_MS;
      this.#tick();
      // Whatever ended the wait is not to be sailed past.
      if (isWaiting && !this.isWaiting) this.#owed = 0;
    }
    // Whatever stopped the clock, the ticks it was owed don't pile up.
    this.#owed = Math.min(this.#owed, TICK_MS);
    this.#tellNews();
    this.#tellCaptains();
    this.#tellRumours();
  }

  #tick(): void {
    this.#before = placeOf(this.game.ship);
    this.#boatsBefore = new Map(this.game.boats.map(({ id, ship }) => [id, placeOf(ship)]));
    this.#muster();
    this.#stood = standings(this.game);
    const events = step(this.game, [], this.watched);
    for (const event of events) this.#report(event);
    this.#noteCrew();
    this.#noteCaptains(events, false);
    this.#recall(events, null);
    for (const { id, minds } of ignoredBy(this.game, this.#stood)) {
      const text = NOTIFIED.envoyGone(shortOf(id), minds);
      this.#hear(text, [id]);
      this.#tellLater(text);
    }
    this.#tellDealt();
    this.#openFight(events);
    if (this.game.tick % EDGE_TICKS === 0) this.#watchEdge();
    this.#watchHull();
    this.#watchChasers();
    if (this.isWaiting) this.#watchWait();
    const { ship } = this.game;
    const last = this.wake.at(-1);
    if (!last || dist(last, ship) > WAKE_GAP) {
      this.wake.push({ x: ship.x, y: ship.y });
      if (this.wake.length > WAKE_LENGTH) this.wake.shift();
    }
  }

  /** What to say of water too deep for the ship, where it is or where this course leads. */
  get #tooDeep(): string | null {
    const { ship } = this.game;
    const risk = depthRisk(this.game);
    if (risk === "none") return null;
    const at = risk === "in" ? ship : dangerAhead(this.game);
    if (!at) return null;
    const crossing = crossingAt(this.game.world, at);
    if (crossing)
      return CROSSINGS.rough(
        risk,
        crossing.roughness,
        tooDeepAt(this.game, at),
        forecast(this.game.world, ship, crossing, at),
      );
    const depth = depthAt(this.game.world, at);
    return NOTICE.deep[risk](depth, HULLS[ship.kind].name);
  }

  #depthNotice: string | null = null;

  #watchEdge(): void {
    const risk = edgeRisk(this.game);
    const warning = NOTICE.rim[risk];
    // Say so when it gets worse. When it gets better, the player knows why.
    if (warning && EDGE_RISKS.indexOf(risk) > EDGE_RISKS.indexOf(this.#risk)) this.#alert(warning);
    this.#risk = risk;
    // There is a way back from too deep, if not a long one, so the rim comes first.
    const depth = this.#tooDeep;
    // The ship can turn away or cross long before a normal message times out.
    if (this.#depthNotice && this.#depthNotice !== depth)
      this.notices = this.notices.filter((n) => n.text !== this.#depthNotice);
    this.#depthNotice = depth;
    this.adrift = warning ?? depth;
    if (this.adrift !== this.#dismissedAlarm) this.#dismissedAlarm = null;
  }

  /**
   * Letting in water isn't always an event either: a ship can leave port with a hole in it, or lose
   * its planks to a card. Nor is being about to go down. Each is said once, for as long as it is so.
   */
  #watchHull(): void {
    const { hull } = this.game.ship;
    const leaks = isLeaking(this.game);
    const sinks = leaks && hull < HULL.sinking;
    if (sinks && !this.#sinks) this.#alert(NOTICE.sinking);
    else if (leaks && !this.#leaks) this.#alert(NOTICE.holed);
    [this.#leaks, this.#sinks] = [leaks, sinks];
  }

  /** Being chased isn't an event, only something that is so. Say it once for each chase. */
  #watchChasers(): void {
    const chasing = this.game.boats.filter((b) => b.mood === "chasing");
    const fresh = chasing.find((b) => !this.#chasers.has(b.id));
    if (fresh && !isHeld(this.game)) this.#alert(NOTICE.chased(fresh.name));
    this.#chasers = new Set(chasing.map((b) => b.id));
  }

  /**
   * Whether the player is waiting for a storm to pass. It is only a speed, so that whatever slows the
   * clock ends it.
   */
  get isWaiting(): boolean {
    return this.speed === WAIT.speed;
  }

  /** What there is to say of the weather, and whether waiting for it to pass would do. */
  get sky(): SkyNews | null {
    if (this.isWaiting) return { text: SKY_LINE.waiting, urgent: false, canWait: true };
    const line = skyLine(this.game);
    const dismissed = this.#dismissedSky;
    if (dismissed && line?.text === dismissed.text && this.#stormId === dismissed.id) return null;
    return line;
  }

  get #stormId(): number | undefined {
    return (stormOn(this.game) ?? stormBy(this.game))?.id;
  }

  dismissSky(): void {
    const id = this.#stormId;
    const line = skyLine(this.game);
    if (id !== undefined && line) this.#dismissedSky = { id, text: line.text };
  }

  /** Let the clock run until the storm has passed, or stop doing that. */
  waitOut(): void {
    if (this.#busy) return;
    const unsafe = unsafeAtAnchor(this.game);
    if (this.isWaiting) this.stopWaiting();
    else if (!stormOn(this.game))
      this.reply(stormBy(this.game) ? SKY_WORDS.goingBy : SKY_WORDS.noStorm);
    else if (!this.game.ship.anchored) this.reply(SKY_WORDS.notAnchored);
    else if (unsafe) this.reply(SKY_WORDS.unsafe[unsafe]);
    else {
      this.#waited = { boat: this.#alongside(), low: this.#isFoodLow() };
      this.speed = WAIT.speed;
      this.paused = false;
    }
  }

  /** The player has done something else. */
  stopWaiting(): void {
    if (this.isWaiting) this.speed = 1;
  }

  #alongside(): number | null {
    return boatInReach(this.game)?.id ?? null;
  }

  #isFoodLow(): boolean {
    return foodDays(this.game) < WAIT.food;
  }

  /** The storm may have passed, or something may have come up. Whatever is said aloud has seen to itself. */
  #watchWait(): void {
    if (!stormOn(this.game) && !this.game.sky.took) this.stopWaiting();
    if (!this.isWaiting || this.game.tick % EDGE_TICKS !== 0) return;
    const unsafe = unsafeAtAnchor(this.game);
    if (unsafe) this.#alert(SKY_WORDS.unsafe[unsafe]);
    if (!this.isWaiting) return;
    const { boat, low } = this.#waited;
    const [near, isLow] = [this.#alongside(), this.#isFoodLow()];
    this.#waited = { boat: near, low: isLow };
    if (isLow && !low) this.#alert(SKY_WORDS.lowFood);
    if (near === null || near === boat) return;
    this.#alert(SKY_WORDS.alongside(boatById(this.game, near).name));
  }

  /** What a storm has started on. On sails and hull at once it is one notice, not two. */
  #tellStorm(text: string): void {
    const { rips, hurts, both } = SKY_WORDS;
    const isOther = (n: Notice) => n.text !== text && [rips, hurts].includes(n.text);
    const isBoth = this.notices.some(isOther);
    this.notices = this.notices.filter((n) => !isOther(n));
    this.#alert(isBoth ? both : text);
  }

  /** Something that needs the player now: say so, and stop hurrying. */
  #alert(text: string): void {
    this.speed = 1;
    this.point = null;
    this.notify(text, LONG_NOTICE_MS, { urgent: true, ship: true });
  }

  /** `why` is what to say of a refused order, where the usual words won't fit it. */
  #report(event: GameEvent, why?: string): void {
    console.debug("event", this.game.tick, event);
    this.hear?.({ what: "event", event });
    switch (event.type) {
      case "aground": {
        // The log's, so the place is what the crew calls it.
        const name = crewName(this.game, event.island);
        if (event.damage < 1) this.notify(NOTICE.aground(name));
        else
          this.#alert(event.damage < HULL.worst / 2 ? NOTICE.struck(name) : NOTICE.cracked(name));
        break;
      }
      case "holed":
        this.#alert(NOTICE.holed);
        this.#leaks = true;
        break;
      case "hungry":
        this.#alert(NOTICE.hungry);
        break;
      case "supply":
        this.#alert(
          NOTICE.supply[event.left][
            this.game.ship.drive === "horse"
              ? "horse"
              : burnsFuel(this.game.ship)
                ? "fuel"
                : "charge"
          ],
        );
        break;
      case "burning":
        this.notify(NOTICE.burning(GOODS[event.good].name));
        break;
      case "refused":
        this.reply(why ?? REFUSED[event.why]);
        break;
      case "hold-full":
        this.notify(NOTICE.holdFull);
        break;
      case "site-empty":
        this.notify(NOTICE.siteEmpty);
        break;
      case "site-mood": {
        const words = SITE_KINDS[siteById(this.game.world, event.site).kind];
        if (event.mood === 1) this.notify(words.noticed);
        if (event.mood === 2) this.#alert(words.uneasy);
        break;
      }
      case "site-shut":
        this.notify(SITE_KINDS[siteById(this.game.world, event.site).kind].closed);
        break;
      case "find":
        this.notify(NOTICE.find(GOODS[event.good].name));
        break;
      case "trade": {
        const { story, gift, cost } = TRADES[event.trade];
        const held = this.game.trades.find((t) => t.id === event.trade);
        if (!held) throw new Error(`${event.trade} was struck but isn't held`);
        this.#alert(NOTICE.trade(story, gift, cost, endingOf(this.game, held)));
        break;
      }
      case "trade-over":
        this.#say(TRADES[event.trade].farewell, LONG_NOTICE_MS);
        break;
      case "job-done":
        this.notify(NOTICE.jobDone(RECIPES[event.recipe].name));
        break;
      case "anchor-dragged":
        this.notify(NOTICE.anchorDragged);
        break;
      case "entered-region": {
        this.notify(this.#entering(event.region));
        break;
      }
      case "lost-over-rim":
        this.#washUp(NOTICE.lost);
        break;
      case "sunk":
        this.#washUp(NOTICE.sunk);
        break;
      case "foundered":
        this.#washUp(NOTICE.deep.foundered);
        break;
      case "deep-ahead":
      case "too-deep": {
        this.#watchEdge();
        if (this.#depthNotice) this.#alert(this.#depthNotice);
        break;
      }
      case "turned-back":
        this.#alert(CROSSINGS.log.join(" "));
        this.#watchEdge();
        break;
      case "deep-left":
        this.notify(NOTICE.deep.left);
        this.#watchEdge();
        break;
      case "stowed":
        this.reply(
          NOTICE.stowed(
            listGoods(event.stored),
            listGoods(event.left),
            listGoods(event.loaded ?? {}),
          ),
        );
        break;
      case "bought":
      case "sold": {
        const { good, amount, coin } = event;
        this.#say(MARKET[event.type](amount, GOODS[good].name, coin));
        break;
      }
      case "hailed":
        this.#meet();
        break;
      case "rumour":
        this.#say(rumourLine(this.game, event.island));
        break;
      case "gossip":
        this.#say(event.news ? newsLine(this.game, event.news) : gossipLine(this.game));
        break;
      case "gave-in":
        this.#say(`${gaveInLine(this.game, event.boat)} ${MEETING.gotCoin(event.coin)}`);
        break;
      case "stood-up":
        this.#say(stoodUpLine(this.game, event.boat));
        break;
      case "parted":
        this.#say(partedLine(this.game, event.boat));
        break;
      case "battle-joined":
        this.#joinFight(event);
        break;
      case "battle":
        this.pending.push(event.note);
        break;
      case "battle-over":
        // A win leads to spoils, which has a dialog of its own.
        if (event.how === "won") break;
        this.ended = event.how;
        break;
      case "spoils": {
        const lender = this.#lender;
        const moved = event.choose === "commandeer" ? this.#movedIn() : null;
        const said =
          moved ?? (lender ? TOGETHER.send.after(lender) : SPOILS_WORDS.after[event.choose]);
        if (this.game.battle) this.#nextSpoils(said);
        else {
          this.#leaveFight();
          this.notify(said);
        }
        break;
      }
      case "holding-lost":
      case "raid-coming": {
        this.#news.push(event);
        const by = event.type === "holding-lost" ? event.why : event.by;
        if (by && by !== "revolt" && isNews(this.game, event))
          this.#hear(newsOf(this.game, [event]).text, [by]);
        break;
      }
      case "claim-log":
        this.#hear(event.text, []);
        this.notify(event.text, LONG_NOTICE_MS);
        break;
      case "claimed":
      case "stage":
      case "holding-hungry":
      case "built":
      case "made-at":
      case "raid":
      case "region-won":
      case "region-lost":
      case "office-open":
      case "office-shut":
      case "office-pay":
        this.#news.push(event);
        break;
      case "launched":
      case "brought-in":
      case "refitted":
      case "found-gadget":
      case "part-saved":
        this.#tellLater(fleetLine(this.game, event));
        break;
      case "person-lost":
        if (event.how === "fight") this.#tellFallen(event.person.name);
        this.#tellLater(fleetLine(this.game, event));
        break;
      case "signed-on":
        this.#say(fleetLine(this.game, event));
        break;
      case "unpaid":
        this.#alert(fleetLine(this.game, event));
        break;
      case "taken":
      case "fell":
      case "powers-war":
      case "powers-peace": {
        if (!isHeard(this.game, event)) break;
        const { text, of } = doingLine(this.game, event);
        this.#hear(text, of);
        if (isTold(this.game, event)) this.#rumours.push(text);
        break;
      }
      case "terms":
      case "tribute":
      case "tribute-over":
      case "envoy":
      case "answered":
        this.#dealt.push(event);
        break;
      case "port-news": {
        const text = portLine(this.game, event);
        if (!text) break;
        this.#hear(text, []);
        this.#rumours.push(text);
        this.#fromPorts.add(text);
        break;
      }
      case "captain-offer":
        // Whoever made it says the rest in person. Nobody hurries past it.
        this.speed = 1;
        break;
      // These are told together, or in answer to a letter.
      case "captain-hired":
      case "captain-mood":
      case "captain-gone":
      case "captain-raid":
      case "captain-sunk":
      case "captain-idle":
        break;
      // Good news, and nothing to be done about it: it is said, and the game goes on.
      case "improved":
        this.#tellLater(improvedLine(event.level));
        break;
      // The log says so, and a card says what it is good for. Several at once are one card.
      case "level":
        this.#tellLater(LEVEL_WORDS.reached(event.level));
        this.#levelled = { from: this.#levelled?.from ?? event.level - 1, to: event.level };
        break;
      case "hub-cleared":
      case "hub-shut":
        this.#tellLater(hubLine(event));
        break;
      // These have a page each.
      case "hub-open":
        this.#readFirst("opening");
        break;
      case "won":
        this.#readFirst("epilogue");
        break;
      case "hub-asks":
        break;
      // A card says it all itself.
      case "tale":
        this.#meet();
        break;
      case "told":
        this.told = event;
        this.aside = null;
        break;
      case "hazard-seen":
      case "hazard":
      case "relic-seen":
      case "relic-fed":
      case "relic-stopped":
      case "beast-seen":
      case "beast-gone":
      case "beast-ate":
      case "beast-fed":
      case "beast-brought":
      case "beast-leaving":
      case "carried-off": {
        const { text, urgent } = edgeLine(this.game, event);
        // The ship is somewhere else all at once, so nothing is drawn on the way.
        if (event.type === "carried-off") {
          this.#before = null;
          this.wake = [];
        }
        if (urgent) this.#alert(text);
        else this.notify(text);
        break;
      }
      // The line about the weather says these for as long as they are so. Nobody at anchor need hurry less.
      case "clay":
        this.notify(event.clean ? DUST.clean : DUST.dirty, LONG_NOTICE_MS);
        break;
      case "storm-coming":
        if (event.dust) this.notify(DUST.coming(wayWords(event.from)));
        if (!this.game.ship.anchored) this.speed = 1;
        break;
      case "storm-here":
        if (!this.game.ship.anchored) this.speed = 1;
        break;
      case "storm-rips":
      case "storm-hurts":
        this.#tellStorm(event.type === "storm-rips" ? SKY_WORDS.rips : SKY_WORDS.hurts);
        break;
      case "storm-over": {
        const text = stormOver(event, this.isWaiting);
        if (text) this.notify(text);
        break;
      }
      default: {
        const unheard: never = event;
        throw new Error(`nothing to say about ${JSON.stringify(unheard)}`);
      }
    }
  }

  /**
   * News of the islands, one notice for each kind of thing. It waits for a dialog or a fight to be
   * over, and joins what is still up about the same kind of thing.
   */
  #tellNews(): void {
    const still = (e: IslandEvent) => isNews(this.game, e);
    this.notices = this.notices.flatMap((n) => {
      const events = n.news?.events.filter(still);
      if (!n.news || !events || events.length === n.news.events.length) return [n];
      if (events.length === 0) return [];
      // Raiders on their way to several islands, and some have been and gone.
      const { text, show } = newsOf(this.game, events);
      return [{ ...n, text, show, news: { ...n.news, events } }];
    });
    if (this.#busy || this.#news.length === 0) return;
    const fresh = byKind(this.#news.filter(still));
    this.#news = [];
    for (const [kind, latest] of fresh) {
      const up = this.notices.find((n) => n.news?.kind === kind);
      const events =
        byKind([...(up?.news?.events.filter(still) ?? []), ...latest]).get(kind) ?? latest;
      const { text, urgent, show } = newsOf(this.game, events);
      this.notices = this.notices.filter((n) => n !== up);
      if (urgent) this.speed = 1;
      const ms = show.length > 0 ? RAID_NOTICE_MS : urgent ? LONG_NOTICE_MS : NOTICE_MS;
      this.notify(text, ms, {
        news: { kind, events },
        urgent,
        ...(show.length > 0 && { show }),
        ...(latest.some(isOwnDoing) && { reply: true }),
      });
    }
  }

  #hear(text: string, of: readonly PowerId[]): void {
    this.heard = [{ tick: this.game.tick, text, of }, ...this.heard].slice(0, HEARD.page);
  }

  /** Note what the powers have just been given to think about. */
  #recall(events: readonly GameEvent[], command: Command | null, aboutIsland = false): void {
    const more = deedsSince(this.game, this.#stood, events, command, aboutIsland);
    if (more.length > 0) this.deeds = remember(this.deeds, more);
  }

  /** What has changed between the player and a power without being asked for. Nobody hurries past it. */
  #tellDealt(): void {
    const dealt = this.#dealt.splice(0);
    const over = trucesOver(this.game, dealt, this.#stood);
    for (const event of dealt) {
      const isOver = event.type === "terms" && over.includes(event.power);
      // The first of them speaks for them all.
      if (isOver && event.power !== over[0]) continue;
      const text = isOver
        ? NOTIFIED.trucesOver(listed(over.map(shortOf)))
        : dealtLine(this.game, event, this.#stood);
      if (!text) continue;
      this.#hear(text, isOver ? over : [event.power]);
      this.speed = 1;
      // An envoy says the rest in person.
      if (event.type === "envoy") continue;
      if (this.scene) this.#untold.push(text);
      else this.notify(text, LONG_NOTICE_MS, { urgent: true });
    }
  }

  /** What the powers have been doing, in one notice, and only while the player has no trouble of their own. */
  #tellRumours(): void {
    if (this.#rumours.length === 0 || this.#busy || this.adrift) return;
    if (this.notices.some((n) => n.urgent)) return;
    const up = this.notices.find((n) => n.rumours);
    const isRead = up !== undefined && up.left <= LONG_NOTICE_MS - NOTICE_MS;
    const still = up?.rumours?.filter((text) => !isRead || !this.#fromPorts.has(text)) ?? [];
    const rumours = [...still, ...this.#rumours.splice(0)];
    this.notices = this.notices.filter((n) => n !== up);
    this.notify(rumourNotice(rumours), LONG_NOTICE_MS, { rumours });
  }

  /** The player's own crew may have got better at it, or worse. */
  #noteCrew(): void {
    const turn = turned(this.#crew, crewed(this.game));
    if (!turn) return;
    const { now, better } = turn;
    this.#tellLater(
      better ? STANDING_WORDS.reached(now.name, now.about) : STANDING_WORDS.fell(now.name),
    );
  }

  /**
   * What to say of having moved into a beaten ship: first whether it can't get home, and that the crew
   * was better in the old one.
   */
  #movedIn(): string {
    const [was, is] = [this.#crew, crewed(this.game)].map(({ rank }) => STANDINGS[rank]);
    const said = [this.#cutOff];
    if (was && is && is.from < was.from) {
      said.push(SPOILS_WORDS.startedAgain(is.name));
      // What this fight made of it is still to be told, and isn't so in this ship.
      const reached = STANDING_WORDS.reached(was.name, was.about);
      this.#untold = this.#untold.filter((text) => text !== reached);
    }
    return [...said, SPOILS_WORDS.after.commandeer].filter(Boolean).join(" ");
  }

  #noteCaptains(events: readonly GameEvent[], fighting: boolean): void {
    this.#ofCaptains.push(...tellingsOf(this.game, events, this.#captains, fighting));
    this.#ofCaptains.push(...crewTellings(this.game, this.#captains));
    if (this.#toldUnpaid) this.#toldUnpaid = !canPay(this.game);
    else if (isUnpaid(this.game)) {
      this.#toldUnpaid = true;
      this.#ofCaptains.push(unpaidTelling());
    }
  }

  /**
   * News of the captains, one notice for each kind of thing. It joins what is still up about the same
   * kind, takes back what isn't so any more, and waits while the player has trouble of their own.
   */
  #tellCaptains(): void {
    const still = (t: Telling) => isStill(this.game, t);
    this.notices = this.notices.flatMap((n) => {
      const captains = n.captains?.filter(still);
      if (!n.captains || !captains || captains.length === n.captains.length) return [n];
      return captains.length === 0 ? [] : [{ ...n, ...captainNews(captains, this.game), captains }];
    });
    this.#ofCaptains = this.#ofCaptains.filter(still);
    if (this.#busy || this.adrift || this.notices.some((n) => n.ship)) return;
    while (this.#ofCaptains[0]) {
      const { kind } = this.#ofCaptains[0];
      const up = this.notices.find((n) => n.captains?.[0]?.kind === kind);
      const urgent = this.notices.filter((n) => n.urgent && n !== up);
      if (urgent.length >= MOST_NOTICES) return;
      const captains = [
        ...(up?.captains ?? []),
        ...this.#ofCaptains.filter((t) => t.kind === kind),
      ];
      this.#ofCaptains = this.#ofCaptains.filter((t) => t.kind !== kind);
      this.notices = this.notices.filter((n) => n !== up);
      const { text, urgent: bad } = captainNews(captains, this.game);
      if (bad) this.speed = 1;
      this.notify(text, bad ? LONG_NOTICE_MS : NOTICE_MS, { captains, urgent: bad });
    }
  }

  /** How many captains have had an offer from somebody else. */
  get offers(): number {
    return this.game.captains.filter((c) => c.offer).length;
  }

  /** An offer to be answered, unless it has been put aside, or there is an envoy to see to first. */
  get offer(): OfferReport | null {
    if (this.envoy) return null;
    const captain = this.game.captains.find((c) => c.offer && !this.#offersAside.has(keyOf(c)));
    return captain ? offerFrom(this.game, captain) : null;
  }

  /** Whoever is waiting for an answer, by who they are and until when. It changes when somebody else does. */
  get waiting(): string | null {
    const { envoy, offer } = this;
    if (envoy)
      return `${envoy.id} ${this.game.powers.find((p) => p.id === envoy.id)?.wants?.until}`;
    const captain = this.game.captains.find((c) => c.id === offer?.id);
    return captain ? keyOf(captain) : null;
  }

  /** Put the offer that is up aside. It is still on the captains' screen. */
  putOffer(): void {
    const { offer } = this;
    const captain = this.game.captains.find((c) => c.id === offer?.id);
    if (captain) this.#offersAside.add(keyOf(captain));
  }

  /** Whoever is waiting for an answer, unless they have been put aside. There is never more than one. */
  get envoy(): Envoy | null {
    const power = this.game.powers.find((p) => p.wants && p.wants.until !== this.#setAside);
    return power?.wants ? envoyFrom(this.game, power.id, power.wants) : null;
  }

  setAside(): void {
    const { until } = this.game.powers.find((p) => p.wants)?.wants ?? {};
    this.#setAside = until ?? null;
  }

  /** Answer whoever is up with a key. Nobody who can't be seen is answered by accident. */
  answer(yes: boolean): void {
    const { envoy, offer } = this;
    const waiting = this.game.powers.find((p) => p.wants);
    if (envoy && !this.point) this.order({ type: "answer", to: envoy.id, yes });
    else if (offer && !this.point) {
      if (yes) this.order({ type: "match-offer", id: offer.id });
      else this.putOffer();
    } else if (waiting) this.reply(ENVOY.hidden(shortOf(waiting.id)));
    else this.reply(this.offers > 0 ? OFFER.hidden : ENVOY.nobody);
  }

  /** Both names of a region the first time it is entered, the chart's first. After that, the crew's. */
  #entering(region: number): string {
    const crew = crewRegion(this.game, region);
    if (this.#introduced.has(region)) return NOTICE.entered(inside(crew));
    this.#introduced.add(region);
    return NOTICE.enteredFirst(inside(officialRegion(this.game, region)), crew);
  }

  /** A cursed crew stays aboard, except when the ship went over the rim. */
  #washUp(words: (place: string) => string): void {
    if (words !== NOTICE.lost && cursed(this.game)) {
      this.#alert(court.revive);
      return;
    }
    this.#before = null;
    this.wake = [];
    const port = atHome(this.game) ? null : portHere(this.game);
    this.#alert(words(port ? crewName(this.game, port.island) : NOTICE.home));
  }

  /** Something that nobody is to miss. */
  #readFirst(news: News): void {
    this.#unread = news;
    this.speed = 1;
    this.point = null;
    this.aside = null;
  }

  /** Somebody is alongside. The dialog that opens says who, and what they want. */
  #meet(): void {
    this.speed = 1;
    this.aside = null;
  }

  /** A fight begins as it was before anyone moved, whatever has become of it since. */
  #joinFight(joined: Joined): void {
    this.speed = 1;
    this.point = null;
    this.scene = openingOf(joined, this.#commanders);
    this.pending = [];
    if (isCompany(this.scene))
      for (const note of joinedNotes(this.game, this.scene, this.#commanders))
        showNote(this.scene, note);
  }

  /** Say beforehand that a captain is to get on with it, or that they aren't after all. */
  leaveAlone(boat: number): void {
    if (!this.leftAlone.delete(boat)) this.leftAlone.add(boat);
  }

  /** One beaten ship has been dealt with, and there is another. The rules start a new log for it. */
  #nextSpoils(said: string): void {
    this.#fallen = this.missing;
    this.scene = sceneOf(this.game);
    this.aside = said;
  }

  /** Name somebody who was lost, right after what they were lost to. */
  #tellFallen(name: string): void {
    const last = this.pending.at(-1);
    if (last?.what === "lost") last.names.push(name);
    else this.pending.push({ what: "lost", names: [name] });
  }

  /** Say who has the first move, if a fight has just begun. Theirs is then played back. */
  #openFight(events: readonly GameEvent[], refused = false): void {
    const joined = events.find((e) => e.type === "battle-joined");
    if (!joined) return;
    this.#sunk = sunkIn(events);
    if (joined.first === "you") this.showRest();
    else if (this.scene) passTurn(this.scene, this.pending);
    const first = BATTLE.first[joined.first];
    const company = this.scene ? companyLine(this.scene) : "";
    const opening = company ? `${company} ${first}` : first;
    const why = refused ? refusedLine(this.game, joined.boat) : sentLine(this.game, joined);
    this.aside = why ? `${why} ${opening}` : opening;
  }

  /** Something to know about the ship or the people on it. If a fight is on, once it is over. */
  #tellLater(text: string): void {
    if (this.scene) this.#untold.push(text);
    else this.notify(text, LONG_NOTICE_MS);
  }

  #leaveFight(): void {
    // Whatever was up before the fight is old news, except on the islands and of the captains.
    this.notices = this.notices.filter((n) => n.news || n.captains);
    for (const text of this.#untold.splice(0)) this.notify(text, LONG_NOTICE_MS);
    this.scene = null;
    this.pending = [];
    this.ended = null;
    this.#sunk = [];
    this.leftAlone.clear();
    this.#fallen = [];
    this.aside = null;
    this.#before = null;
    this.wake = [];
  }

  /** Back to sea, once the player has seen how the fight ended. */
  leaveFight(): void {
    const lost = this.ended === "lost";
    this.#leaveFight();
    if (lost) this.#washUp(NOTICE.beaten);
    if (this.#repelled === null) return;
    // A warning to act on: the name is the chart's, to find the place by.
    const port = officialName(this.game, this.#repelled);
    this.notify(ISLAND_NEWS.portHeld(port), LONG_NOTICE_MS, { urgent: true });
    this.#repelled = null;
  }

  /** Show the next thing that happened in the fight. */
  showNext(): void {
    const note = this.pending.shift();
    if (note && this.scene) {
      showNote(this.scene, note);
      this.hear?.({ what: "note", note, scene: this.scene });
    }
    if (this.pending.length === 0) this.#catchUp();
    else if (this.scene) passTurn(this.scene, this.pending);
  }

  /** Show all the rest at once. */
  showRest(): void {
    while (this.pending.length > 0) this.showNext();
  }

  /**
   * Show what came of an order. The player's own acts show at once. Whatever others do once the turn
   * has been passed on is played back a note at a time.
   */
  #playBack({ do: what }: BattleAct, who: number): void {
    const { scene } = this;
    if (!scene) return;
    // Aiming changes the orders without putting a note in the log.
    if (what === "aim") {
      this.#catchUp();
      return;
    }
    // The last order of our turn is still ours. Show the whole volley before handing over.
    if (what === "end") {
      while (this.pending[0]?.what === "fired" && this.pending[0].who === who) this.showNext();
    }
    if (!isCompany(scene)) {
      if (what === "end") standUp(scene);
      else this.showRest();
      return;
    }
    const isPassed = what === "end" || what === "leave-to-them";
    // A captain who is out of the fight has no more turn, and the others go on.
    const isOut = (this.game.battle?.fighters[who]?.out ?? null) !== null;
    if (!isPassed && !isOut) this.showRest();
    else if (this.pending.length === 0) this.#catchUp();
    else if (isPassed) passTurn(scene, this.pending);
    else this.showNext();
  }

  /** Captains who have been left to it have their turns without anybody being asked. */
  #letThemBe(): GameEvent[] {
    const events: GameEvent[] = [];
    for (;;) {
      const { battle } = this.game;
      const boat = battle?.stage === "fight" ? battle.fighters[battle.turn]?.boat : null;
      if (typeof boat !== "number" || !this.leftAlone.has(boat)) return events;
      this.leftAlone.delete(boat);
      const act: BattleAct = { do: "leave-to-them", always: true };
      events.push(...obey(this.game, { type: "battle", act }));
    }
  }

  /** With nothing left to play back, what is shown is what is so. */
  #catchUp(): void {
    this.aside = null;
    if (this.scene && this.game.battle) this.scene = sceneOf(this.game, this.scene.log);
    // Once the player is out of it the game has no fight left to look at, only who came away.
    else if (this.scene && (this.ended === "lost" || this.ended === "fled"))
      scatter(this.scene, this.#sunk);
  }

  /** Say something where it will be seen: in whatever is open, or as a notice. */
  #say(text: string, ms = NOTICE_MS): void {
    if (this.#busy) this.aside = text;
    else this.notify(text, ms);
  }

  /** What came of something done in whatever is open, said there in its own line. */
  tell(text: string): void {
    this.#say(text);
  }

  /** Answer something the player just tried, however much else there is to say. */
  reply(text: string): void {
    if (this.#busy) this.aside = text;
    else this.notify(text, NOTICE_MS, { reply: true });
  }

  notify(text: string, ms = NOTICE_MS, more: Omit<Notice, "id" | "text" | "left"> = {}): void {
    // What the powers are doing can be read about later. Trouble can't.
    const over = (n: Notice) =>
      n.text === text || (more.reply && n.reply) || (more.urgent && n.rumours);
    const others = this.notices.filter((n) => !over(n));
    const notice = { id: ++this.#noticeId, text, left: ms, ...more };
    this.notices = [...others, notice];
    this.hear?.({ what: "notice", notice });
    // The oldest goes first, but only once there is nothing left that isn't urgent, and raiders on
    // their way go last.
    const rest = () => this.notices.filter((n) => !n.reply);
    while (rest().length > MOST_NOTICES) {
      const least =
        rest().find((n) => n.rumours) ??
        rest().find((n) => !n.urgent) ??
        rest().find((n) => n.captains) ??
        rest().find((n) => !n.show) ??
        rest()[0];
      this.notices = this.notices.filter((n) => n !== least);
    }
  }

  /** Orders count at once, even when paused; only time waits. */
  order(command: Command): void {
    this.stopWaiting();
    const act = command.type === "battle" ? command.act : null;
    const who = this.game.battle?.turn ?? 0;
    if (act) {
      this.showRest();
      this.aside = null;
    }
    // Neither has anything said of it, and what was said before may be about whoever has just gone.
    if (command.type === "hire" || command.type === "dismiss") this.aside = null;
    const { meeting, stake } = this.game;
    const fought = stake?.island ?? this.#assailed(command);
    const aboutIsland = fought !== null && domainOn(this.game, fought) !== null;
    this.#muster();
    this.#stood = standings(this.game);
    const had = act && { ...this.game.ship.hold };
    const fighting = this.scene !== null;
    // Asked before they go: afterwards there is no telling whose they were.
    this.#lender = lenderOn(this.game, command);
    this.#cutOff = cutOffBy(this.game, command);
    const pending = this.game.claims.reply;
    const shown =
      pending && command.type === "respond"
        ? claimCards(this.game).find((c) => c.island === pending.island && c.step === pending.step)
            ?.card.choices[pending.choice]?.after
        : command.type === "conversation" && command.scene === "next"
          ? conversation(this.game)?.text
          : undefined;
    const events = obey(this.game, command);
    if (command.type === "test-island" && events[0]?.type !== "refused") {
      this.#before = null;
      this.wake = [];
      this.point = null;
    }
    if (act) events.push(...this.#letThemBe());
    if (had) this.salvaged = gainedSince(had, this.game.ship.hold);
    // Being answered is not an event.
    if (!meeting && this.game.meeting) this.#meet();
    if (this.scene) this.#sunk = sunkIn(events);
    for (const event of events) {
      if (event.type === "refused") {
        const broke = this.#isBroke(command, event.why);
        this.#report(event, broke ? MEETING.broke : whyRefused(command, event.why, this.game));
      } else if (event.type === "claim-log" && shown?.includes(event.text)) {
        this.#hear(event.text, []);
      } else this.#report(event);
    }
    this.#recall(events, command, aboutIsland);
    const answer = replyTo(events, command);
    if (answer) {
      this.#dealt = [];
      this.reply(answer);
    }
    this.#noteCrew();
    if (!isLetter(command)) this.#noteCaptains(events, fighting);
    else if (!events.some((e) => e.type === "refused"))
      this.reply(answerTo(this.game, command, this.#captains));
    if (stake?.what === "assault" && !this.game.stake && !holdingOn(this.game, stake.island))
      this.#repelled = stake.island;
    this.#openFight(events, command.type === "part");
    if (act) this.#playBack(act, who);
    this.#tellDealt();
    this.#tellNews();
    this.#tellCaptains();
    this.hear?.({ what: "order" });
  }

  /** The island an order to attack is about, before it is carried out. */
  #assailed({ type }: Command): number | null {
    if (type !== "assault") return null;
    return claimsHere(this.game).find((c) => c.how === "force")?.island ?? null;
  }

  /** "Short" is said of the player's goods. When a boat can't pay for them, that is its trouble. */
  #isBroke(command: Command, why: Refusal): boolean {
    if (why !== "short" || command.type !== "barter" || command.way !== "sell") return false;
    return this.game.ship.hold[command.good] > 0;
  }

  trimSail(by: 1 | -1): void {
    const now = diver(this.game)?.power ?? this.game.ship.sail;
    const set = Math.min(2, Math.max(0, now + by)) as Sail;
    if (set !== now) this.order({ type: "sail", set });
  }

  toggleAnchor(): void {
    this.order({ type: "anchor", down: !this.game.ship.anchored });
  }

  toggleWork(): void {
    this.order({ type: "work", on: this.game.work === null });
  }

  setSpeed(speed: Speed): void {
    this.speed = speed;
    this.paused = false;
  }

  togglePause(): void {
    this.paused = !this.paused;
  }

  /** The ship as it should be drawn now, part way between its last two ticks. */
  shipNow(): Ship {
    const { ship } = this.game;
    if (!this.#before) return ship;
    return { ...ship, ...between(this.#before, ship, this.#owed / TICK_MS) };
  }

  /** The boats in sight, drawn the same way. */
  boatsNow(): Boat[] {
    const t = this.#owed / TICK_MS;
    return boatsInSight(this.game).map((boat) => {
      const from = this.#boatsBefore.get(boat.id);
      return from ? { ...boat, ship: { ...boat.ship, ...between(from, boat.ship, t) } } : boat;
    });
  }
}
