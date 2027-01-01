import { LINES, SELLERS, type Seller, SLIP } from "../content/breaking-in";
import type { Speech } from "../content/claiming";
import { localMemory } from "./sea-memory";
import type { Game } from "./state";
import { type Island, islandById } from "./world";

function comes(g: Game, who: Seller) {
  if (!g.inner.sellers.includes(who)) return false;
  const shore = g.world.islands.find((i) => i.name === SELLERS[who]);
  return (
    shore &&
    (!g.claims.forced.includes(shore.id) || localMemory(g, shore.id)?.m?.won.includes(shore.id))
  );
}

/** A record of buying a claim says nothing about buying a boat. */
export function sold(g: Game, shore: Island, what: string) {
  const who = (Object.keys(SELLERS) as Seller[]).find((k) => SELLERS[k] === shore.name);
  const { sellers } = g.inner;
  if (!who) return;
  const big = who === "Bev" || who === "Dunmore";
  if (big) {
    const first = !sellers.includes("Bev") && !sellers.includes("Dunmore");
    if (what === "diesel") {
      if (first && !g.inner.launched) g.inner.dieselOnly = true;
    } else if (what !== "brig" && what !== "frigate") return;
    else if ((first || g.inner.dieselOnly) && !g.inner.launched) {
      delete g.inner.dieselOnly;
      if (comes(g, "Temmet")) g.inner.yard = "Temmet";
      else if (comes(g, "Batu")) g.inner.yard = "Batu";
    }
  } else if (what !== { Temmet: "sloop", Batu: "horse", Ennan: "steam" }[who]) return;
  if (!sellers.includes(who)) sellers.push(who);
}

export function launchSpeech(g: Game): Speech | undefined {
  const { yard, launch, sellers } = g.inner;
  if (yard)
    return yard === "Temmet"
      ? { scene: SLIP.under(yard), speakers: [yard], lines: [LINES.under] }
      : { speakers: [SLIP.yard], lines: [SLIP.under(yard)] };
  if (!launch) return;
  const scene = SLIP.launch(islandById(g.world, launch.island).name, launch.called);
  const speakers: string[] = [],
    lines: string[] = [];
  function add(who: string, line: string) {
    speakers.push(who);
    lines.push(line);
  }
  const guests = sellers.filter((who) => comes(g, who));
  for (const who of Object.keys(SELLERS) as Seller[]) {
    if (!guests.includes(who)) continue;
    add(who, LINES[who]);
    if (who === "Batu" && guests.includes("Temmet"))
      for (const [i, line] of LINES.argument.entries()) add(i % 2 ? "Batu" : "Temmet", line);
    if (who === "Ennan") add(SLIP.mother, LINES.mother);
  }
  if (!speakers.length) return { speakers: [SLIP.yard], lines: [scene] };
  if (guests[0] && sellers.some((who) => who !== "Temmet" && !guests.includes(who)))
    add(guests[0], LINES.absent);
  return { scene, speakers, lines };
}

export function finishLaunch(g: Game) {
  if (g.inner.yard) delete g.inner.yard;
  else {
    delete g.inner.dieselOnly;
    g.inner.launched = true;
    delete g.inner.launch;
  }
}
