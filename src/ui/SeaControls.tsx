import { knowsCaptains } from "../app/captains";
import type { Session, Speed } from "../app/session";
import { CAPTAIN_WORDS } from "../content/captain-words";
import { EMPIRE } from "../content/empire-words";
import { HELM_WORDS as W } from "../content/helm";
import { POWER_WORDS } from "../content/power-words";
import { HUD } from "../content/text";
import { VIEW, VIEW_WORDS } from "../content/view";
import { isClose, isWhole, type View, zoomOf } from "../render/view";
import { Press } from "./Press";

interface Props {
  session: Session;
  view: View;
  onChart: () => void;
  onZoom: (by: number) => void;
  onShip: () => void;
  onClock: (speed: Speed | null) => void;
  onEmpire: () => void;
  onPowers: () => void;
  onCaptains: () => void;
}

/** Zoom buttons stay usable for several steps. Choosing a clock speed or the chart returns to sea. */
export function SeaControls({
  session,
  view,
  onZoom,
  onChart,
  onShip,
  onClock,
  onEmpire,
  onPowers,
  onCaptains,
}: Props) {
  const whole = isWhole(view);
  const zoom = zoomOf(view);
  return (
    <>
      <section>
        <h3>{W.time}</h3>
        <div class="clock-options">
          <button type="button" aria-pressed={session.paused} onClick={() => onClock(null)}>
            {HUD.pause}
          </button>
          {([1, 2, 4] as const).map((s) => (
            <button
              type="button"
              key={s}
              aria-pressed={!session.paused && session.speed === s}
              onClick={() => onClock(s)}
            >
              {W.speed(s)}
            </button>
          ))}
        </div>
      </section>
      <section>
        <h3>
          {W.navigation}
          <span>{W.scale(zoom / VIEW.zoom.start)}</span>
        </h3>
        <div class="chart-options">
          <button type="button" onClick={onChart}>
            {whole ? HUD.closeMap : HUD.map}
          </button>
          <Press
            label={VIEW_WORDS.zoomOut.label}
            can={!whole}
            onPress={() => onZoom(1 / VIEW.step)}
          >
            {VIEW_WORDS.zoomOut.on}
          </Press>
          <Press
            label={VIEW_WORDS.zoomIn.label}
            can={zoom < VIEW.zoom.max}
            onPress={() => onZoom(VIEW.step)}
          >
            {VIEW_WORDS.zoomIn.on}
          </Press>
          <Press label={VIEW_WORDS.toShip.label} can={!isClose(view)} onPress={onShip}>
            {VIEW_WORDS.toShip.on}
          </Press>
        </div>
      </section>
      <section>
        <h3>{W.commands}</h3>
        <div class="command-options">
          <button type="button" onClick={onEmpire}>
            {EMPIRE.open}
          </button>
          <button type="button" onClick={onPowers}>
            {POWER_WORDS.open}
          </button>
          {knowsCaptains(session.game) && (
            <button type="button" onClick={onCaptains}>
              {CAPTAIN_WORDS.open}
            </button>
          )}
        </div>
      </section>
    </>
  );
}
