import { useState } from "preact/hooks";
import { Keeper, type Place } from "../app/storage";
import type { Game } from "../sim/game";
import { useLooks } from "./looks";
import { Sea } from "./Sea";
import { Title } from "./Title";

export function App() {
  const [playing, play] = useState<{ game: Game; keeper: Keeper } | null>(null);
  /** The place of the game that was just left. */
  const [left, leave] = useState<Place | null>(null);
  useLooks();
  if (!playing)
    return (
      <Title left={left} onPlay={(game, place) => play({ game, keeper: new Keeper(place) })} />
    );
  return (
    <Sea
      {...playing}
      onLeave={() => {
        leave(playing.keeper.place);
        play(null);
      }}
    />
  );
}
