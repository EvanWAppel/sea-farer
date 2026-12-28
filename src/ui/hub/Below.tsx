import { hubReport } from "../../app/hub";
import { CONTEST } from "../../content/hub";
import { BELOW } from "../../content/hub-words";
import type { Command, Game } from "../../sim/game";
import { effectsOf } from "../../sim/trades";
import { Arms } from "../Arms";
import { Choice } from "../Choice";
import { ShipState } from "../Condition";
import { Modal } from "../Modal";

interface Props {
  game: Game;
  order: (command: Command) => void;
  onClose: () => void;
}

/** Before a fight at the hub: who is waiting, and what there is to meet them with. */
export function Below({ game, order, onClose }: Props) {
  const { below, bar } = hubReport(game);
  if (!below) throw new Error("there is nobody down there");
  const { what, who, looks, but, joins } = below;
  return (
    <Modal label={BELOW.title} class="meeting" onClose={onClose}>
      <header>
        <h2>{BELOW.title}</h2>
        <p>{what === "machine" ? BELOW.aboutMachine : BELOW.about}</p>
      </header>
      <div class="sides">
        <section aria-label={BELOW.them}>
          <h3>
            {BELOW.them} <em data-testid="looks">{looks}</em>
          </h3>
          <p data-testid="below-who">{who}</p>
          {but && <p class="below-but">{but}</p>}
        </section>
        <section aria-label={BELOW.you}>
          <h3>{BELOW.you}</h3>
          {joins && <p data-testid="below-joins">{joins}</p>}
          <ShipState ship={game.ship} effects={effectsOf(game)} />
          <Arms ship={game.ship} />
        </section>
      </div>
      <div class="choices">
        <Choice name={BELOW.stay} hotkey="U" first onChoose={onClose} />
        <Choice
          name={BELOW.down}
          says={bar ?? BELOW.fails(CONTEST.reseals)}
          can={bar === null}
          onChoose={() => {
            // Back at sea first, so that the fight has the screen to itself.
            onClose();
            order({ type: "go-down" });
          }}
        />
      </div>
    </Modal>
  );
}
