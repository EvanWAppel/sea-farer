import { SEA_CLAIMS, type SeaClaims, type Speech, type TalkKind } from "../content/claiming";
import { DEEP } from "../content/deep";
import { UR_GAMESH } from "../content/ur-gamesh";
import { PEOPLE_TIME, PEOPLE_WORDS as W } from "../content/ur-people";
import { deepPilot, firstPorch } from "./deep-passage";
import { isWithin, watersOf } from "./depths";
import { pay } from "./port";
import { countsAsSea, landOf } from "./regions";
import { localMemory, remember, resultOf, seaMemory, written } from "./sea-memory";
import { seaTools } from "./sea-tools";
import { type Game, ticksIn } from "./state";
import { barToChoose } from "./tales";
import { atCoast } from "./world";

export type SeaScene = "aboard" | "ashore" | "amends" | "visit" | "message" | "inspect";
interface Talk {
  sea: SeaClaims;
  speaker: string;
  kind: TalkKind | "message";
  speech: Speech;
  island?: number;
}
export function mail(g: Game, sea: SeaClaims, kind: "why" | "letter" | "reply"): Talk | undefined {
  const set = sea.people?.[String(resultOf(g, sea))];
  const m = seaMemory(g, sea.sea);
  if (!set || !m) return;
  const source = kind === "reply" ? { lines: set.replies[m.letter ?? -1] ?? [] } : set[kind];
  const speaker = source.speaker ?? (kind === "why" ? W.cook : W.clara);
  return { sea, kind, speaker, speech: source };
}
function away(g: Game, name: string) {
  const region = g.world.regions.find((r) => r.name === name);
  const shelf = region && watersOf(g.world).shelves[region.id];
  return !!shelf && !isWithin(shelf, g.ship.x, g.ship.y);
}
export function noteDeparture(g: Game) {
  for (const sea of SEA_CLAIMS) {
    const m = seaMemory(g, sea.sea);
    if (sea.sea !== UR_GAMESH && m?.settled != null && !m.left && away(g, sea.sea)) m.left = true;
  }
}
export function aboard(g: Game) {
  for (const sea of SEA_CLAIMS) {
    const m = seaMemory(g, sea.sea);
    const speech = m && sea.aboard?.(g, seaTools());
    if (speech) {
      const kind = speech.kind ?? "visit";
      if (
        kind === "encounter" &&
        speech.speaker &&
        SEA_CLAIMS.some((s) => s.safePassage?.(g, speech.speaker ?? ""))
      )
        continue;
      if (kind === "visit" || !away(g, g.world.regions[g.region]?.name ?? ""))
        return {
          sea,
          kind,
          speaker: speech.speaker ?? (kind === "visit" ? W.cook : W.captain),
          speech,
        } satisfies Talk;
    }
    if (!sea.people || sea.sea === UR_GAMESH || !m || m.replied || m.settled === null) continue;
    if (
      m.reason === null &&
      sea.whyAt &&
      !(g.ship.anchored && g.world.islands.some((i) => i.name === sea.whyAt && atCoast(i, g.ship)))
    )
      continue;
    const kind =
      m.reason === null
        ? "why"
        : m.letter === null
          ? m.left || away(g, sea.sea)
            ? "letter"
            : null
          : g.tick - (m.sent ?? g.tick) >= ticksIn(PEOPLE_TIME.replyDays) ||
              !away(g, g.world.regions[landOf(g, g.home).region]?.name ?? "")
            ? "reply"
            : null;
    if (kind) {
      const talk = mail(g, sea, kind);
      if (talk) return talk;
    }
  }
}
function ashore(g: Game, offer: boolean): Talk | undefined {
  const land = g.ship.anchored && g.world.islands.find((i) => atCoast(i, g.ship));
  if (!land) return;
  const island = land.id;
  const sea = written(g.world, land.region);
  if (!sea || sea.sea === UR_GAMESH) return;
  const m = seaMemory(g, sea.sea);
  if (!offer && sea.first && !m?.arrived) {
    let speech = typeof sea.first === "function" ? sea.first(g, seaTools()) : sea.first;
    const pilot = deepPilot(g);
    if (pilot && sea.sea === "Inherent Vice")
      speech = {
        ...speech,
        speakers: [pilot.name, speech.speaker ?? W.captain],
        lines: [DEEP.vice, ...speech.lines],
      };
    if (pilot && sea.sea === "Pleasure")
      speech = {
        ...speech,
        speakers: [...speech.lines.map(() => speech.speaker ?? W.captain), pilot.name],
        lines: [...speech.lines, DEEP.jar],
      };
    return {
      sea,
      island,
      speaker: speech.speaker ?? W.captain,
      speech,
      kind: "first",
    };
  }
  const local = localMemory(g, island);
  const visit = !offer && sea.landing?.(g, island);
  if (visit) {
    const speaker = visit.speaker ?? local?.contact.name ?? W.captain;
    const pilot = sea.sea === "Fixing To" && firstPorch(g) && deepPilot(g);
    const speech = pilot
      ? { ...visit, speakers: [pilot.name], lines: [DEEP.porch, ...visit.lines] }
      : visit;
    return { sea, island, speaker, speech, kind: "landing" };
  }
  if (!m || !local?.history) return;
  const { contact, history } = local;
  const base = { sea, island, speaker: contact.name };
  const forced = g.claims.forced.includes(island) && !m.won.includes(island);
  if (offer) {
    if (
      forced &&
      history.amends &&
      (!history.force || m.heard.includes(island)) &&
      !barToChoose(g, history.amends)
    )
      return { ...base, kind: "amends", speech: history.amends };
    return;
  }
  if (!m.heard.includes(island)) {
    if (forced && history.force)
      return { ...base, kind: "force", speech: { lines: history.force } };
    if (m.bought.includes(island) && history.bought)
      return { ...base, kind: "bought", speech: { lines: [history.bought] } };
  }
  const end = resultOf(g, sea);
  const second = end && history.second?.[String(end)];
  if (
    !forced &&
    second &&
    !m.second.includes(island) &&
    g.claims.conflicts.some((c) => {
      if (!c.result) return false;
      const other = landOf(g, c.island).region;
      return other !== land.region && countsAsSea(g.world.regions[other]);
    })
  ) {
    const answer = m.answers[island];
    const recall = answer === undefined ? undefined : history.answers?.[answer];
    return {
      ...base,
      speaker: second.speaker ?? base.speaker,
      kind: "second",
      speech: recall ? { ...second, lines: [...second.lines, recall] } : second,
    };
  }
}
export function specialMessage(g: Game): Talk | undefined {
  for (const sea of SEA_CLAIMS) {
    const speech = sea.message?.(g);
    if (speech) return { sea, kind: "message", speaker: speech.speaker ?? W.captain, speech };
  }
}
export function visitTalk(g: Game) {
  const land = g.ship.anchored && g.world.islands.find((i) => atCoast(i, g.ship));
  if (!land) return;
  const sea = written(g.world, land.region);
  const speech = sea?.visit?.(g, land.id, seaTools());
  if (sea && speech)
    return {
      sea,
      kind: speech.kind ?? ("visit" as const),
      island: land.id,
      speaker: speech.speaker ?? (speech.kind === "inspect" ? land.name : W.captain),
      speech,
    };
}
export function talkFor(g: Game, scene: SeaScene): Talk | undefined {
  if (scene === "visit" || scene === "inspect") {
    const visit = visitTalk(g);
    return visit?.kind === scene ? visit : undefined;
  }
  if (scene === "message") return specialMessage(g);
  return scene === "aboard" ? aboard(g) : ashore(g, scene === "amends");
}
export function welcomeBeforeClaim(g: Game, ashore = true) {
  const talk = talkFor(g, "ashore");
  if (talk?.kind !== "first" && talk?.kind !== "landing") return false;
  const priority = talk.sea.beforeClaim;
  if (priority === "ashore") return ashore;
  return (
    priority === "always" ||
    (priority === "quiet" && !g.claims.conflicts.some((c) => c.result === null))
  );
}
export function amendsLabel(g: Game) {
  const talk = ashore(g, true);
  if (talk) return talk.sea.memories?.[talk.speaker]?.amends?.label;
}
export function finishTalk(g: Game, scene: SeaScene, choice: number | null) {
  const talk = talkFor(g, scene);
  if (!talk) throw Error("missing conversation");
  const { sea, kind, island, speaker } = talk;
  const m = remember(g, sea);
  switch (kind) {
    case "message":
      return sea.replyToMessage?.(g, choice, seaTools()) ?? [];
    case "encounter":
    case "landing":
    case "visit":
    case "inspect":
      break;
    case "why":
      m.reason = choice;
      break;
    case "letter":
      m.letter = choice;
      m.sent = g.tick;
      break;
    case "reply":
      m.replied = true;
      break;
    case "first":
      m.arrived = true;
      break;
    default: {
      if (island === undefined) throw Error("missing island");
      if (kind === "amends") {
        const cost = sea.memories?.[speaker]?.amends?.costs;
        pay(g, cost?.goods ?? {});
        g.coin -= cost?.coin ?? 0;
        if (!m.heard.includes(island)) m.heard.push(island);
        m.won.push(island);
      } else if (kind === "second") m.second.push(island);
      else m.heard.push(island);
    }
  }
  return sea.onTalk?.(g, kind, island, choice, seaTools()) ?? [];
}
