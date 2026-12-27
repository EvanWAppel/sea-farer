import type { Session, Speed } from "../app/session";
import { HUD, KEYS } from "../content/text";
import { windAt } from "../sim/fields";
import { type Command, dayOf, handlingOf, isNight, secondsOf } from "../sim/game";
import type { Vec } from "../sim/geometry";
import { inPort } from "../sim/port";
import { offWind } from "../sim/sailing";
import { islandById } from "../sim/world";
import { Modal } from "./Modal";
import { Port } from "./Port";
import { ShipCard } from "./ShipCard";
import { SiteCard } from "./SiteCard";

/** What has been opened over the sea, if anything. The world waits meanwhile. */
export type Screen = "menu" | "port" | null;

interface Props {
  session: Session;
  chartOpen: boolean;
  screen: Screen;
  /** Why the game isn't being saved, if it isn't. */
  problem: string | null;
  onChart: () => void;
  onScreen: (screen: Screen) => void;
  onOrder: (command: Command) => void;
  onSpeed: (speed: Speed) => void;
  onExport: () => void;
  onLeave: () => void;
}

/** Where the wind is coming from, in words. */
function wordsUpTo(degrees: number, noSail: number): string {
  if (degrees <= noSail) return HUD.windFrom[0][1];
  return (HUD.windFrom.find(([upTo]) => degrees <= upTo) ?? HUD.windFrom[4])[1];
}

/** Compass degrees, clockwise from the top of the chart. */
function bearing(angle: number): number {
  return Math.round((angle * 180) / Math.PI + 90 + 720) % 360;
}

export function Hud(props: Props) {
  const { session, chartOpen, screen } = props;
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
  const wanted = game.trades.flatMap((t) => (t.to === null ? [] : [t.to]));
  const bearingTo = (at: Vec) => bearing(Math.atan2(at.y - ship.y, at.x - ship.x));

  return (
    <div class="hud">
      <header>
        <div class="card">
          <strong data-testid="region">{game.world.regions[game.region]?.name}</strong>
          <span data-testid="day">
            {HUD.day} {dayOf(game)}
            {isNight(game) && `, ${HUD.night}`}
          </span>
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
          <button type="button" onClick={() => props.onScreen("menu")}>
            {HUD.menu}
          </button>
        </nav>
      </header>

      <div class="notices" role="status">
        {session.adrift && !session.notices.some((n) => n.text === session.adrift) && (
          <p class="alarm">{session.adrift}</p>
        )}
        {session.notices.map((n) => (
          <p key={n.id}>{n.text}</p>
        ))}
      </div>

      <footer>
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
        <SiteCard session={session} onPort={() => props.onScreen("port")} />
        <ShipCard session={session} />
      </footer>

      {screen === "menu" && <Menu {...props} />}
      {screen === "port" && (
        <Port session={session} order={props.onOrder} onLeave={() => props.onScreen(null)} />
      )}
    </div>
  );
}

/** The part of the compass the sails can't use, pointing up. */
function wedge(degrees: number): string {
  const a = (degrees * Math.PI) / 180;
  const [x, y] = [45 * Math.sin(a), -45 * Math.cos(a)];
  return `M0 0 L${-x} ${y} A45 45 0 0 1 ${x} ${y} Z`;
}

function Menu({ session, problem, onScreen, onExport, onLeave }: Props) {
  return (
    <Modal label={HUD.menu} class="menu" onClose={() => onScreen(null)}>
      <h2>{session.game.seed}</h2>
      {problem && <p role="alert">{problem}</p>}
      <dl>{KEYS.map(([key, does]) => [<dt key={key}>{key}</dt>, <dd key={does}>{does}</dd>])}</dl>
      <button type="button" class="primary" data-first onClick={() => onScreen(null)}>
        {HUD.resume}
      </button>
      <button type="button" onClick={onExport}>
        {HUD.save}
      </button>
      <button type="button" onClick={onLeave}>
        {problem ? HUD.abandon : HUD.quit}
      </button>
    </Modal>
  );
}
