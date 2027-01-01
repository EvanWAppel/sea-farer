import { CAPTAIN_LEGEND } from "../../content/captain-words";
import { CROSSINGS } from "../../content/crossings";
import { EDGE_ART } from "../../content/depth-art";
import { NETWORK, TRADE } from "../../content/network";
import { LEGEND } from "../../content/power-words";
import { POWER_IDS, POWERS } from "../../content/powers";
import { LOCAL_WORDS } from "../../content/reasonable";
import type { Depth } from "../../content/tuning";
import { GAP, type Holder, LINES } from "../../render/borders";
import { INK, POWER_INK, RED, SEA_INK } from "../../render/ink";
import { deepWarning } from "../../sim/deep-passage";
import { innerWarning } from "../../sim/inner";
import type { Game } from "../../sim/state";
import { paper } from "../paper";
import { QuestMark } from "../QuestMark";
import { useScrolls } from "../scrolls";
import { Sign } from "./Sign";

/** What the flags and lines on the whole chart mean. For one that can go anywhere there is no line on the sea. */
export function Legend({
  captains,
  draft,
  game,
}: {
  captains: boolean;
  draft: Depth;
  game?: Game;
}) {
  const warning = game && deepWarning(game);
  return (
    <section
      class="card legend"
      style={paper("legend")}
      aria-label={LEGEND.title}
      ref={useScrolls()}
    >
      <h2>{LEGEND.title}</h2>
      <p class="quests">
        {(["open", "done"] as const).map((of) => (
          <span key={of}>
            <QuestMark of={of} named /> {LEGEND.quests[of]}
          </span>
        ))}
      </p>
      <p>{CROSSINGS.legend}</p>
      {/* One way in at a time: what an inner sea asks is no use to somebody who can't reach the deep. */}
      {warning ? <p>{warning}</p> : game && <p>{innerWarning(game)}</p>}
      {draft !== "ocean" && <p>{CROSSINGS.ocean}</p>}
      <ul>
        <li>
          <svg class="sign" viewBox="-15 -21 16 13" aria-hidden="true">
            <path d="M0 -20 L-14 -20 L-10 -15.5 L-14 -11 L0 -11 Z" fill={RED} />
          </svg>
          <Border of="you" />
          {LEGEND.you}
        </li>
        {POWER_IDS.map((id) => (
          <li key={id}>
            <Sign of={id} />
            <Border of={id} />
            {POWERS[id].name}
          </li>
        ))}
      </ul>
      <ul>
        <li>
          <svg class="sign" viewBox="0 0 20 18" aria-hidden="true">
            <rect x="6" y="2" width="8" height="15" stroke={INK} fill="none" />
            <path d="M10 16 V3" stroke={RED} stroke-width={6} />
            <path d="M4 2 H16" stroke={INK} stroke-width={2} />
          </svg>
          {LOCAL_WORDS.fullest}
        </li>
        <li>
          <svg class="sign" viewBox="0 0 24 10" aria-hidden="true">
            <path d="M0 5 H24" stroke={SEA_INK} stroke-width={TRADE.width} />
          </svg>
          {NETWORK.legend}
        </li>
        <li>
          <svg class="sign" viewBox="-12 -12 24 24" aria-hidden="true">
            <circle r="10" stroke={RED} stroke-width={2} fill="none" />
            <path d="M-5 -5 L5 5 M5 -5 L-5 5" stroke={RED} stroke-width={2} />
          </svg>
          {LOCAL_WORDS.wreck}
        </li>
      </ul>
      {captains && (
        <ul>
          <li>
            <svg class="sign" viewBox="-11 -12 23 23" aria-hidden="true">
              <path d="M1 -11 H11 L7.5 -5 L11 1 H1 Z" fill={RED} />
              <path d="M-10 4 H10 L6 10 H-6 Z M-1 -12 H1 V5 H-1 Z" fill={INK} />
            </svg>
            {CAPTAIN_LEGEND.captain}
          </li>
          <li>
            <svg class="sign" viewBox="0 0 24 10" aria-hidden="true">
              <path d="M0 5 H24 M4 1 V9 M12 1 V9 M20 1 V9" stroke={RED} />
            </svg>
            {CAPTAIN_LEGEND.route}
          </li>
        </ul>
      )}
      {draft !== "ocean" && (
        <ul>
          <li>
            <svg class="border" viewBox="0 0 34 8" aria-hidden="true">
              <path d="M2 6.5 H32" stroke={SEA_INK} stroke-width={2.4} />
              <path
                d="M4 6 V1 M9 6 V2.6 M14 6 V0.6 M19 6 V2.4 M24 6 V1 M29 6 V2.6"
                stroke={SEA_INK}
              />
            </svg>
            {LEGEND.reach}
          </li>
          <li>
            <svg class="border" viewBox="0 0 34 8" aria-hidden="true">
              <path
                d="M2 4 H32"
                stroke={SEA_INK}
                stroke-dasharray={EDGE_ART.faint.dash.join(" ")}
              />
            </svg>
            {LEGEND.beyond}
          </li>
        </ul>
      )}
      <ul>
        <li>
          <svg class="sign" viewBox="0 0 20 16" aria-hidden="true">
            <path d="M3 5 L10 2 L17 5 L16 13 L6 14 Z" stroke={INK} />
          </svg>
          {LEGEND.region}
        </li>
        <li>
          <svg class="sign" viewBox="0 0 20 16" aria-hidden="true">
            <path d="M1 14 L16 4" stroke={INK} stroke-dasharray="3 3.4" />
            <path d="M11 3 L17 3.4 L14.6 9" stroke={INK} />
          </svg>
          {LEGEND.fleet}
        </li>
      </ul>
      <ul data-spot="drawn">
        <li>
          <svg class="sign" viewBox="-15 -14 30 25" aria-hidden="true">
            <path
              d="M-10 9 L-8 -9 L8 -9.4 L10 9 M-5 4 Q-3 1 -3 -4 Q0 -8.5 3 -4 Q3 1 5 4 Z"
              stroke={INK}
            />
          </svg>
          {LEGEND.drawn}
        </li>
        <li>{LEGEND.hearsay}</li>
      </ul>
    </section>
  );
}

/** The line round a region somebody controls: a kind of its own for each of them. */
function Border({ of }: { of: Holder }) {
  const { dash, round, wide, lanes } = LINES[of];
  const all = lanes * wide + (lanes - 1) * GAP;
  return (
    <svg class="border" viewBox="0 0 34 8" data-border={of} aria-hidden="true">
      {Array.from({ length: lanes }, (_, i) => {
        const y = 4 - all / 2 + wide / 2 + i * (wide + GAP);
        return (
          <path
            key={i}
            d={`M2 ${y} H32`}
            stroke={of === "you" ? RED : POWER_INK[of]}
            stroke-width={wide}
            stroke-dasharray={dash.join(" ")}
            stroke-linecap={round ? "round" : "butt"}
          />
        );
      })}
    </svg>
  );
}
