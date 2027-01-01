import { BATTLE } from "../content/fight-words";
import { rules, words as w } from "../content/seas/the-united-words";
import { dist } from "../sim/geometry";
import { diver, hasSub } from "../sim/seas/dive";
import { canDive, target } from "../sim/seas/submarine";
import { Choice } from "./Choice";
import { paper } from "./paper";
import type { Section } from "./port/section";

export function Submarine({ game, order }: Section) {
  if (!hasSub(game)) return null;
  const sub = diver(game);
  const boat = target(game);
  const dive = !sub && canDive(game);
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
            <Choice
              name={boat ? `${w.fire} ${boat.name}` : w.fire}
              can={!!boat}
              says={
                boat
                  ? ""
                  : !sub.air
                    ? w.surface
                    : !sub.loaded
                      ? BATTLE.why.unarmed
                      : BATTLE.why.blocked
              }
              onChoose={() => order({ type: "submarine", action: "fire" })}
            />
            <Choice
              name={w.back}
              can={distance <= rules.reach}
              says={distance > rules.reach ? BATTLE.why.apart : ""}
              onChoose={() => order({ type: "submarine", action: "return" })}
            />
          </div>
        </>
      ) : (
        <Choice
          name={w.dive}
          can={dive}
          says={dive ? "" : w.deepWater}
          onChoose={() => order({ type: "submarine", action: "dive" })}
        />
      )}
    </section>
  );
}
