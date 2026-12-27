import { GOODS, RECIPES } from "../content/goods";
import { SITE_KINDS } from "../content/sites";
import { NOTICE, REFUSED } from "../content/text";
import { TRADES } from "../content/trades";
import { HULL, TICKS_PER_SECOND } from "../content/tuning";
import { type Command, type Game, type GameEvent, obey, step } from "../sim/game";
import { dist, type Vec, wrap } from "../sim/geometry";
import { canReturn } from "../sim/pilot";
import { canAnchor, type Sail, type Ship } from "../sim/sailing";
import { siteById } from "../sim/sites";
import { islandById } from "../sim/world";

const TICK_MS = 1000 / TICKS_PER_SECOND;
/** Longest stretch one frame may cover, so a sleeping tab doesn't sail on without you. */
const MAX_FRAME_MS = 100;
const NOTICE_MS = 9000;
/** For the ones worth reading twice. */
const LONG_NOTICE_MS = 18_000;
/** How often to check whether the ship could still get back from the rim. */
const EDGE_TICKS = TICKS_PER_SECOND / 2;
const WAKE_LENGTH = 70;
const WAKE_GAP = 9;

export type Speed = 1 | 2 | 4;

export interface Notice {
  id: number;
  text: string;
  left: number;
}

/** A game being played: turns real time into ticks, queues orders, and collects what to show. */
export class Session {
  speed: Speed = 1;
  paused = false;
  /** Stopped by an open menu, whatever the player's own pause says. */
  held = false;
  notices: Notice[] = [];
  wake: Vec[] = [];
  /** The warning to show while the current is stronger than anything the sails can do about it. */
  adrift: string | null = null;
  #owed = 0;
  #before: Ship | null = null;
  #noticeId = 0;

  constructor(readonly game: Game) {
    // Nobody is holding a key yet, even if they were when the game was saved.
    this.order({ type: "rudder", to: 0 });
    if (game.tick === 0) this.notify(NOTICE.start, LONG_NOTICE_MS);
  }

  frame(realMs: number): void {
    if (this.paused || this.held) return;
    const ms = Math.min(realMs, MAX_FRAME_MS);
    for (const n of this.notices) n.left -= ms;
    this.notices = this.notices.filter((n) => n.left > 0);
    this.#owed += ms * this.speed;
    while (this.#owed >= TICK_MS) {
      this.#owed -= TICK_MS;
      this.#tick();
    }
  }

  #tick(): void {
    this.#before = { ...this.game.ship };
    for (const event of step(this.game, [])) this.#report(event);
    if (this.game.tick % EDGE_TICKS === 0) this.#watchEdge();
    const { ship } = this.game;
    const last = this.wake.at(-1);
    if (!last || dist(last, ship) > WAKE_GAP) {
      this.wake.push({ x: ship.x, y: ship.y });
      if (this.wake.length > WAKE_LENGTH) this.wake.shift();
    }
  }

  #watchEdge(): void {
    const stuck = !canReturn(this.game);
    const warning = !stuck ? null : canAnchor(this.game.ship) ? NOTICE.edge : NOTICE.tooLate;
    if (warning && warning !== this.adrift) this.#alert(warning);
    this.adrift = warning;
  }

  /** Something that needs the player now: say so, and stop hurrying. */
  #alert(text: string): void {
    this.speed = 1;
    this.notify(text, LONG_NOTICE_MS);
  }

  #report(event: GameEvent): void {
    console.debug("event", this.game.tick, event);
    switch (event.type) {
      case "aground": {
        const { name } = islandById(this.game.world, event.island);
        if (event.damage < 1) this.notify(NOTICE.aground(name));
        else
          this.#alert(event.damage < HULL.worst / 2 ? NOTICE.struck(name) : NOTICE.cracked(name));
        break;
      }
      case "holed":
        this.#alert(NOTICE.holed);
        break;
      case "hungry":
        this.#alert(NOTICE.hungry);
        break;
      case "refused":
        this.notify(REFUSED[event.why]);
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
        this.#alert(NOTICE.trade(story, gift, cost));
        break;
      }
      case "trade-over":
        this.notify(TRADES[event.trade].farewell, LONG_NOTICE_MS);
        break;
      case "job-done":
        this.notify(NOTICE.jobDone(RECIPES[event.recipe].name));
        break;
      case "anchor-dragged":
        this.notify(NOTICE.anchorDragged);
        break;
      case "entered-region": {
        const region = this.game.world.regions[event.region];
        if (!region) throw new Error(`no region ${event.region}`);
        this.notify(NOTICE.entered(region.name));
        break;
      }
      case "lost-over-rim":
      case "sunk":
        this.#before = null;
        this.wake = [];
        this.#alert(event.type === "sunk" ? NOTICE.sunk : NOTICE.lost);
        break;
    }
  }

  notify(text: string, ms = NOTICE_MS): void {
    this.notices = this.notices.filter((n) => n.text !== text).slice(-2);
    this.notices.push({ id: ++this.#noticeId, text, left: ms });
  }

  /** Orders count at once, even when paused; only time waits. */
  order(command: Command): void {
    for (const event of obey(this.game, command)) this.#report(event);
  }

  trimSail(by: 1 | -1): void {
    const now = this.game.ship.sail;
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
    const from = this.#before;
    if (!from) return ship;
    const t = this.#owed / TICK_MS;
    return {
      ...ship,
      x: from.x + (ship.x - from.x) * t,
      y: from.y + (ship.y - from.y) * t,
      heading: from.heading + wrap(ship.heading - from.heading) * t,
    };
  }
}
