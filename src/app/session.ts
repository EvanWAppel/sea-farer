import { NOTICE } from "../content/text";
import { TICKS_PER_SECOND } from "../content/tuning";
import { type Command, type Game, type GameEvent, islandById, step } from "../sim/game";
import { dist, type Vec, wrap } from "../sim/geometry";
import type { Sail, Ship } from "../sim/sailing";

const TICK_MS = 1000 / TICKS_PER_SECOND;
/** Longest stretch one frame may cover, so a sleeping tab doesn't sail on without you. */
const MAX_FRAME_MS = 100;
const NOTICE_MS = 9000;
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
  #owed = 0;
  #orders: Command[] = [];
  #before: Ship | null = null;
  #noticeId = 0;

  constructor(readonly game: Game) {
    // Nobody is holding a key yet, even if they were when the game was saved.
    this.order({ type: "rudder", to: 0 });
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
    const events = step(this.game, this.#orders);
    this.#orders = [];
    for (const event of events) this.#report(event);
    const { ship } = this.game;
    const last = this.wake.at(-1);
    if (!last || dist(last, ship) > WAKE_GAP) {
      this.wake.push({ x: ship.x, y: ship.y });
      if (this.wake.length > WAKE_LENGTH) this.wake.shift();
    }
  }

  #report(event: GameEvent): void {
    console.debug("event", this.game.tick, event);
    switch (event.type) {
      case "aground":
        this.notify(NOTICE.aground(islandById(this.game.world, event.island).name));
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
        this.#before = null;
        this.wake = [];
        this.notify(NOTICE.lost);
        break;
    }
  }

  notify(text: string): void {
    this.notices = this.notices.filter((n) => n.text !== text).slice(-2);
    this.notices.push({ id: ++this.#noticeId, text, left: NOTICE_MS });
  }

  order(command: Command): void {
    this.#orders.push(command);
  }

  /** What the ship will be doing once the waiting orders are carried out. */
  #intended(): { sail: Sail; anchored: boolean } {
    let { sail, anchored } = this.game.ship;
    for (const order of this.#orders) {
      if (order.type === "sail") {
        sail = order.set;
        if (sail > 0) anchored = false;
      }
      if (order.type === "anchor") {
        anchored = order.down;
        if (anchored) sail = 0;
      }
    }
    return { sail, anchored };
  }

  trimSail(by: 1 | -1): void {
    const now = this.#intended().sail;
    const set = Math.min(2, Math.max(0, now + by)) as Sail;
    if (set !== now) this.order({ type: "sail", set });
  }

  toggleAnchor(): void {
    this.order({ type: "anchor", down: !this.#intended().anchored });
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
