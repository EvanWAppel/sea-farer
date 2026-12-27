import { nameOf, type Offer, offersHere } from "../../app/empire";
import type { Session } from "../../app/session";
import { CLAIMING } from "../../content/empire-words";
import type { Command } from "../../sim/game";
import { Modal } from "../Modal";

interface Props {
  session: Session;
  order: (command: Command) => void;
  onClose: () => void;
}

/** Every way to make the island here yours: what it costs, what it gives and what is in the way. */
export function Claim({ session, order, onClose }: Props) {
  const { game } = session;
  const offers = offersHere(game);
  const [first] = offers;
  if (!first) throw new Error("there is nothing to claim here");
  const title = CLAIMING.title(nameOf(game, first.island));
  const choose = ({ how }: Offer) => {
    // Back at sea first, so that what comes of it is seen there.
    onClose();
    order(how === "force" ? { type: "assault" } : { type: "claim", how });
  };
  return (
    <Modal label={title} class="claim" onClose={onClose}>
      <header>
        <h2>{title}</h2>
        <p>{CLAIMING.about}</p>
        <button type="button" class="primary" data-first onClick={onClose}>
          {CLAIMING.leave} (C)
        </button>
      </header>
      {offers.map((offer) => (
        <Way key={offer.how} offer={offer} onChoose={() => choose(offer)} />
      ))}
    </Modal>
  );
}

function Way({ offer, onChoose }: { offer: Offer; onChoose: () => void }) {
  const { how, name, costs, gives, defenders, bar } = offer;
  return (
    <section class="way" aria-label={name} data-testid={`claim-${how}`}>
      <h3>{CLAIMING.ways[how].title}</h3>
      <dl>
        <dt>{CLAIMING.costs}</dt>
        <dd>{costs}.</dd>
        <dt>{CLAIMING.gives}</dt>
        <dd>{gives}</dd>
        {defenders && (
          <>
            <dt>{CLAIMING.defenders}</dt>
            <dd data-testid="defenders">{defenders}.</dd>
          </>
        )}
        {bar && (
          <>
            <dt class="alarm">{CLAIMING.bar}</dt>
            <dd class="alarm" data-testid="bar">
              {bar}
            </dd>
          </>
        )}
      </dl>
      <button type="button" aria-disabled={bar !== null} onClick={() => bar === null && onChoose()}>
        {name}
      </button>
    </section>
  );
}
