import { empireLine } from "../../app/empire";
import { EMPIRE } from "../../content/empire-words";
import type { Game } from "../../sim/game";

/** On the HUD: how many islands you hold, and the worst trouble on any. Nothing with none held. */
export function EmpireLine({ game, onOpen }: { game: Game; onOpen: () => void }) {
  const line = empireLine(game);
  if (!line) return null;
  return (
    <button type="button" class="empire-line" data-testid="empire" onClick={onOpen}>
      <strong>{line.count}</strong>
      <span class={line.bad ? "alarm" : ""}>{line.worst ?? EMPIRE.allWell}</span>
    </button>
  );
}
