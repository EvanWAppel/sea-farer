import { officialRegion } from "../app/places";
import { outOfReach } from "../app/words";
import { BOATS } from "../content/boats";
import { CROSSINGS, crossingWords } from "../content/crossings";
import { DRIVES } from "../content/drives";
import { GOOD_IDS, GOODS, type Good } from "../content/goods";
import { HULLS } from "../content/hulls";
import { SURVEY_WORDS } from "../content/island-detail";
import { LOCAL_WORDS } from "../content/reasonable";
import { SITE_KINDS } from "../content/sites";
import { HUD, PORT } from "../content/text";
import { DUST } from "../content/ur-dangers";
import { VIEW } from "../content/view";
import { type Camera, toScreen } from "../render/camera";
import { storeMark } from "../render/chart";
import { boatsInSight } from "../sim/boats";
import { deepWarning } from "../sim/deep-passage";
import { forecast } from "../sim/deeps";
import { watersOf } from "../sim/depths";
import { dist, type Vec } from "../sim/geometry";
import { depotOn } from "../sim/holdings";
import { localIsland } from "../sim/industry";
import { reasonable } from "../sim/reasonableSea";
import type { Ship } from "../sim/sailing";
import type { Site } from "../sim/sites";
import { reachAt } from "../sim/sky";
import { type Game, ticksIn } from "../sim/state";
import { inUr } from "../sim/temples";
import { fitness } from "../sim/waterway";
import { coastRadius, type Island } from "../sim/world";
import { Bar } from "./Condition";
import { paper } from "./paper";

import "./island-detail.css";

interface Place {
  vessel?: Ship;
  game: Game;
  camera: Camera;
  at: Vec;
}
export function Hover(props: Place) {
  const { at, camera } = props;
  const body = details(props);
  if (!body) return null;
  if ("land" in body) return <IslandSurvey {...props} {...body} />;
  const x = at.x > camera.width / 2 ? { right: camera.width - at.x + 14 } : { left: at.x + 14 };
  const y = at.y > camera.height / 2 ? { bottom: camera.height - at.y + 14 } : { top: at.y + 14 };
  return (
    <div role="tooltip" class="card chart-detail" style={{ ...paper("chart"), ...x, ...y }}>
      {body}
    </div>
  );
}

function details({ game, camera, at, vessel = game.ship }: Place) {
  const { world } = game;
  const zoom = camera.zoom;
  const needsAt = (p: Vec) =>
    [outOfReach({ world, ship: vessel }, p), deepWarning(game, p)].filter(Boolean).join(" ");
  const off = (p: Vec) => dist(toScreen(camera, p), at);
  const pick = VIEW.pick;
  const wreck = game.wrecks.find((w) => off(w) <= pick.site);
  if (wreck)
    return (
      <>
        <h2>
          {LOCAL_WORDS.wreck} · {wreck.name}
        </h2>
        {GOODS.salvage.name} {wreck.salvage} ·{" "}
        {LOCAL_WORDS.hours(Math.ceil(((wreck.until - game.tick) * 24) / ticksIn(1)))}
      </>
    );
  const marked = world.islands.find((i) => {
    if (!i.seen || !(i.id === game.home || game.holdings.some((h) => h.island === i.id)))
      return false;
    const { x, y } = storeMark(camera, i);
    return at.x >= x - 2 && at.x <= x + 10 && at.y >= y - 2 && at.y <= y + 17;
  });
  const boat = boatsInSight(game).find((b) => off(b.ship) <= pick.boat);
  if (!marked && (boat || (camera.zoom > VIEW.zoom.regions && off(game.ship) <= pick.boat))) {
    const ship = boat?.ship ?? game.ship;
    return (
      <>
        <h2>{boat?.name ?? game.called}</h2>
        {boat && BOATS[boat.kind].name} {HULLS[ship.kind].name} · {DRIVES[ship.drive].name}
        <p>
          {(ship.speed / 10).toFixed(1)} {HUD.knots}
        </p>
      </>
    );
  }
  const land =
    marked ??
    world.islands
      .filter((i) => i.seen && off(i) <= Math.max(pick.island, i.reach * zoom))
      .sort((a, b) => off(a) - off(b))
      .find((i) => {
        const p = toScreen(camera, i);
        return (
          off(i) <= Math.max(pick.island, coastRadius(i, Math.atan2(at.y - p.y, at.x - p.x)) * zoom)
        );
      });
  const site = world.sites
    .filter((s) => s.known && off(s) <= pick.site)
    .sort((a, b) => off(a) - off(b))[0];
  if (!marked && site && (!land || off(site) < off(land))) {
    const kind = SITE_KINDS[site.kind];
    const needs = needsAt(site);
    return (
      <>
        <h2>{kind.name}</h2>
        {needs && <p>{needs}</p>}
        {site.shutUntil !== null ? (
          kind.closed
        ) : (
          <>
            {GOODS[kind.good].name} {Math.floor(site.stock)} / {site.max}
            <Bar share={site.stock / site.max} />
          </>
        )}
      </>
    );
  }
  if (land) {
    const sites = world.sites.filter((s) => s.known && s.island === land.id);
    if (localIsland(game, land.id)) return { land, sites };
    const depot = depotOn(game, land.id);
    const needs = needsAt(land);
    return (
      <>
        <h2>{land.name}</h2>
        <em>{officialRegion(game, land.region)}</em>
        {needs && <p>{needs}</p>}
        {sites.length > 0 && <p>{sites.map((s) => SITE_KINDS[s.kind].name).join(" · ")}</p>}
        {depot && (
          <>
            <strong>{PORT.stores}</strong>
            <div class="inventory">
              {GOOD_IDS.filter(
                (g) => depot.stores[g] > 0 || sites.some((s) => SITE_KINDS[s.kind].good === g),
              ).map((g) => (
                <div key={g}>
                  {GOODS[g].name} {depot.stores[g]} / {depot.room}
                  <Bar share={depot.stores[g] / depot.room} />
                </div>
              ))}
            </div>
          </>
        )}
      </>
    );
  }
  for (const c of watersOf(world).legs) {
    const { start, end, roughness } = c;
    if (off({ x: (start.x + end.x) / 2, y: (start.y + end.y) / 2 }) <= pick.site) {
      const short = roughness - fitness(vessel);
      const result = forecast(world, vessel, c);
      return (
        <>
          <p>
            {result === "back" || short === 1
              ? CROSSINGS.needs(roughness)
              : CROSSINGS.label(roughness)}
          </p>
          <p>{crossingWords(result, short)}</p>
        </>
      );
    }
  }
  const pos = {
    x: camera.x + (at.x - camera.width / 2) / zoom,
    y: camera.y + (at.y - camera.height / 2) / zoom,
  };
  const needs = deepWarning(game, pos) && needsAt(pos);
  const sky = game.sky.systems
    .filter(
      (s) =>
        (!s.dust || inUr(world, pos)) &&
        off(s) <= reachAt(s, game.tick) * zoom &&
        (s.kind !== "storm" || !reasonable(world, pos)),
    )
    .sort(
      (a, b) => Number(b.kind === "storm") - Number(a.kind === "storm") || b.strength - a.strength,
    )[0];
  if (!needs && !sky) return null;
  return (
    <>
      {needs && <p>{needs}</p>}
      {sky && (
        <>
          <h2>
            {sky.dust ? DUST.name : sky.kind === "cloud" ? HUD.cloud : HUD.storm(sky.strength)}
          </h2>
          {HUD.weatherHours(Math.ceil(((sky.until - game.tick) * 24) / ticksIn(1)))}
        </>
      )}
    </>
  );
}

/** Keep the shelf even when a collector is the only sign of that resource here. */
function IslandSurvey({ game, camera, at, land, sites }: Place & { land: Island; sites: Site[] }) {
  const depot = depotOn(game, land.id);
  const works = game.industry.find((w) => w.island === land.id);
  const known = new Set<Good>(sites.map((s) => SITE_KINDS[s.kind].good));
  const production = new Map<Good, boolean>();
  for (const c of works?.collectors ?? []) {
    const site = "site" in c ? game.world.sites[c.site] : undefined;
    const good = "good" in c ? c.good : site && SITE_KINDS[site.kind].good;
    if (!good || !depot) continue;
    const ready = !site || (site.shutUntil === null && site.stock >= 1);
    production.set(good, production.get(good) || (ready && depot.stores[good] < depot.room));
  }
  const shelves = depot
    ? GOOD_IDS.filter((g) => depot.stores[g] > 0 || known.has(g) || production.has(g))
    : [];
  const list = (active: boolean) =>
    shelves
      .filter((g) => production.get(g) === active)
      .map((g) => GOODS[g].name)
      .join(", ");
  const collecting = list(true);
  const paused = list(false);
  const style = {
    ...paper(land.name),
    "--pointer-x": `${at.x}px`,
    "--pointer-y": `${at.y}px`,
    "--across": at.x > camera.width / 2 ? "calc(-100% - 16px)" : "16px",
    "--along": at.y > camera.height / 2 ? "calc(-100% - 16px)" : "16px",
  };
  return (
    <div role="tooltip" class="card chart-detail island-survey" style={style}>
      <div class="survey-head">
        <div>
          <span>{officialRegion(game, land.region)}</span>
          <h2>{land.name}</h2>
        </div>
        <Coast held={!!depot} />
      </div>
      {sites.length > 0 && (
        <p class="survey-coast">{sites.map((s) => SITE_KINDS[s.kind].name).join(" · ")}</p>
      )}
      {depot && (
        <>
          <div class="survey-heading">
            <strong>{PORT.stores}</strong>
            <span>{SURVEY_WORDS.capacity(depot.room)}</span>
          </div>
          <ul>
            {shelves.map((g) => {
              const n = depot.stores[g];
              const full = n >= depot.room;
              return (
                <li key={g}>
                  <span>{GOODS[g].name}</span>
                  <b>
                    {full && <em>{LOCAL_WORDS.full} </em>}
                    {n}
                  </b>
                  <Bar share={n / depot.room} alarm={full} />
                </li>
              );
            })}
          </ul>
          {production.size > 0 && (
            <div class="survey-work">
              {collecting && (
                <div>
                  <strong>{SURVEY_WORDS.collecting}</strong> {collecting}
                </div>
              )}
              {paused && (
                <div>
                  <strong>{SURVEY_WORDS.paused}</strong> {paused}
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}

/** A little engraved headland. Only raise the flag where the player has a depot. */
function Coast({ held }: { held: boolean }) {
  return (
    <svg
      viewBox="0 0 136 66"
      fill="none"
      stroke="currentColor"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      <g stroke="var(--red)">
        <circle cx="40" cy="31" r="10" fill="var(--red)" opacity=".17" />
        <path d="M29 31a11 11 0 1 1 22 0 M40 16v-9 M34 18l-2-6 M28 22l-6-6 M26 28l-9-2 M46 17l3-7 M51 21l6-6 M54 27l7-2" />
      </g>
      <path
        stroke-width="1.3"
        fill="var(--paper)"
        d="M9 51l12-6 4-7 8-3 6-6 6 2 8-5 14 10 9-3 10 1 8 7 10 2 5 4 10 4z"
      />
      <g stroke-width=".85">
        <path d="M17 49l11-6 3-6m-6 11 8-6 6-12m-4 15 9-13m-2 9 11-15-5 11m3 1 4-9 6 9m-6-5 2 5m5-4 3 5" />
        <path d="M28 51l14-8 16-4 9 2 8-8 9 2 9 7 9 2 7 6m-57-6 10-4m7 5 9-9-3 7m9-8-6 14m10-10-5 11m8-9-4 9m7-8-3 8m6-6-2 6m5-5-1 5m4-4 1 4" />
        <path d="M47 50l10-3 10-1 4 2m-16 2 7-1m-34-2 4-2m6 4 9-4m-3 4 7-3" />
        <path
          d="M4 52h125m-111 3h25m4 0h20m7 0h36m-82 3h24m10 0h29m-42 3h29m-19 3h10m49-9h8m-121 1h7"
          stroke="var(--glow)"
        />
      </g>
      <path d="M93 16q4-3 8 1 1-5 6-6m-3 13q4-3 7 1 2-4 6-4m-95-9q3 0 4 3 2-3 5-3" />
      {held && (
        <g>
          <path fill="var(--paper)" d="M71 34l3-14h8l3 14zm1-14 6-5 6 5z" />
          <path d="M76 24h1v2h-1zm5-3 2 12m-4-4h1v4h-1zm-1-14V3" />
          <path fill="var(--red)" stroke="var(--red)" d="M79 4q6-3 14 2l-5 1 2 4q-6-4-11-2z" />
        </g>
      )}
    </svg>
  );
}
