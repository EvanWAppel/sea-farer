import { useState } from "preact/hooks";
import { fleetOnly, hasHarvest, parkHarvest } from "../app/edition";
import { Keeper, type Slot } from "../app/storage";
import { restartTest } from "../app/testing";
import { BUILDS } from "../content/version";
import type { Game } from "../sim/game";
import { useLooks } from "./looks";
import { Sea } from "./Sea";
import { TestMark } from "./TestMark";
import { Title } from "./Title";

export function App() {
  const [playing, play] = useState<{ game: Game; keeper: Keeper } | null>(null);
  /** Where the game that was just left is kept. */
  const [left, leave] = useState<Slot | null>(null);
  useLooks();
  if (!playing)
    return (
      <Title
        left={left}
        onPlay={(game, place, intent) => {
          const keeper = new Keeper(place, intent);
          if (fleetOnly && (keeper.fromDev || hasHarvest(game))) {
            if (!window.confirm(BUILDS.confirm)) return;
            parkHarvest(game);
          }
          play({ game, keeper });
        }}
      />
    );
  return (
    <>
      <Sea
        key={playing.game.seed}
        {...playing}
        onRestart={() => play({ game: restartTest(playing.game), keeper: playing.keeper })}
        onLeave={() => {
          leave(playing.keeper.place);
          play(null);
        }}
      />
      {playing.game.testing && <TestMark />}
    </>
  );
}
