import type { ModeId, TemperId } from "../content/music";
import type { HazardKind } from "../content/rim";
import type { SiteKind } from "../content/sites";
import { BED, BED_IDS, type BedId, DESK, SOUNDS, type SoundId } from "../content/sounds";
import { CURRENT, HULL } from "../content/tuning";
import { currentAt } from "../sim/fields";
import type { Game, GameEvent } from "../sim/game";
import { dist } from "../sim/geometry";
import { windOver } from "../sim/handling";
import { inPort } from "../sim/port";
import { bandOrHub } from "../sim/regions";
import { currentShare } from "../sim/relics";
import { beamAt, type Hazard, tideAt } from "../sim/rim";
import { hiss } from "../sim/seas/asylum-water";
import { siteById } from "../sim/sites";
import { isHeld, isNight, secondsOf } from "../sim/state";
import type { IslandEvent } from "./news";
import type { Scene, SceneNote } from "./replay";
import type { Notice, Session } from "./session";

/** Something the player is being shown, as it is shown. Nothing here is told by its sound alone. */
export type Happening =
  | { what: "event"; event: GameEvent }
  | { what: "notice"; notice: Notice }
  | { what: "note"; note: SceneNote; scene: Scene }
  /** An order has been carried out, so things may look different. */
  | { what: "order" };

/** A sound, and how many seconds after the rest. */
export interface Cue {
  sound: SoundId;
  after?: number;
}

// ---- What is said of each thing that happens

const HAZARD_SOUNDS: Record<HazardKind, SoundId> = {
  wave: "wave",
  light: "scorch",
  engine: "tide",
};

type Type = GameEvent["type"];
type Of<T extends Type> = Extract<GameEvent, { type: T }>;
type Says<T extends Type> = SoundId | null | ((event: Of<T>, game: Game) => SoundId | null);

const hazardIn = (e: { hazard: number }, { world }: Game): SoundId | null => {
  const hazard = world.hazards.find((h) => h.id === e.hazard);
  return hazard ? HAZARD_SOUNDS[hazard.kind] : null;
};

/**
 * The sound of each event. Null has three reasons: the notice about it is enough, or comes later; it
 * opens something, which has a sound of its own (`changes`); or it is part of a fight (`ofNote`).
 */
const EVENTS: { [T in Type]: Says<T> } = {
  aground: ({ damage }) => (damage < 1 ? "bump" : "aground"),
  "claim-log": null,
  "anchor-dragged": "anchor-up",
  "entered-region": "region",
  "lost-over-rim": "sinking",
  sunk: "sinking",
  foundered: "sinking",
  // The notice says it, as it does of the rim.
  "deep-ahead": null,
  "too-deep": null,
  "turned-back": null,
  "deep-left": null,
  holed: null,
  hungry: null,
  supply: null,
  burning: null,
  refused: "refused",
  "hold-full": null,
  "site-empty": null,
  "site-mood": ({ mood }) => (["noticed", "uneasy"] as const)[mood - 1] ?? null,
  "site-shut": null,
  find: "find",
  trade: "trade",
  "trade-over": null,
  "job-done": "done",
  level: "level",
  improved: "done",
  stowed: null,
  bought: null,
  sold: null,
  hailed: null,
  rumour: "talk",
  gossip: "talk",
  "gave-in": null,
  "stood-up": "refused",
  parted: null,
  "battle-joined": null,
  battle: null,
  "battle-over": null,
  spoils: ({ choose }) =>
    choose === "sink"
      ? "sinking"
      : choose === "loot"
        ? null
        : choose === "release"
          ? "way"
          : "done",
  claimed: null,
  "holding-lost": null,
  stage: null,
  "holding-hungry": null,
  built: null,
  "made-at": null,
  "raid-coming": null,
  raid: null,
  launched: "launched",
  "brought-in": "launched",
  refitted: "launched",
  "found-gadget": "find",
  "part-saved": null,
  "signed-on": "done",
  "person-lost": null,
  unpaid: null,
  "region-won": null,
  "region-lost": null,
  "office-open": null,
  "office-shut": null,
  "office-pay": null,
  taken: null,
  fell: null,
  "powers-war": null,
  "powers-peace": null,
  terms: ({ kind }) => (kind === "war" ? "war" : "agreed"),
  tribute: null,
  "tribute-over": null,
  envoy: null,
  "captain-hired": null,
  "captain-mood": null,
  "captain-offer": null,
  "captain-gone": null,
  "captain-raid": null,
  "captain-sunk": null,
  "captain-idle": null,
  "hub-open": null,
  "hub-cleared": "done",
  "hub-shut": null,
  "hub-asks": null,
  won: null,
  tale: null,
  told: "card-told",
  "hazard-seen": hazardIn,
  hazard: hazardIn,
  "relic-seen": "machine",
  "relic-fed": "machine",
  "relic-stopped": "machine-stops",
  "beast-seen": ({ beast }) => beast,
  "beast-gone": null,
  "beast-ate": "follower-eats",
  "beast-fed": "follower-likes",
  "beast-brought": "find",
  "beast-leaving": "visitor",
  "carried-off": "visitor",
  "storm-coming": (_, { ship }) => (ship.anchored ? null : "alarm"),
  clay: null,
  "storm-here": null,
  "storm-rips": "hit-rig",
  "storm-hurts": "hit-hull",
  "storm-over": null,
  "port-news": null,
  answered: ({ yes }) => (yes ? "agreed" : "refused"),
};

/** Told of once the fight is over, if there is one on. So that is when they are heard, as a notice. */
const LATER = new Set<Type>([
  "launched",
  "brought-in",
  "refitted",
  "found-gadget",
  "hub-cleared",
  "terms",
  "level",
]);

function ofEvent(event: GameEvent, { game, scene }: Session): SoundId | null {
  if (scene && LATER.has(event.type)) return null;
  const says = EVENTS[event.type] as Says<Type>;
  return typeof says === "function" ? says(event, game) : says;
}

/** News of the islands is held back until there is room for it, so it is heard along with its notice. */
function ofNews(event: IslandEvent): SoundId | null {
  switch (event.type) {
    case "claimed":
    case "raid-coming":
    case "raid":
    case "region-won":
    case "region-lost":
      return event.type;
    case "holding-lost":
      return event.why === null ? null : "island-lost";
    case "built":
    case "office-open":
      return "done";
    default:
      return null;
  }
}

function ofNotice({ news, urgent }: Notice): SoundId {
  const last = news?.events.at(-1);
  return (last && ofNews(last)) ?? (urgent ? "alarm" : "notice");
}

const HITS = { hull: "hit-hull", rig: "hit-rig", crew: "hit-crew" } as const;
const SHOTS = { muskets: "musket", guns: "guns", chaser: "chaser" } as const;

/** What is heard as the fight on the page moves on by a note. */
export function ofNote(note: SceneNote, scene: Scene): Cue[] {
  switch (note.what) {
    case "moved":
      return [{ sound: "way" }];
    case "fired":
      return [
        { sound: SHOTS[note.by ?? "muskets"] },
        { sound: note.hits > 0 ? HITS[note.aim] : "miss", after: DESK.flight },
      ];
    case "braced":
      return [{ sound: "brace" }];
    case "mended":
      return [{ sound: "hammer" }];
    case "boarded":
      return [{ sound: "boarding" }];
    case "struck":
      return [{ sound: scene.fighters[note.who]?.side === "you" ? "beaten" : "struck" }];
    case "sank":
      return [{ sound: "sinking" }];
    case "fled":
      return [{ sound: "fled" }];
    case "lost":
      return [{ sound: "toll", after: DESK.flight * 2 }];
    case "tended":
      return [{ sound: note.done >= note.needs ? "machine-done" : "machine" }];
    case "pushed":
      return [{ sound: "machine-push" }];
    // Nothing to hear in a new round, a turn on the spot, or the current. A fight begins with its own.
    case "round":
    case "turned":
    case "drifted":
    case "joined":
      return [];
  }
}

export function cuesFor(happening: Happening, session: Session): Cue[] {
  switch (happening.what) {
    case "event": {
      const sound = ofEvent(happening.event, session);
      return sound ? [{ sound }] : [];
    }
    case "notice":
      return [{ sound: ofNotice(happening.notice) }];
    case "note":
      return ofNote(happening.note, happening.scene);
    case "order":
      return [];
  }
}

// ---- What can be heard to have changed

/** What is on the page that makes a sound when it is no longer the same. */
export interface Look {
  fighting: boolean;
  meeting: number | null;
  card: string | null;
  page: Session["page"];
  waiting: string | null;
  sail: number;
  anchored: boolean;
  /** How many things are on home's queue. */
  jobs: number;
  hull: number;
  coin: number;
  hold: number;
  /** Whether goods and coin are being handled by the player, and not only eaten and paid out. */
  dealing: boolean;
}

export function lookAt(session: Session): Look {
  const { game, scene, held } = session;
  const { ship, jobs, meeting } = game;
  return {
    fighting: scene !== null,
    meeting: meeting?.boat ?? null,
    card: session.card,
    page: session.page,
    // An envoy is on the page only with nothing else open over the sea.
    waiting: scene || held || session.point ? null : session.waiting,
    sail: ship.sail,
    anchored: ship.anchored,
    jobs: jobs.length,
    hull: ship.hull,
    coin: game.coin,
    hold: Object.values(ship.hold).reduce((sum, n) => sum + n, 0),
    dealing: held || meeting !== null || scene !== null,
  };
}

/** Points of hull that somebody must have mended. Less than this, and it mended by itself. */
const MENDED = 3;
const PAGES = { opening: "hub-opens", question: "hub-asks", epilogue: "won" } as const;

export function changes(was: Look, now: Look): Cue[] {
  const heard: SoundId[] = [];
  if (now.fighting && !was.fighting) heard.push("battle");
  if (now.meeting !== null && now.meeting !== was.meeting) heard.push("meeting");
  if (now.card !== null && now.card !== was.card) heard.push("card");
  if (now.page !== null && now.page !== was.page) heard.push(PAGES[now.page]);
  if (now.waiting !== null && now.waiting !== was.waiting) heard.push("envoy");
  if (now.anchored !== was.anchored) heard.push(now.anchored ? "anchor-down" : "anchor-up");
  // An anchor takes the sail in with it, and that is one thing to hear.
  else if (now.sail !== was.sail) heard.push(now.sail > was.sail ? "sail-up" : "sail-down");
  const isMended = now.hull - was.hull >= MENDED && !now.fighting;
  if (isMended || now.jobs > was.jobs) heard.push("hammer");
  const isMoved = (from: number, to: number) => to > from || (to < from && now.dealing);
  if (isMoved(Math.floor(was.coin), Math.floor(now.coin))) heard.push("coin");
  if (isMoved(was.hold, now.hold)) heard.push("goods");
  return heard.map((sound) => ({ sound }));
}

/** Of everything that happened together, what is heard of it: the few that matter most, one after another. */
export function choose(cues: readonly Cue[]): Required<Cue>[] {
  const rank = ({ sound }: Cue) => SOUNDS[sound].rank;
  const others = cues.filter((c) => c.sound !== "notice" && c.sound !== "alarm");
  const worst = Math.max(-1, ...others.map(rank));
  const isAnswered = worst >= 2 || others.some((c) => c.sound === "refused" || c.sound === "level");
  const left = cues.filter((c, i) => {
    if (cues.findIndex((o) => o.sound === c.sound) !== i) return false;
    // The thing itself says as much as the notice about it does,
    if (c.sound === "notice" && (isAnswered || cues.some((o) => o.sound === "alarm"))) return false;
    if (c.sound === "alarm" && worst >= 3) return false;
    // and nobody listens to the small change while a ship goes down.
    return worst < 4 || rank(c) >= 2;
  });
  const best = [...left].sort((a, b) => rank(b) - rank(a)).slice(0, DESK.together);
  return left
    .filter((c) => best.includes(c))
    .map(({ sound, after = 0 }, i) => ({ sound, after: after + i * DESK.apart }));
}

// ---- What is there all the time

/** Whether time at sea is stopped. A fight has no time to stop, except by opening the menu over it. */
export function isStill({ paused, held, scene, game, card, page }: Session): boolean {
  if (scene) return held;
  return paused || held || isHeld(game) || card !== null || page !== null;
}

/** What the crew is gathering, if they are at it now. */
export function workNow(session: Session): SiteKind | null {
  const { work, world } = session.game;
  if (!work || session.scene || isStill(session)) return null;
  return siteById(world, work.site).kind;
}

/** How loud a part of the sea is, and how far its pitch has come up, both from 0 to 1. */
export interface Strength {
  level: number;
  tone: number;
}

const NOTHING: Strength = { level: 0, tone: 0 };
const share = (n: number): number => Math.min(1, Math.max(0, n));
const even = (n: number): Strength => ({ level: share(n), tone: share(n) });

/** A hazard is heard a little before it can reach the ship, and best from well inside. */
function nearness(hazard: Hazard, game: Game): number {
  const { hears, full } = BED;
  const off = dist(hazard, game.ship);
  return share((hazard.reach + hears - off) / (hazard.reach * (1 - full) + hears));
}

const HAZARD_BEDS: Record<HazardKind, (hazard: Hazard, near: number, game: Game) => Strength> = {
  wave: (_, near) => even(near),
  light: (hazard, near, game) => {
    const { x, y } = game.ship;
    const bearing = Math.atan2(y - hazard.y, x - hazard.x);
    const lit = (1 + Math.cos(bearing - beamAt(hazard, secondsOf(game)))) / 2;
    return { level: near * (0.3 + 0.7 * lit ** 4), tone: lit ** 4 };
  },
  engine: (hazard, near, game) => {
    const tide = tideAt(hazard, secondsOf(game));
    return { level: near * (0.4 + 0.6 * Math.abs(tide)), tone: (1 + tide) / 2 };
  },
};

/** The sea leaving over the edge, as a share of the fastest it goes anywhere. */
function pullAt(game: Game): number {
  const { x, y } = currentAt(game.world, game.ship);
  const fall = Math.max(0, Math.hypot(x, y) - CURRENT.base);
  return share((fall * currentShare(game, game.ship)) / CURRENT.rim);
}

/** How the sea sounds from here. */
export function bedOf(session: Session): Record<BedId, Strength> {
  const { game, scene } = session;
  const { ship } = game;
  const all = Object.fromEntries(BED_IDS.map((id) => [id, NOTHING])) as Record<BedId, Strength>;
  // The roar is only worth hearing once it is more than the sea's own drift.
  all.rim = even(Math.sqrt(pullAt(game)) * 1.25 - 0.25);
  if (scene) {
    all.wind = even(scene.wind.strength * 0.8);
    all.sea = even(0.5 + scene.wind.strength * 0.3);
    return all;
  }
  const wind = windOver(game, ship).strength;
  const port = inPort(game);
  const shelter = port ? BED.port : ship.anchored ? BED.anchored : 1;
  const sails = BED.furled + ((1 - BED.furled) * ship.sail) / 2;
  all.wind = { level: share(wind * sails * shelter), tone: share(wind) };
  all.sea = { level: share((0.45 + 0.55 * wind) * shelter), tone: share(wind * shelter) };
  all.hull = even(ship.speed / 150);
  all.wave = even(hiss(game));
  all.quay = even(port ? 1 : ship.anchored ? 0.4 : 0);
  for (const hazard of game.world.hazards) {
    const near = nearness(hazard, game);
    if (near === 0) continue;
    const heard = HAZARD_BEDS[hazard.kind](hazard, near, game);
    if (heard.level > all[hazard.kind].level) all[hazard.kind] = heard;
  }
  return all;
}

/** What the music goes by. */
export interface Mood {
  mode: ModeId;
  temper: TemperId;
}

export function moodOf({ game, scene, adrift }: Session): Mood {
  const region = game.world.regions[game.region];
  const mode = region ? bandOrHub(region) : "easy";
  const inDanger =
    adrift !== null || game.ship.hull < HULL.holed || game.boats.some((b) => b.mood === "chasing");
  const temper = scene ? "fight" : inDanger ? "danger" : isNight(game) ? "night" : "day";
  return { mode, temper };
}
