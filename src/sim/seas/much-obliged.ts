import { LOYALTY } from "../../content/captains";
import type { Conflict, Speech, Step, TalkKind } from "../../content/claiming";
import type { Contact } from "../../content/contacts";
import { TITLES } from "../../content/levels";
import {
  CASTLE,
  clues,
  entries,
  labels as l,
  locals,
  pictures,
  portraits,
  rules as r,
  SEA,
  shores,
  words as w,
} from "../../content/seas/much-obliged-words";
import { links } from "../../content/seas/sea-links";
import { abroad, HILT } from "../../content/seas/up-to-the-hilt-words";
import { next } from "../rng";
import type { SeaTools } from "../sea-tools";
import { type ClaimResponse, type Game, type GameEvent, secondsOf, ticksIn } from "../state";
import type { raiseRock } from "../story";
import type { World } from "../world";
import { lance } from "./fittings";
import { graffiti } from "./free-frunkle";
import { answerHail, fleet, mural, passage, rites } from "./much-obliged-water";

export function chart(world: World, add: typeof raiseRock) {
  const sea = world.regions.find((s) => s.name === SEA);
  if (!sea) throw Error("Missing inner sea");
  for (const [index, id] of r.ids.entries()) {
    const land = world.islands.find((i) => i.id === id && i.region === sea.id);
    const shore = shores[index + 1];
    if (!land || !shore) throw Error("Missing shore");
    land.name = shore.island;
  }
  Object.assign(add(world, { x: sea.x + r.castle.x, y: sea.y + r.castle.y }, r.castle.id), {
    name: CASTLE,
    nick: l.nick,
  });
}
const log = (text: string): GameEvent => ({ type: "claim-log", text });
const here = (g: Game, id: number) => g.world.islands.find((i) => i.id === id)?.name;
const memory = (g: Game) => g.seas[SEA]?.facts;
function facts(g: Game) {
  const f = memory(g);
  if (!f) throw Error("Missing Much Obliged");
  return f;
}
const title = (g: Game, line: string) =>
  line.replace(TITLES.conquest.man, TITLES.conquest[g.gender]);
export function first(g: Game) {
  const knight = l.accepts[g.gender];
  return { lines: [l.first, w.glove, knight, w.laundry, w.polite] };
}
function local(place: string) {
  const index = shores.findIndex((i) => i.island === place);
  return locals[index < 3 ? index : index + 1];
}
export function contact(g: Game, c: Contact): Contact {
  const f = memory(g);
  const place = c.island;
  if (place === "Margin" && !f?.guy) return c;
  const person = local(place);
  if (!person) return c;
  const end = f?.caught && place !== CASTLE ? "line" : f?.end;
  const line = end === "line" || end === "curse" ? person[end] : person.greeting;
  const text = place === "Swoon" && end && !f?.women ? w.baths : line;
  const card = place === CASTLE && end === "line";
  const name = card ? locals[6].name : person.name;
  const opening = [
    card && l.card,
    place === CASTLE && g.seas[SEA]?.pressed && l.door,
    place === "Favour" && f?.washed && l.receipt,
    place === "Blot" && l.page,
    place === "Blot" && f?.asleep && l.asleep,
  ]
    .filter(Boolean)
    .join(" ");
  let face: Pick<Contact, "portrait" | "description"> | undefined;
  if (place === "Margin") face = portraits.snail;
  else if (card) face = portraits.card;
  else if (place === CASTLE && end === "curse") face = portraits.old;
  else if (place === "Tilt" && g.holdings.some((h) => here(g, h.island) === place))
    face = portraits.osbert;
  return { ...c, ...face, name, opening, line: text, greeting: text };
}
export function landing(g: Game, id: number) {
  const place = here(g, id);
  if (!place) return;
  const speaker = local(place);
  const m = g.seas[SEA];
  if (!speaker || !m?.pressed || m.facts[`thrown${id}`]) return;
  const line =
    place === "Margin" && !m.facts.trip ? speaker.thrown.replace(l.twice, l.once) : speaker.thrown;
  return { speaker: speaker.name, lines: place === "Tilt" ? [line, locals[3].thrown] : [line] };
}
export function visit(g: Game, id: number) {
  const place = here(g, id);
  if (!place) return;
  const f = memory(g);
  const lines: string[] = [];
  if (place === "Tilt")
    lines.push(
      locals[3][f?.caught ? "line" : f?.end === "line" || f?.end === "curse" ? f.end : "greeting"],
    );
  if (place === "Blot") lines.push(graffiti(g, l.page).join(" "), w.spacing);
  if (place === CASTLE) {
    lines.push(clues[CASTLE]);
    if (f?.end === "curse" && !f.caught)
      lines.push(l.chin(Math.floor((g.tick - Number(g.seas[SEA]?.settled)) / ticksIn(r.year))));
  }
  const picture = mural(g, id);
  if (picture) lines.push(picture);
  if (lines.length)
    return { kind: "inspect" as const, label: place === "Tilt" ? locals[3].name : l.look, lines };
}
export function anchor(g: Game, id: number) {
  const f = facts(g),
    place = here(g, id);
  if (!place || !local(place)) return;
  const events: GameEvent[] = [];
  if (place === "Blot" && f.fig) f.asleep = next(g.rng) < r.paint;
  const clue = clues[place as keyof typeof clues];
  if (clue && (place !== "Margin" || f.guy) && !f[`clue${id}`]) {
    f[`clue${id}`] = true;
    events.push(log(clue));
    if (Object.keys(f).filter((k) => k.startsWith("clue")).length === r.clues)
      events.push(log(l.clue));
  }
  f[`visited${id}`] = true;
  return events;
}
export function aboard(g: Game): Speech | undefined {
  const f = facts(g);
  const dinner = g.seas["Over My Dead Body"]?.facts.end;
  switch (f.scene) {
    case "margin":
      return { lines: [w.last, w.smile, w.reply] };
    case "guy":
      return { lines: [l.neighbour] };
    case "swoon":
      return { speaker: l.captain, lines: [w.join, w.empty] };
    case "line":
      return { lines: [w.nicer, w.inherit, ...(dinner === "list" ? [links.letter] : [])] };
    case "curse":
      return {
        lines: [w.knee, w.start, ...(dinner === "nip" || dinner === "wrap" ? [links.form] : [])],
      };
  }
  return passage(g);
}
export function onTalk(g: Game, kind: TalkKind, id: number | undefined, choice: number | null) {
  const f = facts(g);
  if (kind === "landing" && id !== undefined) f[`thrown${id}`] = true;
  if (id === undefined && kind === "visit") {
    if (f.scene) delete f.scene;
    else return answerHail(g, choice);
  }
  return;
}
export function resume(g: Game): Step {
  const z = g.seas.Kopekiya?.facts;
  const nul = g.world.islands.find((i) => i.name === "Nul");
  const waiting = memory(g)?.post !== undefined;
  const turns = [w.lady, w.queue];
  if (!z?.resume) {
    const write = nul && z?.[`visit${nul.id}`] && !waiting;
    return {
      text: w.missing,
      turns: [...turns, waiting ? l.sent : w.missing],
      choices: [
        write
          ? {
              says: l.write,
              after: l.sent,
              act: (game) => {
                facts(game).post = game.tick + ticksIn(r.post);
                return [];
              },
            }
          : { says: l.later, act: () => [] },
      ],
    };
  }
  const done = (sea: string) => g.seas[sea]?.settled != null;
  const checked = [
    done("The Reasonable Sea"),
    rites(g) === "burned",
    rites(g) === "kept",
    g.seas.Tena?.facts.ending === "mandate",
    z.organized,
    z.forged,
    g.seas["Mai Tai Town"]?.facts.mixed,
    Object.values(g.seas).some((m) => m.facts.blessing),
    memory(g)?.edge,
    memory(g)?.title,
  ];
  const read = entries
    .filter((_, i) => checked[i])
    .slice(-r.entries)
    .flatMap(([a, b]) => [title(g, a), b]);
  return {
    text: w.lady,
    turns: [...turns, ...read],
    choices: [{ says: l.show, after: [w.sword, w.reapply].join("\n"), log: l.sword }],
  };
}
export function lists(g: Game): Step {
  return {
    text: w.fanshaw,
    turns: [w.fanshaw, w.titles],
    choices: [{ says: title(g, w.emperor), after: [w.weeps, w.happy].join("\n") }],
  };
}
function distress(g: Game, island: number, tools: SeaTools): GameEvent[] {
  const land = g.world.islands.find((i) => i.id === island);
  if (!land) throw Error("Missing Swoon");
  const ship = tools.newShip(g.world, land, secondsOf(g), r.stores, "brig");
  ship.hands = r.women;
  ship.gear = ["grapnels", "muskets"];
  const id = g.nextCaptain++;
  facts(g).distress = id;
  g.captains.push({
    id,
    island,
    name: l.captain,
    habit: "duels",
    loyalty: LOYALTY.starts,
    owed: 0,
    called: l.ship,
    ship,
    leg: null,
    ready: g.tick,
    order: { kind: "escort" },
    offer: null,
  });
  return [{ type: "captain-hired", id }, log(l.join)];
}
export function business(g: Game, place: string, main?: Step): Step | undefined {
  if (place === "Forty Kings" && g.seas[HILT]?.facts.end) {
    const tell = { says: abroad.ticket, after: abroad.pond, act: () => [] };
    return main
      ? { ...main, choices: [...main.choices, tell] }
      : { text: local(place)?.greeting ?? w.lady, choices: [tell] };
  }
  if (main) return;
  const f = memory(g);
  if (
    place === "Swoon" &&
    f?.women &&
    g.called !== l.ship &&
    ![...g.captains, ...g.laidUp].some((s) => s.called === l.ship)
  )
    return {
      text: w.join,
      speaker: { name: l.captain, ...portraits.captain },
      choices: [{ says: l.call, act: distress }],
    };
  if (place === "Lists" && f?.lists)
    return {
      text: w.happy,
      choices: [
        {
          says: l.lists,
          after: next({ ...g.rng }) < r.win ? l.prize : l.miss,
          act: (game) => {
            if (next(game.rng) >= r.win) return [log(l.miss)];
            game.coin += r.prize;
            return [log(l.prize)];
          },
        },
      ],
    };
}
export function finish(g: Game, { island, step, choice }: ClaimResponse, tools: SeaTools) {
  const f = facts(g);
  if (step === "conflict") {
    f.end = choice === 0 ? "line" : "curse";
    f.scene = f.end;
    if (f.end === "curse") {
      const castle = g.world.islands.find((i) => i.id === island);
      if (!castle) throw Error("Missing castle");
      Object.assign(f, {
        x: castle.x,
        y: castle.y,
        start: g.tick + ticksIn(r.year),
        last: g.tick,
        paid: g.tick,
        letter: g.tick,
      });
    }
    return [];
  }
  switch (here(g, island)) {
    case "Swoon":
      f.women = true;
      f.scene = "swoon";
      return distress(g, island, tools);
    case "Margin":
      f.guy = true;
      f.trip = true;
      f.scene = "margin";
      return anchor(g, island) ?? [];
    case "Lists":
      f.lists = true;
      f.title = true;
      break;
    case "Favour":
      f.washed = true;
      break;
    case "Blot":
      f.fig = true;
      f.paint = g.tick;
      break;
    case "Arrears":
      f.date = true;
      break;
    case "Forty Kings":
      f.sword = true;
      break;
  }
  return [];
}
export function claimed(g: Game, id: number) {
  const f = facts(g);
  if (here(g, id) === "Margin" && !f.guy) {
    f.guy = true;
    f.scene = "guy";
  }
}
export const defeated = (g: Game) => memory(g)?.defeated === true;
function runPass(g: Game, id: number, tools: SeaTools): GameEvent[] {
  const f = facts(g);
  f.title = true;
  const n = Number(f.pass ?? 0) + 1;
  const events: GameEvent[] = [];
  const help = g.captains.some((c) => c.id === f.distress && c.order?.kind === "escort");
  const enemies = n === r.passes ? fleet(g) : 0;
  const odds =
    (g.ship.kind === "leviathan" ? r.leviathan : r.frigate) -
    (lance.fitted(g) ? 0 : r.bent) -
    Math.max(0, enemies - (help ? r.escort : 0)) * r.pressure;
  const hit = next(g.rng) < odds;
  f.hits = Number(f.hits ?? 0) + Number(hit);
  f.hit = hit;
  f.pass = n;
  if (n < r.passes) return events;
  if (enemies > 0) f.sunk = Number(f.sunk ?? 0) + Math.min(enemies, 1 + Number(help));
  f.pass = 0;
  const won = f.hits >= r.needed;
  f.hits = 0;
  f.lost = !won;
  if (won) {
    f.defeated = true;
    events.push(...tools.takeIsland(g, id, "agreement"), log(l.defeat), log(l.knights));
    if (g.seas[SEA]?.pressed) events.push(log(l.giants));
  }
  return events;
}
export function joust(
  g: Game,
  c: Conflict,
  _perks: readonly string[],
  shore?: string,
): Step | undefined {
  const f = facts(g);
  if (shore !== CASTLE) return;
  if (f.defeated)
    return {
      ...c,
      hideButton: true,
      turns: [w.beaten, g.seas[SEA]?.pressed ? w.tuesday : w.arrives, w.chin],
    };
  const n = Number(f.pass ?? 0);
  const ready = g.ship.kind === "frigate" || g.ship.kind === "leviathan";
  const turns: string[] = n
    ? [f.hit ? l.hit : l.lost]
    : [title(g, f.title ? w.challenge : w.unheard)];
  if (n === 0 && f.lost) turns.unshift(w.lost);
  if (n === 0 && !lance.fitted(g)) turns.push(l.lent);
  if (n === 2) {
    turns.push(w.cheat, w.eleven, l.fleet(fleet(g)));
    if (g.captains.some((c) => c.id === f.distress && c.order?.kind === "escort"))
      turns.push(l.aid);
  }
  const wait = { says: l.wait, after: w.wait, act: () => [] };
  if (!ready) turns.push(l.need);
  return {
    text: w.challenge,
    turns,
    choices: ready ? [{ says: l.pass(n + 1), act: runPass }, wait] : [wait],
  };
}
export function valid(g: Game) {
  const f = memory(g);
  if (!f) return true;
  const challenge = g.claims.conflicts.find((c) => here(g, c.island) === CASTLE);
  const result = challenge?.result;
  if (f.defeated && !challenge) return false;
  const solved = (place: string) =>
    g.claims.problems.some((p) => p.step === null && here(g, p.island) === place);
  for (const [flag, place] of Object.entries({
    fig: "Blot",
    trip: "Margin",
    lists: "Lists",
    women: "Swoon",
    sword: "Forty Kings",
    date: "Arrears",
    washed: "Favour",
  })) {
    if ((f[flag] === true) !== solved(place)) return false;
  }
  if (
    f.distress !== undefined &&
    (!Number.isInteger(f.distress) ||
      Number(f.distress) >= g.nextCaptain ||
      g.captains.some((c) => c.id === f.distress && c.name !== l.captain))
  )
    return false;
  for (const [key, value] of Object.entries(f)) {
    if (key.startsWith("art:")) {
      const land = g.world.islands.find((i) => i.id === Number(key.slice(4)));
      if (
        !land ||
        !f.fig ||
        f[`wall:${land.region}`] !== land.id ||
        typeof value !== "number" ||
        !pictures[value]
      )
        return false;
    }
    if (key.startsWith("wall:")) {
      const land = g.world.islands.find((i) => i.id === value);
      if (!land || key !== `wall:${land.region}` || f[`art:${land.id}`] === undefined) return false;
    }
    if (
      key.startsWith("wet:") &&
      (!Number.isFinite(value) || !r.snailPictures.some((n) => f[`art:${key.slice(4)}`] === n))
    )
      return false;
  }
  return (
    (!result || f.defeated === true) &&
    f.end === (result ?? undefined) &&
    (!f.caught || f.end === "curse") &&
    (!f.trip || f.guy === true) &&
    (!f.distress || f.women === true) &&
    (f.pass === undefined || [0, 1, 2].includes(Number(f.pass))) &&
    (f.end !== "curse" ||
      ["x", "y", "start", "last", "paid", "letter"].every((k) => Number.isFinite(f[k])))
  );
}
