import { rules, words as w } from "../content/seas/the-united-words";
import { dist } from "../sim/geometry";
import { diver, hasSub } from "../sim/seas/dive";
import { canDive, target } from "../sim/seas/submarine";
import { paper } from "./paper";
import type { Section } from "./port/section";

export function Submarine({ game, order }: Section) {
  if (!hasSub(game)) return null;
  const sub = diver(game);
  const boat = target(game);
  const distance = sub ? dist(sub, game.ship) : 0;
  return (
    <section class="card envoy" style={paper("where")}>
      {sub ? (
        <>
          <strong>
            {sub.air ? w.air : w.surface} · {Math.ceil(sub.air)}
          </strong>
          <progress max={rules.air} value={sub.air} aria-label={w.air} />
          {distance >= sub.air * rules.speed && <b>{w.turn}</b>}
          <div class="choices">
            <button
              type="button"
              disabled={!boat}
              onClick={() => order({ type: "submarine", action: "fire" })}
            >
              {w.fire} {boat?.name}
            </button>
            <button
              type="button"
              disabled={distance > rules.reach}
              onClick={() => order({ type: "submarine", action: "return" })}
            >
              {w.back}
            </button>
          </div>
        </>
      ) : (
        <button
          type="button"
          disabled={!canDive(game)}
          onClick={() => order({ type: "submarine", action: "dive" })}
        >
          {canDive(game) ? w.dive : w.deepWater}
        </button>
      )}
    </section>
  );
}
