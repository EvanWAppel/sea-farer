import type { RefObject } from "preact";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "preact/hooks";
import { happened } from "../../app/log";
import {
  type Arm,
  armsFor,
  hintFor,
  lookAround,
  nextFacing,
  nextPlace,
  type Order,
  ordersFor,
  type Plan,
  placesIn,
  planLines,
  reachNow,
  targetOf,
  wayBy,
  weaponsOf,
} from "../../app/orders";
import type { Scene, Shown } from "../../app/replay";
import type { Session } from "../../app/session";
import { listed, listGoods } from "../../app/words";
import { BATTLE } from "../../content/fight-words";
import type { Reach } from "../../sim/battle";
import type { BattleAct, Command, Weapon } from "../../sim/state";
import { effectsOf } from "../../sim/trades";
import type { KeyTaker } from "../Sea";
import "./battle.css";
import { Field } from "./Field";
import { FighterCard } from "./FighterCard";
import { Log } from "./Log";
import { Orders, STEPS } from "./Orders";
import { Spoils } from "./Spoils";
import { Flow, Weather } from "./Weather";

/** How long each thing the other side does stays up before the next. */
const PACE_MS = 520;
/** A click or key this soon after their turn starts was meant for whatever started it, */
const SKIP_MS = 300;
/** and one this soon after it ends, or a fight begins, was meant for what came before. */
const SETTLE_MS = 400;
/** A moment to see them give up before being asked what to do about it. */
const SURRENDER_MS = 900;

const ARROWS = {
  ArrowLeft: "left",
  ArrowRight: "right",
  ArrowUp: "up",
  ArrowDown: "down",
} as const;

interface Props {
  session: Session;
  scene: Scene;
  /** Where to leave this screen's keys for whoever listens to the keyboard. */
  keys: RefObject<KeyTaker | null>;
  /** Whether the menu is over it, which stops the playback. */
  covered: boolean;
  /** Why the game isn't being saved, if it isn't. */
  problem: string | null;
  order: (command: Command) => void;
  refresh: () => void;
  onMenu: () => void;
}

export function Battle(props: Props) {
  const { session, scene, keys, covered, problem, order, refresh, onMenu } = props;
  const { game } = session;
  const playing = session.pending.length > 0;
  const live = !playing && session.ended === null && scene.stage === "fight";
  const map = useRef<HTMLDivElement>(null);
  const [plan, setPlan] = useState<Plan | null>(null);

  const reach = useMemo(() => (live ? reachNow(game) : []), [scene, live]);
  const places = useMemo(() => placesIn(reach), [reach]);
  // While it isn't the player's turn, the last orders stay up, greyed out.
  const last = useRef<{ orders: Order[]; arms: Arm[] }>({ orders: [], arms: [] });
  // What was picked to fire stays picked for the whole fight. Until then it is the first thing aboard.
  const [choice, setChoice] = useState<Weapon | null>(null);
  const picked = choice ?? weaponsOf(scene.fighters[0] as Shown)[0] ?? "muskets";
  const waiting = last.current.orders.length === 0 && game.battle?.stage === "fight";
  if (live || waiting)
    last.current = { orders: ordersFor(game, scene, picked), arms: armsFor(game, scene) };
  const { orders, arms } = last.current;

  /** When their turn last began or ended, or the whole fight did. */
  const changed = useRef(0);
  useLayoutEffect(() => {
    changed.current = performance.now();
  }, [playing, session.ended]);
  const isSoon = (ms: number) => performance.now() - changed.current < ms;

  // However it is given: a key or a click this soon was meant for what came before.
  const act = (what: BattleAct) => {
    if (isSoon(SETTLE_MS)) return;
    setPlan(null);
    order({ type: "battle", act: what });
  };
  const sail = (way: Reach) => {
    if (way.path.length === 0) setPlan(null);
    else act({ do: "sail", path: way.path });
  };
  const end = () => act({ do: "end" });
  const skip = () => {
    if (isSoon(SKIP_MS)) return;
    session.showRest();
    refresh();
  };

  useEffect(() => {
    if (!playing || covered) return;
    const id = setTimeout(() => {
      session.showNext();
      // A new round is a heading, not something to wait for.
      if (session.pending[0]?.what === "round") session.showNext();
      refresh();
    }, PACE_MS);
    return () => clearTimeout(id);
  }, [session.pending.length, covered]);

  const leave = () => {
    session.leaveFight();
    refresh();
  };

  // Once something is done it can't be done again, and the button for it would swallow the Space that
  // is said to end the turn. The map has nothing to say to Space.
  useLayoutEffect(() => {
    if (live && document.activeElement?.matches('.orders [aria-disabled="true"]'))
      map.current?.focus();
  }, [scene, live]);

  const beaten = scene.stage === "spoils" && !playing;
  const [deciding, setDeciding] = useState(beaten);
  useEffect(() => {
    if (!beaten) return;
    const id = setTimeout(() => setDeciding(true), SURRENDER_MS);
    return () => clearTimeout(id);
  }, [beaten]);

  /** Think about the next hex over, starting from wherever the ship or the last thought is. */
  const look = (way: "left" | "right" | "up" | "down") => {
    const from = plan?.place.at ?? (scene.fighters[0] as Shown).at;
    const place = nextPlace(places, from, way);
    const best = place?.ways[0];
    map.current?.focus();
    if (place && best) setPlan({ place, way: best, pinned: false });
  };
  const settle = (chosen: Plan) => {
    if (chosen.pinned || chosen.place.ways.length === 1) sail(chosen.way);
    else setPlan({ ...chosen, pinned: true });
  };

  const take: KeyTaker = (e) => {
    const presses = e.code === "Space" || e.code === "Enter";
    if (playing) {
      if (e.code === "Escape") return false;
      if (!e.repeat) skip();
      return true;
    }
    // Still holding it down, or still hurrying them along.
    if (presses && (e.repeat || isSoon(SETTLE_MS))) return true;
    if (session.ended !== null) {
      if (e.code !== "Escape" || e.repeat) return false;
      leave();
      return true;
    }
    // There is no getting out of deciding, and the browser would close the dialog.
    if (beaten && deciding) return e.code === "Escape";
    if (!live) return false;
    if (presses && document.activeElement?.matches("button")) return false;
    if (e.code in ARROWS) {
      const way = ARROWS[e.code as keyof typeof ARROWS];
      if (plan?.pinned && (way === "left" || way === "right")) spin(plan, way === "left" ? -1 : 1);
      else look(way);
      return true;
    }
    if (e.repeat) return false;
    if (e.code === "Escape" && plan) {
      setPlan(null);
      return true;
    }
    if (plan && (e.code === "Enter" || (e.code === "Space" && plan.pinned))) {
      settle(plan);
      return true;
    }
    if (e.code === "Space") {
      end();
      return true;
    }
    const step = STEPS.find((s) => s.code === e.code);
    if (step) {
      if (plan?.pinned && step.step !== "ahead") spin(plan, step.step === "port" ? -1 : 1);
      else {
        const way = wayBy(reach, step.step);
        if (way) sail(way);
      }
      return true;
    }
    const arm = arms.find((a) => e.code === `Key${a.key}`);
    if (arm) {
      setChoice(arm.by);
      return true;
    }
    const chosen = orders.find((o) => e.code === `Digit${o.key}`);
    if (chosen?.can) act(chosen.act);
    return chosen !== undefined;
  };
  const spin = (from: Plan, by: 1 | -1) =>
    setPlan({ ...from, way: nextFacing(from.place, from.way.facing, by) });
  // Before the first paint, so no key falls between two screens.
  useLayoutEffect(() => {
    keys.current = take;
    return () => {
      keys.current = null;
    };
  });

  // What was said on the way in, and after that whatever has just happened.
  const caption = session.aside === null ? happened(scene) : { side: null, text: session.aside };
  const you = scene.fighters[0] as Shown;
  const them = scene.fighters[targetOf(scene)] as Shown;
  const guns = scene.fighters.some(({ gear }) => gear.includes("guns") || gear.includes("chaser"));
  const says = plan ? planLines(game, scene, plan) : live ? [hintFor(you)] : [];
  // Kept as it was while they move, so that it is read out once a turn and not at every step.
  const around = useRef("");
  if (live || around.current === "") around.current = lookAround(scene);

  // Once the ship is lost, so are the people the last of it was reckoned with.
  const effects = useRef(effectsOf(game));
  if (game.battle) effects.current = effectsOf(game);

  return (
    <main
      class="battle"
      onClickCapture={(e) => {
        // The menu is open to anyone at any time.
        if (!playing || (e.target as Element).closest("header button")) return;
        e.stopPropagation();
        skip();
      }}
    >
      <header>
        <h2>{BATTLE.title(them.name ?? "")}</h2>
        <p data-testid="turn">
          <span>
            {BATTLE.round} {scene.round}
          </span>
          <strong data-side={live ? "you" : "them"}>
            {playing
              ? BATTLE.theirs
              : session.ended !== null || beaten
                ? BATTLE.finished
                : BATTLE.yours}
          </strong>
          {live && (
            <>
              <span data-testid="moves">{BATTLE.moves(you.moves)}</span>
              <span>{you.acted ? BATTLE.acted : BATTLE.ready}</span>
            </>
          )}
          {playing && <em>{BATTLE.skip}</em>}
        </p>
        <button type="button" onClick={onMenu}>
          {BATTLE.menu}
        </button>
      </header>
      <div class="map">
        <Flow class="wind" to={scene.wind.to} />
        {scene.drift && <Flow class="current" to={scene.drift.to} />}
        <p class="unseen" role="status" id="around" data-testid="around">
          {around.current}
        </p>
        <div
          class="water"
          ref={map}
          // biome-ignore lint/a11y/noNoninteractiveTabindex: arrow keys move about the map
          tabIndex={0}
          role="application"
          aria-label={BATTLE.map}
          aria-describedby="around"
        >
          <Field
            scene={scene}
            live={live}
            places={places}
            plan={plan}
            picked={picked}
            onPlan={setPlan}
            onSail={sail}
          />
        </div>
        <Weather wind={scene.wind} drift={scene.drift} />
        <p class="plan" role="status" data-testid="plan">
          {says.map((line) => (
            <span key={line}>{line}</span>
          ))}
        </p>
        {caption && (
          <p class="said" data-side={caption.side} role="status" data-testid="said">
            {caption.text}
          </p>
        )}
      </div>
      <aside>
        {problem && (
          <p class="problem" role="alert">
            {problem}
          </p>
        )}
        <div class="fighters">
          <FighterCard ship={them} />
          <FighterCard ship={you} effects={effects.current} />
        </div>
        {session.ended !== null && !playing ? (
          <section class="over">
            <Ending session={session} sunk={you.out === "sunk"} />
            <button
              type="button"
              class="primary"
              ref={(el) => el?.focus()}
              onClick={() => {
                if (!isSoon(SETTLE_MS)) leave();
              }}
            >
              {BATTLE.onward[session.ended]}
            </button>
          </section>
        ) : beaten ? (
          <p>{BATTLE.beaten}</p>
        ) : (
          <Orders
            orders={orders}
            arms={arms}
            picked={picked}
            reach={reach}
            live={live}
            unused={live ? you.moves : 0}
            onPick={setChoice}
            onOrder={(o) => act(o.act)}
            onSail={sail}
            onEnd={end}
          />
        )}
        {scene.round === 1 && scene.stage === "fight" && session.ended === null && (
          <p class="aim">{guns ? BATTLE.aimGuns : BATTLE.aim}</p>
        )}
        <Log scene={scene} />
      </aside>
      {beaten && deciding && !covered && (
        <Spoils game={game} them={them} missing={session.missing} order={order} />
      )}
    </main>
  );
}

/** How it ended, what came of it, and who isn't there to see it. */
function Ending({ session, sunk }: { session: Session; sunk: boolean }) {
  const { ended, missing, salvaged } = session;
  if (ended === null) throw new Error("it isn't over");
  const names = listed(missing);
  return (
    <div role="status">
      <p>{BATTLE.over[sunk ? "sunk" : ended]}</p>
      {ended === "they-sank" && (
        <p data-testid="salvaged">{BATTLE.salvaged(listGoods(salvaged))}</p>
      )}
      {missing.length > 0 && (
        <p data-testid="missing">
          {ended === "lost" ? BATTLE.gone(names) : BATTLE.missing(names, missing.length)}
        </p>
      )}
    </div>
  );
}
