import { useState } from "preact/hooks";
import type { Game } from "../sim/game";
import { Sea } from "./Sea";
import { Title } from "./Title";

export function App() {
  const [game, setGame] = useState<Game | null>(null);
  return game ? <Sea game={game} onLeave={() => setGame(null)} /> : <Title onPlay={setGame} />;
}
