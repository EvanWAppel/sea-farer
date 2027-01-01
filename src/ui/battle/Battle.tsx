import type { ComponentChildren, RefObject } from "preact";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "preact/hooks";
import { balanceOf } from "../../app/balance";
import {
  beatenIn,
  calledIn,
  type Fate,
  fatesOf,
  goesWithLast,
  isCompany,
  paceOf,
  ruleIn,
  shipsOf,
} from "../../app/company";
import { happened } from "../../app/log";
import {
  endingFor,
  endSays,
  firstTarget,
  hintFor,
  lookAround,
  nextFacing,
  nextPlace,
  nextTarget,
  type Order,
  ordersFor,
  type Plan,
  placesIn,
  planLines,
  reachNow,
  targetOf,
  targetsFor,
  wayBy,
} from "../../app/orders";
import type { Scene, Shown } from "../../app/replay";
import type { Session } from "../../app/session";
import { listed, listGoods } from "../../app/words";
import { worksIn } from "../../app/works";
import { TOGETHER } from "../../content/company-words";
import { BATTLE, MEETING } from "../../content/fight-words";
import { AT_WORKS } from "../../content/hub-words";
import { labels as pleasure } from "../../content/seas/pleasure";
import type { Reach } from "../../sim/battle";
import { guardHail } from "../../sim/inner";
import { nearest } from "../../sim/seas/pleasure";
import type { BattleAct, Command, Target } from "../../sim/state";
import { effectsOf } from "../../sim/trades";
import { Says } from "../keys";
import type { KeyTaker } from "../Sea";
import "./battle.css";
import { Cards } from "./Cards";
import "./company.css";
import "./machine.css";
import { isScrolling, useScrolls } from "../scrolls";
import { Fates } from "./Fates";
import { Field } from "./Field";
import { FighterCard } from "./FighterCard";
import { Log } from "./Log";
import { WorksState } from "./Machine";
import { Orders, STEPS } from "./Orders";
import { Spoils } from "./Spoils";
import { Flow, Weather } from "./Weather";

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
  /** Whatever the player is being taught, if anything. */
  lesson: ComponentChildren;
}

export function Battle(props: Props) {
  const { session, scene, keys, covered, problem, order, refresh, onMenu } = props;
  const { game } = session;
  const playing = session.pending.length > 0;
  const live = !playing && session.ended === null && scene.stage === "fight";
  const done = !playing && !live;
  const company = isCompany(scene);
  // The ship the orders are for. While others have their turns it is still the last one that was.
  const ordered = useRef(0);
  if (live) ordered.current = scene.turn;
  const who = scene.stage === "spoils" ? 0 : ordered.current;
  const map = useRef<HTMLDivElement>(null);
  const [plan, setPlan] = useState<Plan | null>(null);

  const reach = useMemo(() => (live ? reachNow(game) : []), [scene, live]);
  const places = useMemo(() => placesIn(reach), [reach]);
  // While it isn't the player's turn, the last orders stay up, greyed out.
  const last = useRef<Order[]>([]);
  const lastAimed = useRef<number | null>(null);
  if (live) lastAimed.current = firstTarget(game, scene);
  const aimed =
    scene.stage === "spoils" ? beatenIn(scene).first : (lastAimed.current ?? targetOf(scene, who));

  const waiting = last.current.length === 0 && game.battle?.stage === "fight";
  if (live || waiting) last.current = ordersFor(game, { ...scene, turn: who }, aimed);
  const orders = last.current;
  const targets = targetsFor(scene, aimed);

  /** When their turn last began or ended, or another of the player's ships had one, or the whole fight ended. */
  const changed = useRef(0);
  const decidedOn = scene.stage === "spoils" ? scene.fighters[aimed]?.boat : null;
  useLayoutEffect(() => {
    changed.current = performance.now();
  }, [playing, session.ended, playing ? null : scene.turn, decidedOn]);
  const isSoon = (ms: number) => performance.now() - changed.current < ms;

  /** The captain who was last left to it, or not after all, and when. */
  const lastLeft = useRef({ who: -1, at: Number.NEGATIVE_INFINITY });
  const isJustLeft = () => performance.now() - lastLeft.current.at < SETTLE_MS;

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
  const setChoice = (target: Target) => {
    map.current?.focus();
    act({ do: "aim", target });
  };
  const setAim = (at: number) => act({ do: "aim", at });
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
      while (goesWithLast(scene, session.pending[0])) session.showNext();
      refresh();
    }, paceOf(scene));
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
    const from = plan?.place.at ?? (scene.fighters[who] as Shown).at;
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
    if (presses && (e.repeat || isSoon(SETTLE_MS) || isJustLeft())) return true;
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
      if (isScrolling() && (e.code === "ArrowUp" || e.code === "ArrowDown")) return false;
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
    if (company && e.code === `Key${TOGETHER.next}`) {
      setAim(nextTarget(scene, aimed));
      return true;
    }
    const arm = targets.find((a) => e.code === `Key${a.key}`);
    if (arm) {
      setChoice(arm.target);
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
  const you = scene.fighters[who] as Shown;
  const them = scene.fighters[aimed] as Shown;
  const guns = scene.fighters.some(({ gear }) => gear.includes("guns") || gear.includes("chaser"));
  const says = plan ? planLines(game, scene, plan, aimed) : live ? [hintFor(you)] : [];
  // Kept as it was while they move, so that it is read out once a turn and not at every step.
  const around = useRef("");
  if (live || around.current === "") around.current = lookAround(scene, who, aimed);

  // Once the ship is lost, so are the people the last of it was reckoned with.
  const effects = useRef(effectsOf(game));
  if (game.battle) effects.current = effectsOf(game);

  const balance = balanceOf(scene, effects.current);
  const [announcement, announce] = useState("");
  const announced = useRef(0);
  useEffect(() => {
    if (!live || announced.current === scene.round) return;
    announced.current = scene.round;
    announce(`${BATTLE.round} ${scene.round}. ${balance.words}`);
  }, [live, scene.round]);

  const isLeft = (boat: number) => session.leftAlone.has(boat);
  /** A captain who is waiting to be told is told now, and the others once it is their turn. */
  const leaveAlone = (i: number) => {
    // The second half of a double click would take it back.
    if (lastLeft.current.who === i && isJustLeft()) return;
    lastLeft.current = { who: i, at: performance.now() };
    // Space is said to end the turn, and the button would swallow it.
    map.current?.focus();
    const { boat } = scene.fighters[i] as Shown;
    if (live && i === who) act({ do: "leave-to-them", always: true });
    else if (boat !== null) session.leaveAlone(boat);
    refresh();
  };
  // Whoever it began with, whatever becomes of them.
  const report = useScrolls<HTMLElement>();
  const fighters = useScrolls<HTMLElement>();
  const balanceBox = useScrolls<HTMLElement>();
  const leading = useRef(calledIn(scene, shipsOf(scene, "them")[0] as number));
  const works = worksIn(scene);
  const [turnOf, side] = whoseTurn(scene, playing, live);
  const fates = company ? fatesOf(scene, session.ended !== "lost" && session.ended !== "fled") : [];

  return (
    <main
      class="battle"
      data-company={company || undefined}
      onClickCapture={(e) => {
        // The menu is open to anyone at any time, and a lesson can be put away.
        if (!playing || (e.target as Element).closest("header button, .lesson")) return;
        e.stopPropagation();
        skip();
      }}
    >
      <header>
        <h2>
          {works
            ? AT_WORKS.title
            : company
              ? TOGETHER.title(leading.current)
              : BATTLE.title(them.name ?? "")}
        </h2>
        <p data-testid="turn">
          <span>
            {BATTLE.round} {scene.round}
          </span>
          <strong data-side={side}>{turnOf}</strong>
          {live && (
            <>
              <span data-testid="moves">{BATTLE.moves(you.moves)}</span>
              <span>{you.acted ? BATTLE.acted : BATTLE.ready}</span>
            </>
          )}
          {playing && <em>{BATTLE.skip}</em>}
        </p>
        {live && nearest(game) !== undefined && (
          <button type="button" onClick={() => order({ type: "thanks" })}>
            {pleasure.perk}
          </button>
        )}
        <button type="button" onClick={onMenu}>
          {BATTLE.menu}
        </button>
        <span class="unseen" role="status" aria-atomic="true" data-testid="round-balance">
          {announcement}
        </span>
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
            done={done}
            who={who}
            aimed={aimed}
            places={places}
            plan={plan}
            onPlan={setPlan}
            onSail={sail}
            onAim={setAim}
          />
        </div>
        <Weather wind={scene.wind} drift={scene.drift} />
        {works && <WorksState works={works} />}
        <p class="plan" role="status" data-testid="plan">
          {says.map((line) => (
            <span key={line}>{line}</span>
          ))}
        </p>
        {caption && (
          <p class="said" data-side={caption.side} role="status" data-testid="said">
            <Says text={caption.text} />
          </p>
        )}
      </div>
      <aside>
        <section class="report" ref={report} aria-label={BATTLE.strength}>
          <section
            aria-label={BATTLE.strength}
            ref={balanceBox}
            class="balance"
            data-testid="balance"
          >
            <span>
              {MEETING.them} · {BATTLE.strength} {balance.them.toFixed(1)}{" "}
              <b>{balance.losses.them}</b>
            </span>
            <strong>{balance.words}</strong>
            <span>
              {MEETING.you} · {BATTLE.strength} {balance.you.toFixed(1)} <b>{balance.losses.you}</b>
            </span>
          </section>

          {problem && (
            <p class="problem" role="alert">
              {problem}
            </p>
          )}
          {company ? (
            <Cards
              scene={scene}
              live={live}
              done={done}
              who={who}
              aimed={aimed}
              effects={effects.current}
              isLeft={isLeft}
              onAim={(i) => {
                setAim(i);
                map.current?.focus();
              }}
              onLeave={leaveAlone}
            />
          ) : (
            <section class="fighters" ref={fighters} aria-label={BATTLE.strength}>
              <FighterCard ship={them} />
              <FighterCard ship={you} effects={effects.current} />
            </section>
          )}
          {props.lesson}
          {scene.round === 1 && scene.stage === "fight" && session.ended === null && (
            <p class="aim">
              {game.inner.ram
                ? guardHail(game, game.inner.ram.side)
                : works
                  ? AT_WORKS.rule(works.needs)
                  : company
                    ? ruleIn(scene)
                    : guns
                      ? BATTLE.aimGuns
                      : BATTLE.aim}
            </p>
          )}
        </section>
        {session.ended !== null && !playing ? (
          <section class="over">
            <Ending session={session} sunk={scene.fighters[0]?.out === "sunk"} fates={fates} />
            <button
              type="button"
              class="primary"
              ref={(el) => el?.focus()}
              onClick={() => {
                if (!isSoon(SETTLE_MS)) leave();
              }}
            >
              {
                BATTLE.onward[
                  scene.works && session.ended === "they-sank" ? "tended" : session.ended
                ]
              }
            </button>
          </section>
        ) : beaten ? (
          <p>{BATTLE.beaten}</p>
        ) : (
          <Orders
            orders={orders}
            targets={targets}
            picked={you.target}
            reach={reach}
            live={live}
            title={company ? ordersTitle(you) : null}
            ending={live ? endingFor(scene, orders) : { name: BATTLE.end, says: BATTLE.waiting }}
            unused={live ? endSays(scene, isLeft) : ""}
            onPick={setChoice}
            onOrder={(o) => act(o.act)}
            onSail={sail}
            onEnd={end}
          />
        )}
        <Log scene={scene} />
      </aside>
      {beaten && deciding && !covered && (
        <Spoils
          key={them.boat}
          game={game}
          them={them}
          missing={session.missing}
          said={session.aside}
          fates={fates}
          more={beatenIn(scene).more}
          salvaged={session.salvaged}
          // The last click on one is not an answer about the next.
          order={(command) => {
            if (!isSoon(SETTLE_MS)) order(command);
          }}
        />
      )}
    </main>
  );
}

/** Whose turn it is, in words, and whose side that is. */
function whoseTurn(scene: Scene, playing: boolean, live: boolean): [string, "you" | "them"] {
  const name = calledIn(scene, scene.turn);
  const { side, boat } = scene.fighters[scene.turn] as Shown;
  if (live) return [boat === null ? BATTLE.yours : TOGETHER.yours(name), "you"];
  if (!playing) return [BATTLE.finished, "them"];
  if (!isCompany(scene) || boat === null) return [BATTLE.theirs, "them"];
  return side === "you" ? [TOGETHER.alone(name), "you"] : [TOGETHER.theirs(name), "them"];
}

const ordersTitle = ({ name }: Shown): string =>
  name === null ? TOGETHER.ordersYou : TOGETHER.orders(name);

interface EndingProps {
  session: Session;
  sunk: boolean;
  /** What became of everybody else, if there was anybody else. */
  fates: readonly Fate[];
}

/** How it ended, what came of it, and who isn't there to see it. */
function Ending({ session, sunk, fates }: EndingProps) {
  const { ended, missing, salvaged } = session;
  if (ended === null) throw new Error("it isn't over");
  const names = listed(missing);
  const isWon = ended === "they-sank" && session.scene?.works !== undefined;
  const isMixed =
    ended === "they-sank" &&
    session.scene?.fighters.some((f) => f.side === "them" && f.out === "fled");
  return (
    <div role="status">
      <p>
        {isWon ? AT_WORKS.won : isMixed ? TOGETHER.someSank : BATTLE.over[sunk ? "sunk" : ended]}
      </p>
      {ended === "they-sank" && (
        <p data-testid="salvaged">{BATTLE.salvaged(listGoods(salvaged))}</p>
      )}
      {missing.length > 0 && (
        <p data-testid="missing">
          {ended === "lost" ? BATTLE.gone(names) : BATTLE.missing(names, missing.length)}
        </p>
      )}
      <Fates fates={fates} />
    </div>
  );
}
