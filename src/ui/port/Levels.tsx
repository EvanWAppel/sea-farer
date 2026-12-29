import { bringsOf } from "../../app/harbour";
import { whyNot } from "../../app/trial";
import { daysUntil } from "../../app/words";
import { HARBOUR_LEVELS, HARBOUR_SCREEN } from "../../content/harbour";
import { PORT } from "../../content/text";
import { barToImprove, levelOf, nextLevel } from "../../sim/harbour";
import { Press } from "../Press";
import { Needs } from "./Needs";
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
  const { ready } = game.harbour;
  const bar = barToImprove(game);
  return (
    <ul class="recipes">
      <li data-testid="improve">
        <div>
          <strong>{next.name}</strong> {ready === null && <small>{PORT.days(next.days)}</small>}
          <p>{next.about}</p>
          <p>{bringsOf(levelOf(game), next)}</p>
          {ready === null && <Needs game={game} needs={next.needs} />}
          {/* What it takes shows what is short. Why it can't be begun is said as well. */}
          {bar && bar !== "improving" && <p class="bar-to">{whyNot("improve", bar)}</p>}
        </div>
        {ready === null ? (
          <Press
            label={`${HARBOUR_SCREEN.improve}: ${next.name}`}
            can={bar === null}
            onPress={() => order({ type: "improve" })}
          >
            {HARBOUR_SCREEN.improve}
          </Press>
        ) : (
          <em data-testid="improving">{HARBOUR_SCREEN.underWay(daysUntil(game, ready))}</em>
        )}
      </li>
    </ul>
  );
}
