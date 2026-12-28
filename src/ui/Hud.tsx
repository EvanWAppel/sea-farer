import { useRef } from "preact/hooks";
import { idlers, knowsCaptains } from "../app/captains";
import { officialRegion } from "../app/places";
import { shortOf } from "../app/powers";
import type { Session, Speed } from "../app/session";
import { bearing } from "../app/words";
import { CAPTAIN_WORDS } from "../content/captain-words";
import { EMPIRE } from "../content/empire-words";
import { NOTIFIED, POWER_WORDS } from "../content/power-words";
import { HUD } from "../content/text";
import { VIEW, VIEW_WORDS } from "../content/view";
import { windAt } from "../sim/fields";
import { type Command, dayOf, handlingOf, isNight, secondsOf } from "../sim/game";
import type { Vec } from "../sim/geometry";
import { inPort } from "../sim/port";
import { offWind } from "../sim/sailing";
import { islandById } from "../sim/world";
import { BoatCard } from "./BoatCard";
import { Offer } from "./captains/Offer";
import { EmpireLine } from "./empire/Line";
import { Said } from "./empire/Said";
import { Harbour } from "./Harbour";
import { Envoy } from "./powers/Envoy";
import { Legend } from "./powers/Legend";
import { ShipCard } from "./ShipCard";
import type { Settling } from "./settle";

interface Props {
  session: Session;
  /** For the cards at the top, which take each other's place. */
  settling: Settling;
  chartOpen: boolean;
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
  onEmpire: () => void;
  onPowers: () => void;
  onCaptains: () => void;
  /** Point these islands out on the chart. */
  onShow: (islands: number[]) => void;
  onOrder: (command: Command) => void;
  onSpeed: (speed: Speed) => void;
  /** Draw what has just been put aside as gone now, and not at the next look. */
  refresh: () => void;
}

/** Where the wind is coming from, in words. */
function wordsUpTo(degrees: number, noSail: number): string {
  if (degrees <= noSail) return HUD.windFrom[0][1];
  return (HUD.windFrom.find(([upTo]) => degrees <= upTo) ?? HUD.windFrom[4])[1];
}

export function Hud(props: Props) {
  const { session, chartOpen, zoomed } = props;
  const { settle, ignoreSoon } = props.settling;
  const { game } = session;
  const { ship } = game;
  const wind = windAt(game.world.wind, ship, secondsOf(game));
  const { noSail } = handlingOf(game);
  const degrees = (Math.abs(offWind(ship, wind)) * 180) / Math.PI;
  const windWords = wordsUpTo(degrees, noSail);
  const status = ship.anchored
    ? game.work
      ? HUD.working
      : HUD.anchored
    : ship.aground !== null && ship.speed < 25
      ? HUD.aground
      : ship.sail > 0 && degrees <= noSail
        ? HUD.slack
        : HUD.sails[ship.sail];
  const powers = useRef<HTMLButtonElement>(null);
  const captains = useRef<HTMLButtonElement>(null);
  const envoy = session.point ? null : session.envoy;
  const offer = session.point ? null : session.offer;
  const idle = idlers(game).length;
  const asked = game.powers.some((p) => p.wants);
  const wanted = game.trades.flatMap((t) => (t.to === null ? [] : [t.to]));
  const bearingTo = (at: Vec) => bearing(Math.atan2(at.y - ship.y, at.x - ship.x));

  /** The toolbar stays put, so a mouse means it. A key may not: the focus goes there when a card does. */
  const ignore = (e: MouseEvent) => {
    const isToolbar = (e.target as Element).closest(".top") !== null;
    if (!isToolbar || e.detail === 0) ignoreSoon(e);
  };

  return (
    <div class="hud" onClickCapture={ignore}>
      <div class="top">
        <header>
          <div class="card">
            <strong data-testid="region">{officialRegion(game, game.region)}</strong>
            <span data-testid="day">
              {HUD.day} {dayOf(game)}
              {isNight(game) && `, ${HUD.night}`}
            </span>
            <EmpireLine game={game} onOpen={props.onEmpire} />
          </div>
          <nav class="card" aria-label="Time and menus">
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
            <button type="button" onClick={props.onChart}>
              {chartOpen ? HUD.closeMap : HUD.map}
            </button>
            <button
              type="button"
              aria-label={VIEW_WORDS.zoomOut.label}
              disabled={zoomed.out}
              onClick={() => props.onZoom(1 / VIEW.step)}
            >
              {VIEW_WORDS.zoomOut.on}
            </button>
            <button
              type="button"
              aria-label={VIEW_WORDS.zoomIn.label}
              disabled={zoomed.in}
              onClick={() => props.onZoom(VIEW.step)}
            >
              {VIEW_WORDS.zoomIn.on}
            </button>
            <button
              type="button"
              aria-label={VIEW_WORDS.toShip.label}
              disabled={zoomed.close}
              onClick={props.onShip}
            >
              {VIEW_WORDS.toShip.on}
            </button>
            <button type="button" onClick={props.onEmpire}>
              {EMPIRE.open}
            </button>
            <button type="button" onClick={props.onPowers} ref={powers}>
              {asked && !session.envoy ? POWER_WORDS.envoy : POWER_WORDS.open}
            </button>
            {knowsCaptains(game) && (
              <button type="button" onClick={props.onCaptains} ref={captains}>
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

        <div class="notices">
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
          <div role="status">
            {/* The card has buttons, and would be read out whole each time it changed. */}
            {envoy && <span class="unseen">{NOTIFIED.envoy(shortOf(envoy.id))}</span>}
            {offer && <span class="unseen">{offer.title}.</span>}
            {session.alarm && <p class="alarm">{session.alarm}</p>}
            {session.shown.map((n) => (
              <Said key={n.id} notice={n} onShow={props.onShow} />
            ))}
          </div>
        </div>
      </div>

      <footer>
        <div class="low">
          {chartOpen && <Legend captains={game.captains.length > 0} />}
          <div class="card helm">
            <svg viewBox="-50 -50 100 100" role="img" aria-label="Compass">
              <title>Compass</title>
              <circle r="46" class="dial" />
              <path
                class="no-sail"
                d={wedge(noSail)}
                transform={`rotate(${bearing(wind.to + Math.PI)})`}
              />
              {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => (
                <line key={a} y1="-46" y2={a % 90 ? -40 : -35} transform={`rotate(${a})`} />
              ))}
              <g transform={`rotate(${bearing(wind.to)})`} class="wind">
                <path d="M0 -30 L6 -17 L2 -18 L2 30 L-2 30 L-2 -18 L-6 -17 Z" />
              </g>
              <g transform={`rotate(${bearing(ship.heading)})`} class="heading">
                <path d="M0 -33 L8 14 L0 8 L-8 14 Z" />
              </g>
              {!inPort(game) && (
                <path
                  class="to-home"
                  d="M0 -48 L5 -39 L-5 -39 Z"
                  transform={`rotate(${bearingTo(islandById(game.world, game.home))})`}
                />
              )}
              {wanted.map((id) => (
                <path
                  key={id}
                  class="to-trade"
                  d="M0 -48 L5 -39 L-5 -39 Z"
                  transform={`rotate(${bearingTo(islandById(game.world, id))})`}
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
              <dd class="wide">
                <span data-testid="speed">{(ship.speed / 10).toFixed(1)}</span> {HUD.knots}
              </dd>
            </dl>
          </div>
        </div>
        <div class="here">
          <BoatCard session={session} order={props.onOrder} />
          <Harbour session={session} onPort={props.onPort} onClaim={props.onClaim} />
        </div>
        <ShipCard session={session} />
      </footer>
    </div>
  );
}

/** The part of the compass the sails can't use, pointing up. */
function wedge(degrees: number): string {
  const a = (degrees * Math.PI) / 180;
  const [x, y] = [45 * Math.sin(a), -45 * Math.cos(a)];
  return `M0 0 L${-x} ${y} A45 45 0 0 1 ${x} ${y} Z`;
}
