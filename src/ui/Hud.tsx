import type { ComponentChildren } from "preact";
import { useLayoutEffect, useRef } from "preact/hooks";
import { idlers, knowsCaptains } from "../app/captains";
import { compassTrouble } from "../app/compass";
import { helmWords } from "../app/drives";
import { levelOnHud } from "../app/levels";
import { officialRegion } from "../app/places";
import { shortOf } from "../app/powers";
import type { Notice, Session } from "../app/session";
import { bearing } from "../app/words";
import { BLOCKADE } from "../content/breaking-in";
import { CAPTAIN_WORDS } from "../content/captain-words";
import { HELM_WORDS as W } from "../content/helm";
import { HULLS } from "../content/hulls";
import { NOTIFIED, POWER_WORDS } from "../content/power-words";
import { LOCAL_WORDS } from "../content/reasonable";
import { DEPTH_NAMES, HUD, SHIP, SITE } from "../content/text";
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
import { Compass } from "./Compass";
import { Bar } from "./Condition";
import { Offer } from "./captains/Offer";
import { EdgeCard } from "./EdgeCard";
import { EmpireLine } from "./empire/Line";
import { NoticeTag, Said } from "./empire/Said";
import { Flotilla } from "./Flotilla";
import { Harbour } from "./Harbour";
import { HubCard } from "./hub/HubCard";
import { Icon } from "./Icon";
import { Key, useKeys } from "./keys";
import { TradePrompt } from "./Network";
import { paper } from "./paper";
import { plateFor } from "./plate";
import { Envoy } from "./powers/Envoy";
import { Legend } from "./powers/Legend";
import { SkyLine } from "./SkyLine";
import { Submarine } from "./Submarine";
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
  onChart: () => void;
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

/** Leave the first card scrollable if even that one won't fit. */
export function fitNotices(stack: HTMLElement, count: HTMLElement) {
  const cards = Array.from(stack.querySelectorAll<HTMLElement>(".notice-tag, [data-notice]"));
  const first = cards[0];
  count.hidden = true;
  count.textContent = "";
  for (const card of cards) card.hidden = false;
  const visible = new Set<number>();
  if (!first) return visible;
  let n = 0;
  for (const card of cards.toReversed()) {
    if (
      stack.scrollHeight <= stack.clientHeight + 1 &&
      first.scrollHeight <= first.clientHeight + 1
    )
      break;
    if (card === first && !stack.querySelector(".envoy, .trade-boat")) break;
    card.hidden = true;
    count.hidden = false;
    count.textContent = HUD.waitingNotices(++n);
  }
  for (const card of cards)
    if (!card.hidden && card.dataset?.notice) visible.add(Number(card.dataset.notice));
  return visible;
}

export function Hud(props: Props) {
  const { session, chartOpen, legend } = props;
  const { shown } = useKeys();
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
  const menu = useRef<HTMLButtonElement>(null);
  const powers = useRef<HTMLButtonElement>(null);
  const captains = useRef<HTMLButtonElement>(null);
  const notices = useRef<HTMLDivElement>(null);
  const more = useRef<HTMLSpanElement>(null);
  const envoy = session.point ? null : session.envoy;
  const offer = session.point ? null : session.offer;
  const alarm = session.alarm;
  const sky = session.sky;
  const shownNotices = session.shown;
  const noticeIds = shownNotices.map((n) => n.id).join();
  const tag = (n: Notice) => (
    <Said
      key={n.id}
      notice={n}
      onShow={props.onShow}
      dismiss={() => {
        session.dismissNotice(n);
        props.refresh();
      }}
    />
  );
  const trade = game.holdings.find((h) => h.link === null)?.island;
  // Fit complete cards, keeping urgent ones first. Dismissing one reveals the next waiting card.
  useLayoutEffect(() => {
    const stack = notices.current;
    const count = more.current;
    if (!stack || !count) return;
    const hud = stack.closest<HTMLElement>(".hud");
    const fitCards = () => {
      session.visibleNotices = fitNotices(stack, count);
      if (hud?.hasAttribute("data-chart"))
        hud.style.setProperty(
          "--cards-height",
          stack.clientHeight ? `${stack.clientHeight + 14}px` : "0px",
        );
    };
    fitCards();
    const observer = new ResizeObserver(fitCards);
    observer.observe(stack);
    if (hud) observer.observe(hud);
    return () => observer.disconnect();
  }, [
    alarm,
    sky?.text,
    sky?.canWait,
    sky?.urgent,
    noticeIds,
    envoy?.id,
    offer?.id,
    trade,
    chartOpen,
    props.selected,
  ]);
  const [low, side, here] = [
    useScrolls<HTMLDivElement>(),
    useScrolls<HTMLDivElement>(),
    useScrolls<HTMLDivElement>(),
  ];
  const idle = idlers(game).length;
  const asked = game.powers.some((p) => p.wants);
  const wanted = game.trades.flatMap((t) => (t.to === null ? [] : [t.to]));
  const bearingTo = (at: Vec) => bearing(Math.atan2(at.y - ship.y, at.x - ship.x));

  const home = inPort(game) ? null : bearingTo(islandById(game.world, game.home));
  const others = wanted.map((id) => bearingTo(islandById(game.world, id)));
  const danger = compassTrouble(game);
  const sailing = !chartOpen && !legend;
  const level = <Level game={game} onOpen={props.onRecord} />;
  const empire = <EmpireLine game={game} onOpen={props.onEmpire} />;
  const coin = (
    <span class="purse" data-testid="coin">
      <Icon name="coin" /> {SHIP.coin(game.coin)}
    </span>
  );
  const fleet = (
    <Flotilla
      summary={
        sailing ? (
          <div class="watch-top">
            {level}
            {empire}
            {coin}
          </div>
        ) : (
          coin
        )
      }
      session={session}
      game={game}
      selected={props.selected}
      onSelect={props.onSelect}
    />
  );

  /** The toolbar stays put, so a mouse means it. A key may not: the focus goes there when a card does. */
  const ignore = (e: MouseEvent) => {
    const isToolbar = (e.target as Element).closest(".top > header,.watch-top") !== null;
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
          {!sailing && (
            <div class="card" style={paper("where")}>
              {level}
              {empire}
            </div>
          )}
          <nav class="card" style={paper("toolbar")} aria-label={W.controls}>
            <button
              type="button"
              class="quick-clock"
              aria-label={HUD.pause}
              aria-pressed={session.paused}
              onClick={() => {
                session.togglePause();
                props.refresh();
              }}
              data-testid="pause"
            >
              {session.paused ? W.paused : <Icon name="pause" />}{" "}
              <span data-testid="clock-speed">{W.speed(session.speed)}</span>
            </button>
            {chartOpen && (
              <button type="button" onClick={props.onChart} data-spot="chart">
                {HUD.closeMap}
              </button>
            )}
            {asked && !session.envoy && (
              <button type="button" onClick={props.onPowers} ref={powers} data-spot="powers">
                {POWER_WORDS.envoy}
              </button>
            )}
            {knowsCaptains(game) && ((session.offers > 0 && !session.offer) || idle > 0) && (
              <button type="button" onClick={props.onCaptains} ref={captains} data-spot="captains">
                {session.offers > 0 && !session.offer
                  ? CAPTAIN_WORDS.openOffer
                  : CAPTAIN_WORDS.openIdle(idle)}
              </button>
            )}
            <button
              type="button"
              aria-haspopup="dialog"
              aria-label={HUD.menu}
              onClick={props.onMenu}
              ref={menu}
              data-spot="menu"
            >
              {HUD.menu} <kbd>{shown(W.escape)}</kbd>
            </button>
          </nav>
        </header>

        {/* biome-ignore lint/a11y/useSemanticElements: these aren't fields of a form */}
        <div class="notices" role="group" aria-label={HUD.notices} ref={notices}>
          <Submarine game={game} order={props.onOrder} />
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
              onLost={() => queueMicrotask(() => (powers.current ?? menu.current)?.focus())}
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
              onLost={() => queueMicrotask(() => (captains.current ?? menu.current)?.focus())}
            />
          )}
          {/* One question at a time. The boat can wait for an envoy. */}
          {!offer && !envoy && !session.point && <TradePrompt game={game} order={props.onOrder} />}
          {(offer || envoy) && (
            <div role="status">
              {/* The card has buttons, and would be read out whole each time it changed. */}
              {envoy && <span class="unseen">{NOTIFIED.envoy(shortOf(envoy.id))}</span>}
              {offer && <span class="unseen">{offer.title}.</span>}
            </div>
          )}
          <div class="notice-list" role={offer || envoy ? undefined : "status"}>
            {alarm && (
              <NoticeTag
                text={alarm}
                kind="alarm"
                urgent
                dismiss={() => {
                  session.dismissAlarm();
                  props.refresh();
                }}
              />
            )}
            {/* Fit and tab through the cards in the same order as the alarm stripes. */}
            {sky?.urgent && <SkyLine session={session} refresh={props.refresh} />}
            {shownNotices.filter((n) => n.urgent).map(tag)}
            {sky && !sky.urgent && <SkyLine session={session} refresh={props.refresh} />}
            {shownNotices.filter((n) => !n.urgent).map(tag)}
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
            <Legend game={game} captains={game.captains.length > 0} draft={draftOf(game.ship)} />
          )}
          <div class="card helm" style={paper("helm")} data-trouble={danger || undefined}>
            <div class="position plate" style={plateFor(officialRegion(game, game.region))}>
              <strong data-testid="region">{officialRegion(game, game.region)}</strong>
              <span data-testid="day">
                {HUD.day} {dayOf(game)}
                {isNight(game) && `, ${HUD.night}`}
              </span>
            </div>
            <Compass
              heading={bearing(ship.heading)}
              wind={bearing(wind.to)}
              arc={isSailing(ship) ? noSail : 0}
              home={home}
              others={others}
              trouble={danger}
              stopped={
                session.paused ||
                session.held ||
                !!session.card ||
                !!session.page ||
                !!session.levelled ||
                !!game.meeting
              }
            />
            <dl>
              <dt class="unseen">{HUD.heading}</dt>
              <dd data-testid="heading">{bearing(ship.heading)}°</dd>
              <dt class="unseen">{HUD.wind}</dt>
              <dd class="wind">
                <Icon name="wind" /> {Math.round(wind.strength * 100)}%,{" "}
                <span data-testid="wind">{windWords}</span>
              </dd>
              <dt class="wide" data-testid="status">
                {game.inner.ram && ship.sail !== 2 ? BLOCKADE.run : status}
              </dt>
              <dd class="speed">
                <strong data-testid="speed">{(ship.speed / 10).toFixed(1)}</strong> {HUD.knots}
                <Bar share={ship.speed / HULLS[ship.kind].speed} />
              </dd>
            </dl>
            <div class="depth-line">
              <span data-testid="depth">
                <Icon name="depth" /> {DEPTH_NAMES[depthHere(game)]}
              </span>
              {danger && <strong class="alarm">{W.troubled}</strong>}
            </div>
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
        <Icon name="star" /> {level} <Key of="I" />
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
