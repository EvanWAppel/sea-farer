import { flashOf } from "../../app/log";
import { nameOfHex, type Place } from "../../app/orders";
import type { Scene, Shown } from "../../app/replay";
import { FIELD, MUSKETS } from "../../content/battle";
import { BATTLE } from "../../content/fight-words";
import { angleOf, arcs, coastPath, cornersOf, outlinePath, polygon } from "../../render/hexes";
import type { Reach } from "../../sim/battle";
import { type Hex, hexesWithin, hexPoint, sameHex } from "../../sim/hex";
import type { Side } from "../../sim/state";
import { Vessel } from "./Vessel";

/** Somewhere the player is thinking of sailing to. */
export interface Plan {
  place: Place;
  way: Reach;
  /** Settled on the hex, and now choosing which way to point. */
  pinned: boolean;
}

interface Props {
  scene: Scene;
  /** Whether it is the player's turn. */
  live: boolean;
  places: readonly Place[];
  plan: Plan | null;
  /** Null clears it. */
  onPlan: (plan: Plan | null) => void;
  onSail: (way: Reach) => void;
}

const SEA = hexesWithin(FIELD.radius);
const GRID = SEA.map((h) => polygon(cornersOf(h))).join("");
const EDGE = outlinePath(SEA);
/** The whole map and a little water: rows are closer together than columns, but have points. */
const WIDE = FIELD.radius * 2 + 1.3;
const HIGH = (FIELD.radius * 2 * Math.sqrt(3)) / 2 + 1.5;
const VIEW = `${-WIDE / 2} ${-HIGH / 2} ${WIDE} ${HIGH}`;
const ARCS = arcs(MUSKETS.range);
/** The hex under a ship, in its side's colour. */
const UNDER = polygon(cornersOf({ q: 0, r: 0 }, 0.9));
const glideTo = (at: Hex) => {
  const { x, y } = hexPoint(at);
  return `translate(${x}px, ${y}px)`;
};
/** A few overlapping puffs. */
const SMOKE = [
  [0, 0, 0.3],
  [0.28, -0.12, 0.22],
  [-0.24, -0.16, 0.24],
  [0.06, 0.24, 0.2],
]
  .map(
    ([x = 0, y = 0, r = 0]) =>
      `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`,
  )
  .join("");

export function Field({ scene, live, places, plan, onPlan, onSail }: Props) {
  const you = scene.fighters[0] as Shown;
  const { land } = scene;
  const windTo = scene.wind.to;
  const from = plan?.way ?? you;
  const middle = hexPoint(from.at);
  const armed = live && you.gear.includes("muskets");
  const coast = coastPath(land);

  return (
    <svg class="field" viewBox={VIEW} aria-hidden="true">
      <path class="grid" d={GRID} />
      {armed && (
        <g clip-path="url(#sea-edge)">
          <g
            class="arcs"
            transform={`translate(${middle.x} ${middle.y}) rotate(${(angleOf(from.facing) * 180) / Math.PI})`}
          >
            <path d={ARCS.sides} class="sides" />
            <path d={ARCS.ends} class="ends" />
          </g>
        </g>
      )}
      <clipPath id="sea-edge">
        <path d={EDGE} />
      </clipPath>
      <clipPath id="land-edge">
        <path d={coast} />
      </clipPath>
      <path class="shoal" d={coast} />
      <path class="land" d={coast} />
      {/* Contours: each is a wide line along the coast with all but its inner edge covered up. */}
      <g clip-path="url(#land-edge)" class="hills">
        {[0.84, 0.44].map((width) => [
          <path key={`line-${width}`} class="line" d={coast} style={{ strokeWidth: width }} />,
          <path key={width} class="cover" d={coast} style={{ strokeWidth: width - 0.035 }} />,
        ])}
      </g>
      <path class="land coast" d={coast} />
      <path class="edge" d={EDGE} />
      {live && <path class="reach" d={outlinePath(places.map((p) => p.at))} />}
      {places.map((place) => (
        <Spot
          key={nameOfHex(place.at)}
          place={place}
          here={sameHex(place.at, you.at)}
          plan={plan}
          onPlan={onPlan}
          onSail={onSail}
        />
      ))}
      {scene.fighters.map(
        ({ side, boat, at, out }) =>
          out === null && (
            <path
              key={boat ?? "you"}
              class="under"
              data-side={side}
              d={UNDER}
              style={{ transform: glideTo(at) }}
            />
          ),
      )}
      {scene.fighters.map(
        (ship, i) =>
          ship.out !== "fled" && (
            <g key={ship.boat ?? "you"} data-testid={i === 0 ? "you" : "them"}>
              <Vessel ship={ship} at={ship.at} facing={ship.facing} windTo={windTo} />
              <Label at={ship.at} side={ship.side} text={ship.name ?? BATTLE.you} />
            </g>
          ),
      )}
      {plan && plan.way.path.length > 0 && (
        <Vessel ship={you} at={plan.way.at} facing={plan.way.facing} windTo={windTo} ghost />
      )}
      <Shots scene={scene} />
      {plan?.pinned && <Ring plan={plan} onPlan={onPlan} onSail={onSail} />}
    </svg>
  );
}

function Label({ at, side, text }: { at: Hex; side: Side; text: string }) {
  return (
    <text class="label" data-side={side} style={{ transform: glideTo(at) }} y="0.75">
      {text}
    </text>
  );
}

/** A hex that can be reached, with what it costs to get there. */
function Spot(props: { place: Place; here: boolean } & Pick<Props, "plan" | "onPlan" | "onSail">) {
  const { place, here, plan, onPlan, onSail } = props;
  const best = place.ways[0] as Reach;
  const mine = plan !== null && sameHex(plan.place.at, place.at);
  const { x, y } = hexPoint(place.at);
  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: the map takes the keyboard as a whole
    <g
      class="spot"
      data-hex={nameOfHex(place.at)}
      data-chosen={mine}
      onPointerEnter={() => {
        if (!plan?.pinned) onPlan({ place, way: best, pinned: false });
      }}
      onPointerLeave={() => {
        if (!plan?.pinned) onPlan(null);
      }}
      onClick={() => {
        // The first click picks the hex, and a second takes it as it is.
        if (mine && plan.pinned) onSail(plan.way);
        else if (place.ways.length === 1) onSail(best);
        else onPlan({ place, way: best, pinned: true });
      }}
    >
      <path d={polygon(cornersOf(place.at))} />
      {!here && !mine && (
        <text x={x} y={y + 0.11}>
          {best.cost}
        </text>
      )}
    </g>
  );
}

/** Six arrows around a hex, for choosing which way to point on getting there. */
function Ring({ plan, onPlan, onSail }: { plan: Plan } & Pick<Props, "onPlan" | "onSail">) {
  const { x, y } = hexPoint(plan.place.at);
  return (
    <g transform={`translate(${x} ${y})`} class="ring">
      {plan.place.ways.map((way) => (
        // biome-ignore lint/a11y/noStaticElementInteractions: Q and E do this from the keyboard
        <g
          key={way.facing}
          data-facing={way.facing}
          data-chosen={way.facing === plan.way.facing}
          transform={`rotate(${way.facing * 60}) translate(0.95 0)`}
          onPointerEnter={() => onPlan({ ...plan, way })}
          onClick={() => onSail(way)}
        >
          <circle r="0.27" />
          <path d="M-0.11 -0.13L0.15 0L-0.11 0.13L-0.05 0Z" />
        </g>
      ))}
    </g>
  );
}

/** The last thing that happened, over the ship it happened to: smoke, shot, and the damage. */
function Shots({ scene }: { scene: Scene }) {
  const note = scene.log.at(-1);
  const flash = flashOf(note);
  if (!note || !flash) return null;
  const over = hexPoint((scene.fighters[flash.over] as Shown).at);
  const shot = note.what === "fired" ? note : null;
  const gun = shot && hexPoint((scene.fighters[shot.who] as Shown).at);
  return (
    <g key={scene.log.length} class="shots">
      {shot &&
        gun &&
        Array.from({ length: shot.shots }, (_, i) => {
          const aside = (i - (shot.shots - 1) / 2) * 0.13;
          const length = Math.hypot(over.x - gun.x, over.y - gun.y) || 1;
          const [ax, ay] = [
            (-(over.y - gun.y) / length) * aside,
            ((over.x - gun.x) / length) * aside,
          ];
          // Misses go wide, and past.
          const wide = i < shot.hits ? 1 : 1.18;
          return (
            <line
              key={i}
              x1={gun.x + ax}
              y1={gun.y + ay}
              x2={gun.x + (over.x - gun.x) * wide + ax * (i < shot.hits ? 1 : 5)}
              y2={gun.y + (over.y - gun.y) * wide + ay * (i < shot.hits ? 1 : 5)}
              data-hit={i < shot.hits}
            />
          );
        })}
      {gun && (
        <g transform={`translate(${gun.x} ${gun.y})`}>
          <path class="smoke" d={SMOKE} />
        </g>
      )}
      <g transform={`translate(${over.x} ${over.y - 0.52})`}>
        <text class="flash">{flash.text}</text>
      </g>
    </g>
  );
}
