import { useState } from "preact/hooks";
import { moodOn } from "../../app/contact";
import { type Offer, offersHere } from "../../app/empire";
import { officialName } from "../../app/places";
import type { Session } from "../../app/session";
import { CONTACTS, type Contact, HANDOVER } from "../../content/contacts";
import { CLAIMING } from "../../content/empire-words";
import { FORCE } from "../../content/power-words";
import { greetingFor, type Welcome } from "../../content/reception";
import type { Command } from "../../sim/game";
import { holdingOn } from "../../sim/holdings";
import { Key } from "../keys";
import { Modal } from "../Modal";
import { Twice } from "../Twice";
import { Portrait } from "../Welcome";

interface Props {
  session: Session;
  order: (command: Command) => void;
  onClose: () => void;
}

/** Every way to make the island here yours: what it costs, what it gives and what is in the way. */
export function Claim({ session, order, onClose }: Props) {
  const { game } = session;
  const [accepted, setAccepted] = useState<Contact | null>(null);
  if (accepted?.accepted) {
    const title = CLAIMING.title(accepted.island);
    return (
      <Modal key="accepted" class="claim with-contact" label={title} onClose={onClose}>
        <h2>{title}</h2>
        <Conversation mood="warm" contact={accepted} line={accepted.accepted} />
        <button type="button" class="primary" data-first onClick={onClose}>
          {HANDOVER.done}
        </button>
      </Modal>
    );
  }
  const offers = offersHere(game);
  const [first] = offers;
  if (!first) throw new Error("there is nothing to claim here");
  const name = officialName(game, first.island);
  const title = CLAIMING.title(name);
  const contact = CONTACTS.find((c) => c.island === name || c.previous === name);
  const mood = moodOn(game, first.island);
  const choose = ({ how, island }: Offer) => {
    if (contact?.accepted && how === "outpost" && island === first.island) {
      order({ type: "claim", how });
      if (holdingOn(game, island)) setAccepted({ ...contact, island: name });
      return;
    }
    // Back at sea first, so that what comes of it is seen there.
    onClose();
    order(how === "force" ? { type: "assault" } : { type: "claim", how });
  };
  return (
    <Modal label={title} class={contact ? "claim with-contact" : "claim"} onClose={onClose}>
      <header>
        <h2>{title}</h2>
        {!contact && <p>{CLAIMING.about}</p>}
        <button type="button" class="primary" data-first onClick={onClose}>
          {CLAIMING.leave} <Key of="C" />
        </button>
      </header>
      {contact && <Conversation contact={contact} mood={mood} line={contact.greeting} />}
      {offers.map((offer) => (
        <Way
          key={offer.how}
          offer={offer}
          confirm={!!contact?.accepted && offer.how === "outpost" && offer.island === first.island}
          onChoose={() => choose(offer)}
        />
      ))}
    </Modal>
  );
}

function Conversation({ contact, line, mood }: { contact: Contact; line: string; mood: Welcome }) {
  return (
    <div class="conversation">
      <Portrait person={contact} mood={mood} />
      <div>
        {mood !== "neutral" && line === contact.greeting && (
          <p class="scene">{greetingFor(contact.name, mood).line}</p>
        )}
        {contact.scene && <p class="scene">{contact.scene}</p>}
        <h3>{contact.name}</h3>
        <p>“{line}”</p>
      </div>
    </div>
  );
}

function Way({
  offer,
  confirm,
  onChoose,
}: {
  offer: Offer;
  confirm: boolean;
  onChoose: () => void;
}) {
  const { how, name, costs, gives, defenders, company, bar, war } = offer;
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
        {company && (
          <>
            <dt>{CLAIMING.company}</dt>
            <dd>{company}</dd>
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
      <Twice
        name={name}
        about={confirm ? HANDOVER.pay : (war ?? "")}
        keep={confirm ? HANDOVER.back : FORCE.keep}
        sure={confirm ? HANDOVER.confirm : FORCE.sure}
        onSure={onChoose}
      >
        {(ask) => (
          <button
            type="button"
            aria-disabled={bar !== null}
            onClick={() => bar === null && (war || confirm ? ask() : onChoose())}
          >
            {name}
          </button>
        )}
      </Twice>
    </section>
  );
}
