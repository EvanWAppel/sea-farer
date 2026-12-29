import { bringsOf } from "../../app/harbour";
import { whyNot } from "../../app/trial";
import { HARBOUR_LEVELS, HARBOUR_SCREEN } from "../../content/harbour";
import { QUEUE_WORDS } from "../../content/levels";
import { PORT } from "../../content/text";
import { barToImprove, improving, levelOf, nextLevel } from "../../sim/harbour";
import { daysLeft, inHand } from "../../sim/queue";
import { Press } from "../Press";
import { Needs } from "./Needs";
import { Queue } from "./Queue";
import type { Section } from "./section";

/** What home is now, and the step up to what it could be: what that takes, brings and waits on. */
export function Levels({ game, order }: Section) {
  const level = levelOf(game);
  return (
    <>
      <section aria-label={HARBOUR_SCREEN.title}>
        <h3>{HARBOUR_SCREEN.title}</h3>
        <p class="stands">
          <strong data-testid="level">{level.name}</strong>
          <span>{HARBOUR_SCREEN.levelOf(game.harbour.level, HARBOUR_LEVELS.length)}</span>
        </p>
        <p>{level.about}</p>
      </section>
      <Queue game={game} />
      <section aria-label={HARBOUR_SCREEN.next}>
        <h3>{HARBOUR_SCREEN.next}</h3>
        <Next game={game} order={order} />
      </section>
    </>
  );
}

function Next({ game, order }: Section) {
  const next = nextLevel(game);
  if (!next) return <p data-testid="top-level">{HARBOUR_SCREEN.top}</p>;
  const going = improving(game);
  const working =
    going !== null && inHand({ jobs: game.jobs, benches: levelOf(game).benches }).includes(going);
  const bar = barToImprove(game);
  return (
    <ul class="recipes">
      <li data-testid="improve">
        <div>
          <strong>{next.name}</strong> {!going && <small>{PORT.days(next.days)}</small>}
          <p>{next.about}</p>
          <p>{bringsOf(levelOf(game), next)}</p>
          {!going && <Needs game={game} needs={next.needs} />}
          {/* What it takes shows what is short. Why it can't be begun is said as well. */}
          {bar && bar !== "improving" && <p class="bar-to">{whyNot("improve", bar)}</p>}
        </div>
        {!going ? (
          <Press
            label={`${HARBOUR_SCREEN.improve}: ${next.name}`}
            can={bar === null}
            onPress={() => order({ type: "improve" })}
          >
            {HARBOUR_SCREEN.improve}
          </Press>
        ) : (
          <em data-testid="improving">
            {working ? HARBOUR_SCREEN.underWay(daysLeft(going)) : QUEUE_WORDS.waiting}
          </em>
        )}
      </li>
    </ul>
  );
}
