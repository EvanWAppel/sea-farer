import { PLACE } from "../content/place-words";
import { TEST_BARS, TEST_WORDS as W } from "../content/test-games";
import type { Game } from "../sim/game";
import { testBar } from "../sim/testing";
import { regionAt } from "../sim/world";
import { Press } from "./Press";
import { Twice } from "./Twice";

interface Props {
  game: Game;
  onVisit: (island: number) => void;
  onRestart: () => void;
}

export function TestVoyage({ game, onVisit, onRestart }: Props) {
  const bar = testBar(game);
  if (bar === "not-a-test") return null;
  const sea = regionAt(game.world, game.ship);
  const islands = game.world.islands.filter(
    (i) => i.region === sea.id || (game.memory.quick && i.id === game.home),
  );
  return (
    <section class="test-voyage">
      <h3>{sea.name}</h3>
      <details>
        <summary>{W.visit}</summary>
        {bar && <p id="visit-bar">{TEST_BARS["test-island"][bar]}</p>}
        <div class="test-islands">
          {islands.map(({ id, name }) => (
            <Press
              key={id}
              can={!bar}
              {...(bar && { about: "visit-bar" })}
              onPress={() => onVisit(id)}
            >
              {name}
            </Press>
          ))}
        </div>
      </details>
      <Twice
        name={W.restart}
        about={W.restartAsk(sea.name)}
        keep={PLACE.keep}
        sure={W.restartYes}
        onSure={onRestart}
      />
    </section>
  );
}
