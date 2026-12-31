import { isCompany, isHeld, stillAt } from "../../app/company";
import { flashOf } from "../../app/log";
import { nameOfHex, type Place, type Plan, weaponsOf } from "../../app/orders";
import type { Scene, Shown } from "../../app/replay";
import { worksIn } from "../../app/works";
import { FIELD, WEAPONS } from "../../content/battle";
import { TOGETHER } from "../../content/company-words";
import { BATTLE } from "../../content/fight-words";
import {
  arcs,
  coastPath,
  cornersOf,
  namesOver,
  outlinePath,
  polygon,
  shotLines,
  wordSpot,
} from "../../render/hexes";
import type { Reach } from "../../sim/battle";
import { gunsServed } from "../../sim/guns";
import { type Hex, hexesWithin, hexPoint, sameHex } from "../../sim/hex";
import type { Side, Weapon } from "../../sim/state";
import { isWorks } from "../../sim/works";
import { Machine, Pushes } from "./Machine";
import { Vessel } from "./Vessel";

interface Props {
  scene: Scene;
  /** Whether it is the turn of the player, or of a captain waiting to be told. */
  live: boolean;
  /** Whether it is over, and nobody has a turn. */
  done: boolean;
  /** The ship the orders are for, and the one they are about. */
  who: number;
  aimed: number;
  places: readonly Place[];
  plan: Plan | null;
  /** The weapon the orders to fire are about. */
  picked: Weapon;
  /** Null clears it. */
  onPlan: (plan: Plan | null) => void;
  onSail: (way: Reach) => void;
  onAim: (at: number) => void;
}

const SEA = hexesWithin(FIELD.radius);
const GRID = SEA.map((h) => polygon(cornersOf(h))).join("");
const EDGE = outlinePath(SEA);
/** The whole map and a little water: rows are closer together than columns, but have points. */
const WIDE = FIELD.radius * 2 + 1.3;
const HIGH = (FIELD.radius * 2 * Math.sqrt(3)) / 2 + 1.5;
const VIEW = `${-WIDE / 2} ${-HIGH / 2} ${WIDE} ${HIGH}`;
const ARCS = {
  muskets: arcs(WEAPONS.muskets.range),
  guns: arcs(WEAPONS.guns.range),
  chaser: arcs(WEAPONS.chaser.range),
};
/** The hex under a ship, in its side's colour. */
const UNDER = polygon(cornersOf({ q: 0, r: 0 }, 0.9));
/** Around the ship whose turn it is, and a pennant over it. */
const TURN = polygon(cornersOf({ q: 0, r: 0 }, 1.12));
const PENNANT = "M-0.2 -0.98H0.2L0 -0.68Z";
/** The corners of a box around the ship that is aimed at. */
const SIGHTS = [
  [-1, -1],
  [1, -1],
  [1, 1],
  [-1, 1],
]
  .map(([x = 0, y = 0]) => `M${x * 0.6} ${y * 0.34}V${y * 0.6}H${x * 0.34}`)
  .join("");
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

export function Field(props: Props) {
  const { scene, live, done, who, aimed, places, plan, picked, onPlan, onSail, onAim } = props;
  const you = scene.fighters[who] as Shown;
  const company = isCompany(scene);
  const marked = live ? who : scene.turn;
  const over = company
    ? namesOver(
        scene.fighters.map((f) => (f.out === "fled" ? null : f.at)),
        marked,
      )
    : new Set();
  // The machine is no land, though nobody can sail over it.
  const land = scene.land.filter((h) => !isWorks(scene, h));
  const works = worksIn(scene, plan ? { who, at: plan.way.at } : undefined);
  const windTo = scene.wind.to;
  const from = plan?.way ?? you;
  const manned = weaponsOf(you).filter((by) => by === "muskets" || gunsServed(you, by) > 0);
  const coast = coastPath(land);

  return (
    <svg class="field" viewBox={VIEW} aria-hidden="true">
      <path class="grid" d={GRID} />
      {live && manned.length > 0 && <Arcs from={from} weapons={manned} picked={picked} />}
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
      {scene.works && works && <Machine at={scene.works.at} works={works} />}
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
            <g
              key={ship.boat ?? "you"}
              data-testid={i === 0 ? "you" : ship.side === "you" ? "ours" : "them"}
              data-out={ship.out}
            >
              <Vessel ship={ship} at={ship.at} facing={ship.facing} windTo={windTo} />
              {!company && <Label at={ship.at} side={ship.side} text={ship.name ?? BATTLE.you} />}
            </g>
          ),
      )}
      {company && !done && <Mark at={(scene.fighters[marked] as Shown).at} what="turn" />}
      {live && company && <Mark at={(scene.fighters[aimed] as Shown).at} what="aimed" />}
      {company &&
        scene.fighters.map(
          (ship, i) =>
            ship.out !== "fled" && (
              <Name key={ship.boat ?? "you"} scene={scene} who={i} over={over.has(i)} />
            ),
        )}
      {live &&
        company &&
        stillAt(scene, "them").map((i) => (
          // biome-ignore lint/a11y/noStaticElementInteractions: T and the cards do this from the keyboard
          <path
            key={i}
            class="target"
            data-target={i}
            d={polygon(cornersOf((scene.fighters[i] as Shown).at))}
            onClick={() => onAim(i)}
          />
        ))}
      {works && !done && <Pushes works={works} />}
      {plan && plan.way.path.length > 0 && (
        <Vessel ship={you} at={plan.way.at} facing={plan.way.facing} windTo={windTo} ghost />
      )}
      {live && manned.length > 0 && <ArcNames from={from} weapons={manned} />}
      <Shots scene={scene} />
      {plan?.pinned && <Ring plan={plan} onPlan={onPlan} onSail={onSail} />}
    </svg>
  );
}

/** Whose turn it is, or who is aimed at: each by a shape of its own. */
function Mark({ at, what }: { at: Hex; what: "turn" | "aimed" }) {
  return (
    <g class="mark" data-mark={what} style={{ transform: glideTo(at) }}>
      {what === "turn" ? (
        <>
          <path d={TURN} />
          <path class="pennant" d={PENNANT} />
        </>
      ) : (
        <path d={SIGHTS} />
      )}
    </g>
  );
}

/** What a ship is called, and whether it is beaten, gone down or on the end of somebody's grapnels. */
function Name({ scene, who, over }: { scene: Scene; who: number; over: boolean }) {
  const { at, out, side, name } = scene.fighters[who] as Shown;
  const state = out ?? (isHeld(scene, who) ? "hooked" : null);
  /** Where a line starts, and how many lines of its own size further down it is. */
  const [first, second] = over
    ? [
        { y: -0.66, dy: "-0.9em" },
        { y: -0.66, dy: "0" },
      ]
    : [
        { y: 0.45, dy: "0.94em" },
        { y: 0.45, dy: "1.85em" },
      ];
  return (
    <g class="name" data-name={who} data-out={out} style={{ transform: glideTo(at) }}>
      <text class="label" data-side={side} {...(over && !state ? second : first)}>
        {name ?? BATTLE.you}
      </text>
      {state && (
        <text class="label state" data-side={side} {...second}>
          {TOGETHER.states[state]}
        </text>
      )}
    </g>
  );
}

interface ArcsProps {
  /** Where the ship is, or would be. */
  from: Pick<Shown, "at" | "facing">;
  weapons: readonly Weapon[];
}

const degreesOf = ({ facing }: ArcsProps["from"]) => facing * 60;

/**
 * The water each weapon can fire over: guns to the sides, the chaser ahead, muskets all round. The
 * picked one is filled in; every other has an edge of its own kind.
 */
function Arcs({ from, weapons, picked }: ArcsProps & { picked: Weapon }) {
  const { x, y } = hexPoint(from.at);
  // The picked one is on top.
  const drawn = [...weapons].sort((a, b) => Number(a === picked) - Number(b === picked));
  return (
    <g clip-path="url(#sea-edge)">
      <g class="arcs" transform={`translate(${x} ${y}) rotate(${degreesOf(from)})`}>
        {drawn.map((by) => (
          <g key={by} data-weapon={by} data-picked={by === picked}>
            <path d={by === "chaser" ? ARCS[by].bow : ARCS[by].sides} class="sides" />
            {by === "muskets" && <path d={ARCS[by].ends} class="ends" />}
          </g>
        ))}
      </g>
    </g>
  );
}

/** Which arc is which, written just inside the far edge of each. One kind needs no telling apart. */
function ArcNames({ from, weapons }: ArcsProps) {
  if (weapons.length === 1) return null;
  return weapons.map((by) => {
    const ways = by === "chaser" ? [0] : [90, -90];
    const spots = ways.flatMap(
      (way) =>
        wordSpot(from.at, degreesOf(from) + way, WEAPONS[by].range - 0.3, FIELD.radius) ?? [],
    );
    // The side with more of the map to it.
    const spot = spots.sort((a, b) => Math.hypot(a.x, a.y) - Math.hypot(b.x, b.y))[0];
    return (
      spot && (
        <text key={by} class="arc-name" data-weapon={by} x={spot.x} y={spot.y}>
          {BATTLE.arm[by]}
        </text>
      )
    );
  });
}

function Label({ at, side, text }: { at: Hex; side: Side; text: string }) {
  return (
    <text class="label" data-side={side} style={{ transform: glideTo(at) }} y="0.45" dy="0.94em">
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
  const flash = flashOf(scene, note);
  if (!note || !flash) return null;
  const over = hexPoint((scene.fighters[flash.over] as Shown).at);
  const shot = note.what === "fired" ? note : null;
  const gun = shot && hexPoint((scene.fighters[shot.who] as Shown).at);
  return (
    <g key={scene.log.length} class="shots">
      {shot &&
        gun &&
        shotLines(gun, over, shot.shots, shot.hits).map(({ from, to, hit }, i) => (
          <line key={i} x1={from.x} y1={from.y} x2={to.x} y2={to.y} data-hit={hit} />
        ))}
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
