import type { ComponentChildren } from "preact";
import { useLayoutEffect, useRef } from "preact/hooks";
import { idlers, knowsCaptains } from "../app/captains";
import { helmWords } from "../app/drives";
import { levelOnHud } from "../app/levels";
import { officialRegion } from "../app/places";
import { shortOf } from "../app/powers";
import type { Session, Speed } from "../app/session";
import { bearing } from "../app/words";
import { CAPTAIN_WORDS } from "../content/captain-words";
import { EMPIRE } from "../content/empire-words";
import { HULLS } from "../content/hulls";
import { NOTIFIED, POWER_WORDS } from "../content/power-words";
import { LOCAL_WORDS } from "../content/reasonable";
import { DEPTH_NAMES, HUD, SITE } from "../content/text";
import { VIEW, VIEW_WORDS } from "../content/view";
import { depthHere } from "../sim/deeps";
import { draftOf } from "../sim/depths";
import { isSailing } from "../sim/drives";
import { type Command, dayOf, handlingOf, isNight } from "../sim/game";
import type { Vec } from "../sim/geometry";
import { windOver } from "../sim/handling";
import { inPort } from "../sim/port";
import { effectiveSail, offWind } from "../sim/sailing";
import { islandById } from "../sim/world";
import { wreckHere } from "../sim/wrecks";
import { BoatCard } from "./BoatCard";
import { Bar } from "./Condition";
import { Offer } from "./captains/Offer";
import { EdgeCard } from "./EdgeCard";
import { EmpireLine } from "./empire/Line";
import { NoticeTag, Said } from "./empire/Said";
import { Flotilla } from "./Flotilla";
import { Harbour } from "./Harbour";
import { HubCard } from "./hub/HubCard";
import { Key } from "./keys";
import { Press } from "./Press";
import { paper } from "./paper";
import { Envoy } from "./powers/Envoy";
import { Legend } from "./powers/Legend";
import { ShipCard } from "./ShipCard";
import { SkyLine } from "./SkyLine";
import { useScrolls } from "./scrolls";
import "./sailing-hud.css";
import type { Settling } from "./settle";

interface Props {
  selected: number | null | undefined;
  onSelect: (id: number | null) => void;
  session: Session;
  /** For the cards at the top, which take each other's place. */
  settling: Settling;
  chartOpen: boolean;
  /** Whether the chart is of regions and who holds them, which the legend explains. */
  legend: boolean;
  /** Where the zoom has got to: all the way in, all the way out, or close enough to be the ship's. */
  zoomed: { in: boolean; out: boolean; close: boolean };
  onChart: () => void;
  /** Zoom by this factor. */
  onZoom: (factor: number) => void;
  /** Bring the view back to the ship. */
  onShip: () => void;
  onMenu: () => void;
  onPort: () => void;
  onClaim: () => void;
  onRecord: () => void;
  onEmpire: () => void;
  onPowers: () => void;
  onCaptains: () => void;
  /** Go down, or read what came of it. */
  onHub: (what: "below" | "epilogue") => void;
  /** Point these islands out on the chart. */
  onShow: (islands: number[]) => void;
  onOrder: (command: Command) => void;
  onSpeed: (speed: Speed) => void;
  /** Draw what has just been put aside as gone now, and not at the next look. */
  refresh: () => void;
  /** Whatever the player is being taught, if anything. */
  lesson: ComponentChildren;
}

/** Where the wind is coming from, in words. It is of no use to an engine from anywhere. */
function wordsUpTo(degrees: number, noSail: number): string {
  if (noSail > 0 && degrees <= noSail) return HUD.windFrom[0][1];
  return (HUD.windFrom.find(([upTo]) => degrees <= upTo) ?? HUD.windFrom[4])[1];
}

export function Hud(props: Props) {
  const { session, chartOpen, legend, zoomed } = props;
  const { settle, ignoreSoon } = props.settling;
  const { game } = session;
  const { ship } = game;
  const wreck = wreckHere(game);
  const wind = windOver(game, ship);
  const { noSail } = handlingOf(game);
  const degrees = (Math.abs(offWind(ship, wind)) * 180) / Math.PI;
  const windWords = wordsUpTo(degrees, noSail);
  const status = ship.anchored
    ? game.work
      ? HUD.working
      : HUD.anchored
    : ship.aground !== null && ship.speed < 25
      ? HUD.aground
      : isSailing(ship) && ship.sail > 0 && degrees <= noSail
        ? HUD.slack
        : effectiveSail(game.world, ship) !== ship.sail
          ? LOCAL_WORDS.slow
          : helmWords(ship);
  const powers = useRef<HTMLButtonElement>(null);
  const captains = useRef<HTMLButtonElement>(null);
  const notices = useRef<HTMLDivElement>(null);
  const more = useRef<HTMLSpanElement>(null);
  // Fit complete cards, keeping urgent ones first. Dismissing one reveals the next waiting card.
  useLayoutEffect(() => {
    const stack = notices.current;
    const count = more.current;
    if (!stack || !count) return;
    const cards = Array.from(stack.querySelectorAll<HTMLElement>(".notice-tag"));
    const fitCards = () => {
      count.hidden = true;
      for (const card of cards) card.hidden = false;
      let n = 0;
      const edge = Number.parseFloat(getComputedStyle(stack).maxHeight);
      for (const card of cards.toReversed()) {
        if (stack.scrollHeight <= edge + 1) break;
        if (card === cards[0] && !stack.querySelector(".envoy")) break;
        card.hidden = true;
        count.hidden = false;
        count.textContent = HUD.waitingNotices(++n);
      }
      const hud = stack.closest<HTMLElement>(".hud");
      if (hud?.hasAttribute("data-chart"))
        hud.style.setProperty(
          "--cards-height",
          stack.clientHeight ? `${stack.clientHeight + 14}px` : "0px",
        );
    };
    fitCards();
    if (!cards.length) return;
    const observer = new ResizeObserver(fitCards);
    observer.observe(stack);
    return () => observer.disconnect();
  });
  const [low, side, here] = [
    useScrolls<HTMLDivElement>(),
    useScrolls<HTMLDivElement>(),
    useScrolls<HTMLDivElement>(),
  ];
  const envoy = session.point ? null : session.envoy;
  const offer = session.point ? null : session.offer;
  const idle = idlers(game).length;
  const asked = game.powers.some((p) => p.wants);
  const wanted = game.trades.flatMap((t) => (t.to === null ? [] : [t.to]));
  const bearingTo = (at: Vec) => bearing(Math.atan2(at.y - ship.y, at.x - ship.x));

  const home = inPort(game) ? null : bearingTo(islandById(game.world, game.home));
  const others = wanted.map((id) => bearingTo(islandById(game.world, id)));
  const compass = HUD.compass(bearing(ship.heading), home, others);
  const fleet = <Flotilla game={game} selected={props.selected} onSelect={props.onSelect} />;

  /** The toolbar stays put, so a mouse means it. A key may not: the focus goes there when a card does. */
  const ignore = (e: MouseEvent) => {
    const isToolbar = (e.target as Element).closest(".top > header") !== null;
    if (!isToolbar || e.detail === 0) ignoreSoon(e);
  };

  return (
    <div
      class="hud"
      data-chart={chartOpen || undefined}
      data-sailing={(!chartOpen && !legend) || undefined}
      onClickCapture={ignore}
    >
      <div class="top">
        <header>
          <div class="card" style={paper("where")}>
            <strong data-testid="region">{officialRegion(game, game.region)}</strong>
            <span data-testid="day">
              {HUD.day} {dayOf(game)}
              {isNight(game) && `, ${HUD.night}`}
            </span>
            {game.world.depths && <span data-testid="depth">{DEPTH_NAMES[depthHere(game)]}</span>}
            <Level game={game} onOpen={props.onRecord} />
            <EmpireLine game={game} onOpen={props.onEmpire} />
          </div>
          <nav class="card" style={paper("toolbar")} aria-label="Time and menus">
            <button
              type="button"
              aria-pressed={session.paused}
              onClick={() => session.togglePause()}
              data-testid="pause"
            >
              {HUD.pause}
            </button>
            {([1, 2, 4] as const).map((s) => (
              <button
                type="button"
                key={s}
                aria-pressed={!session.paused && session.speed === s}
                onClick={() => props.onSpeed(s)}
              >
                {s}×
              </button>
            ))}
            <button type="button" onClick={props.onChart} data-spot="chart">
              {chartOpen ? HUD.closeMap : HUD.map}
            </button>
            <Press
              label={VIEW_WORDS.zoomOut.label}
              can={!zoomed.out}
              onPress={() => props.onZoom(1 / VIEW.step)}
            >
              {VIEW_WORDS.zoomOut.on}
            </Press>
            <Press
              label={VIEW_WORDS.zoomIn.label}
              can={!zoomed.in}
              onPress={() => props.onZoom(VIEW.step)}
            >
              {VIEW_WORDS.zoomIn.on}
            </Press>
            <Press label={VIEW_WORDS.toShip.label} can={!zoomed.close} onPress={props.onShip}>
              {VIEW_WORDS.toShip.on}
            </Press>
            <button type="button" onClick={props.onEmpire}>
              {EMPIRE.open}
            </button>
            <button type="button" onClick={props.onPowers} ref={powers} data-spot="powers">
              {asked && !session.envoy ? POWER_WORDS.envoy : POWER_WORDS.open}
            </button>
            {knowsCaptains(game) && (
              <button type="button" onClick={props.onCaptains} ref={captains} data-spot="captains">
                {session.offers > 0 && !session.offer
                  ? CAPTAIN_WORDS.openOffer
                  : idle > 0
                    ? CAPTAIN_WORDS.openIdle(idle)
                    : CAPTAIN_WORDS.open}
              </button>
            )}
            <button type="button" onClick={props.onMenu}>
              {HUD.menu}
            </button>
          </nav>
        </header>

        {/* biome-ignore lint/a11y/useSemanticElements: these aren't fields of a form */}
        <div class="notices" role="group" aria-label={HUD.notices} ref={notices}>
          {envoy && (
            <Envoy
              envoy={envoy}
              onAnswer={(yes) => {
                settle();
                props.onOrder({ type: "answer", to: envoy.id, yes });
              }}
              onLater={() => {
                settle();
                session.setAside();
                props.refresh();
              }}
              onLost={() => powers.current?.focus()}
            />
          )}
          {offer && (
            <Offer
              key={offer.id}
              offer={offer}
              others={session.offers - 1}
              onMatch={() => {
                settle();
                props.onOrder({ type: "match-offer", id: offer.id });
              }}
              onLater={() => {
                settle();
                session.putOffer();
                props.refresh();
              }}
              onLost={() => captains.current?.focus()}
            />
          )}
          {(offer || envoy) && (
            <div role="status">
              {/* The card has buttons, and would be read out whole each time it changed. */}
              {envoy && <span class="unseen">{NOTIFIED.envoy(shortOf(envoy.id))}</span>}
              {offer && <span class="unseen">{offer.title}.</span>}
            </div>
          )}
          <div class="notice-list" role={offer || envoy ? undefined : "status"}>
            {session.alarm && (
              <NoticeTag
                text={session.alarm}
                kind="alarm"
                urgent
                dismiss={() => {
                  session.dismissAlarm();
                  props.refresh();
                }}
              />
            )}
            <SkyLine session={session} refresh={props.refresh} />
            {session.shown.map((n) => (
              <Said
                key={n.id}
                notice={n}
                onShow={props.onShow}
                dismiss={() => {
                  session.dismissNotice(n);
                  props.refresh();
                }}
              />
            ))}
          </div>
          <span ref={more} hidden class="notice-count" />
        </div>
      </div>

      <footer>
        {/* biome-ignore lint/a11y/useSemanticElements: these aren't fields of a form */}
        <div class="low" role="group" aria-label={HUD.low} ref={low}>
          {props.lesson}
          {(chartOpen || legend) && fleet}
          {legend && (
            <Legend
              captains={game.captains.length > 0}
              draft={game.world.depths ? draftOf(game.ship) : "ocean"}
            />
          )}
          <div class="card helm" style={paper("helm")}>
            <svg viewBox="-50 -50 100 100" role="img" aria-label={compass}>
              <circle r="46" class="dial" />
              {isSailing(ship) && (
                <path
                  class="no-sail"
                  d={wedge(noSail)}
                  transform={`rotate(${bearing(wind.to + Math.PI)})`}
                />
              )}
              {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => (
                <line key={a} y1="-46" y2={a % 90 ? -40 : -35} transform={`rotate(${a})`} />
              ))}
              <g transform={`rotate(${bearing(wind.to)})`} class="wind">
                <path d="M0 -30 L6 -17 L2 -18 L2 30 L-2 30 L-2 -18 L-6 -17 Z" />
              </g>
              <g transform={`rotate(${bearing(ship.heading)})`} class="heading">
                <path d="M0 -33 L8 14 L0 8 L-8 14 Z" />
              </g>
              {home !== null && (
                <path class="to-home" d="M0 -48 L5 -39 L-5 -39 Z" transform={`rotate(${home})`} />
              )}
              {others.map((to) => (
                <path
                  key={to}
                  class="to-trade"
                  d="M0 -49 L4.5 -43 L0 -37 L-4.5 -43 Z"
                  transform={`rotate(${to})`}
                />
              ))}
            </svg>
            <dl>
              <dt>{HUD.heading}</dt>
              <dd data-testid="heading">{bearing(ship.heading)}°</dd>
              <dt>{HUD.wind}</dt>
              <dd class="wind">
                {Math.round(wind.strength * 100)}%, <span data-testid="wind">{windWords}</span>
              </dd>
              <dt class="wide" data-testid="status">
                {status}
              </dt>
              <dd class="speed">
                <strong data-testid="speed">{(ship.speed / 10).toFixed(1)}</strong> {HUD.knots}
                <Bar share={ship.speed / HULLS[ship.kind].speed} />
              </dd>
            </dl>
          </div>
        </div>
        {/* biome-ignore lint/a11y/useSemanticElements: these aren't fields of a form */}
        <div class="side" role="group" aria-label={HUD.side} ref={side}>
          {!chartOpen && !legend && fleet}
          {/* biome-ignore lint/a11y/useSemanticElements: these aren't fields of a form */}
          <div class="here" role="group" aria-label={HUD.here} ref={here}>
            {wreck && (
              <section class="card site" style={paper("wreck")}>
                <h2>
                  {LOCAL_WORDS.wreck} · {wreck.name}
                </h2>
                {ship.anchored ? (
                  <button
                    type="button"
                    onClick={() => props.onOrder({ type: "salvage", wreck: wreck.id })}
                  >
                    {LOCAL_WORDS.salvage(wreck.salvage)}
                  </button>
                ) : (
                  <button type="button" onClick={() => session.toggleAnchor()}>
                    {SITE.anchor} <Key of="E" />
                  </button>
                )}
              </section>
            )}
            <BoatCard session={session} order={props.onOrder} />
            <EdgeCard session={session} order={props.onOrder} />
            <HubCard session={session} onOpen={props.onHub} />
            <Harbour session={session} onPort={props.onPort} onClaim={props.onClaim} />
          </div>
          <ShipCard session={session} />
        </div>
      </footer>
    </div>
  );
}

/** The player's level, and a bar for how far it is to the next, which is said for whoever can't see it. */
function Level({ game, onOpen }: { game: Session["game"]; onOpen: () => void }) {
  const { level, share, says, waiting } = levelOnHud(game);
  return (
    <button type="button" class="level" data-testid="player-level" onClick={onOpen}>
      <span>
        {level} <Key of="I" />
      </span>
      {/* The bar in words, for whoever can't see it. */}
      <span class="unseen">{says}</span>
      <span aria-hidden="true" data-testid="player-level-bar">
        <Bar share={share} />
      </span>
      {waiting && (
        <strong data-testid="choices-waiting">
          <i aria-hidden="true">◆</i> {waiting}
        </strong>
      )}
    </button>
  );
}

/** The part of the compass the sails can't use, pointing up. */
function wedge(degrees: number): string {
  const a = (degrees * Math.PI) / 180;
  const [x, y] = [45 * Math.sin(a), -45 * Math.cos(a)];
  return `M0 0 L${-x} ${y} A45 45 0 0 1 ${x} ${y} Z`;
}
