import { useEffect, useRef } from "preact/hooks";
import type { Session, Speed } from "../app/session";
import { HUD, KEYS } from "../content/text";
import { windAt } from "../sim/fields";
import { dayOf, secondsOf } from "../sim/game";

interface Props {
  session: Session;
  chartOpen: boolean;
  menuOpen: boolean;
  /** Why the game isn't being saved, if it isn't. */
  problem: string | null;
  onChart: () => void;
  onMenu: (open: boolean) => void;
  onSpeed: (speed: Speed) => void;
  onExport: () => void;
  onLeave: () => void;
}

/** Compass degrees, clockwise from the top of the chart. */
function bearing(angle: number): number {
  return Math.round((angle * 180) / Math.PI + 90 + 720) % 360;
}

export function Hud(props: Props) {
  const { session, chartOpen, menuOpen } = props;
  const { game } = session;
  const { ship } = game;
  const wind = windAt(game.world.wind, ship, secondsOf(game));
  const status = ship.anchored
    ? HUD.anchored
    : ship.aground !== null && ship.speed < 25
      ? HUD.aground
      : HUD.sails[ship.sail];

  return (
    <div class="hud">
      <header>
        <div class="card">
          <strong data-testid="region">{game.world.regions[game.region]?.name}</strong>
          <span data-testid="day">
            {HUD.day} {dayOf(game)}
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
          <button type="button" onClick={() => props.onMenu(true)}>
            {HUD.menu}
          </button>
        </nav>
      </header>

      <div class="notices" role="status">
        {session.notices.map((n) => (
          <p key={n.id}>{n.text}</p>
        ))}
      </div>

      <footer>
        <div class="card helm">
          <svg viewBox="-50 -50 100 100" role="img" aria-label="Compass">
            <title>Compass</title>
            <circle r="46" class="dial" />
            {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => (
              <line key={a} y1="-46" y2={a % 90 ? -40 : -35} transform={`rotate(${a})`} />
            ))}
            <g transform={`rotate(${bearing(wind.to)})`} class="wind">
              <path d="M0 -30 L6 -17 L2 -18 L2 30 L-2 30 L-2 -18 L-6 -17 Z" />
            </g>
            <g transform={`rotate(${bearing(ship.heading)})`} class="heading">
              <path d="M0 -33 L8 14 L0 8 L-8 14 Z" />
            </g>
          </svg>
          <dl>
            <dt>{HUD.heading}</dt>
            <dd data-testid="heading">{bearing(ship.heading)}°</dd>
            <dt>{HUD.wind}</dt>
            <dd class="wind">{Math.round(wind.strength * 100)}%</dd>
            <dt class="wide" data-testid="status">
              {status}
            </dt>
            <dd class="wide">
              <span data-testid="speed">{(ship.speed / 10).toFixed(1)}</span> {HUD.knots}
            </dd>
          </dl>
        </div>
      </footer>

      {menuOpen && <Menu {...props} />}
    </div>
  );
}

/** A modal dialog, so the browser moves focus in and keeps clicks and keys off the HUD behind it. */
function Menu({ session, problem, onMenu, onExport, onLeave }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const back = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    dialog.current?.showModal();
    back.current?.focus();
  }, []);

  return (
    <dialog class="menu" ref={dialog} aria-label={HUD.menu} onClose={() => onMenu(false)}>
      <h2>{session.game.seed}</h2>
      {problem && <p role="alert">{problem}</p>}
      <dl>{KEYS.map(([key, does]) => [<dt key={key}>{key}</dt>, <dd key={does}>{does}</dd>])}</dl>
      <button type="button" class="primary" ref={back} onClick={() => onMenu(false)}>
        {HUD.resume}
      </button>
      <button type="button" onClick={onExport}>
        {HUD.save}
      </button>
      <button type="button" onClick={onLeave}>
        {problem ? HUD.abandon : HUD.quit}
      </button>
    </dialog>
  );
}
