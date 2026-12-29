import { queueHere } from "../../app/queue";
import { QUEUE_WORDS } from "../../content/levels";
import { PORT } from "../../content/text";
import type { Game } from "../../sim/game";

/**
 * The queue of the place the ship is at, as plainly as it can be said: what is in hand, and what
 * waits behind it. The workshop's own screen takes its place (T-W06).
 */
export function Queue({ game }: { game: Game }) {
  const queue = queueHere(game);
  if (!queue || queue.items.length === 0) return null;
  const waiting = queue.items.filter((item) => item.state === "waiting");
  return (
    <section aria-label={QUEUE_WORDS.title} data-testid="queue">
      {queue.items
        .filter((item) => item.state !== "waiting")
        .map(({ which, name, standing }) => (
          <p key={which} class="job" data-testid="job">
            {PORT.making}: {name}. {standing}
          </p>
        ))}
      {waiting.length > 0 && (
        <>
          <p>
            {QUEUE_WORDS.waiting} ({queue.room}):
          </p>
          <ol data-testid="waiting">
            {waiting.map(({ which, name, standing }) => (
              <li key={which}>{QUEUE_WORDS.waits(name, standing)}</li>
            ))}
          </ol>
        </>
      )}
    </section>
  );
}
