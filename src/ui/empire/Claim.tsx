import type { ComponentChildren } from "preact";
import { useRef, useState } from "preact/hooks";
import { answersFor, contactOn, moodOn } from "../../app/contact";
import { canLand, type Offer, offersHere } from "../../app/empire";
import { officialName } from "../../app/places";
import type { Session } from "../../app/session";
import { CLAIM_WORDS, needsGreetingPage } from "../../content/claiming";
import { type Contact, HANDOVER } from "../../content/contacts";
import { CLAIMING } from "../../content/empire-words";
import { FORCE } from "../../content/power-words";
import { greetingFor, WELCOME, type Welcome } from "../../content/reception";
import { SITE } from "../../content/text";
import { claimCards, compulsory, storyOn } from "../../sim/claiming";
import type { Command } from "../../sim/game";
import { holdingOn, premium } from "../../sim/holdings";
import { written } from "../../sim/sea-memory";
import { islandById } from "../../sim/world";
import { Choice } from "../Choice";
import { narration } from "../inherent-vice";
import { Key } from "../keys";
import { Modal } from "../Modal";
import { ignoreRepeats, useSettle } from "../settle";
import { Twice } from "../Twice";
import { Exchange, GreetingPage, PictureReply, Topics, Turn, WelcomeAshore } from "../Welcome";

interface Props {
  session: Session;
  order: (command: Command) => void;
  onClose: () => void;
  onLand: () => void;
}

/** Every way to make the island here yours: what it costs, what it gives and what is in the way. */
export function Claim({ session, order, onClose, onLand }: Props) {
  const { game } = session;
  const [accepted, setAccepted] = useState<Contact | null>(null);
  const [selected, select] = useState<number>();
  const { settle, ignoreSoon } = useSettle();
  const history = useRef<string | undefined>(undefined);
  if (accepted?.accepted) {
    const title = CLAIMING.title(accepted.island);
    return (
      <Modal key="accepted" class="claim with-contact" label={title} onClose={onClose}>
        <h2>{title}</h2>
        <Conversation
          game={game}
          island={game.world.islands.find((i) => i.name === accepted.island)?.id}
          mood="warm"
          contact={accepted}
          line={accepted.accepted}
        >
          <button type="button" class="primary" data-first onClick={onClose}>
            {HANDOVER.done}
          </button>
        </Conversation>
      </Modal>
    );
  }
  const cards = claimCards(game);
  const { reply } = game.claims;
  const { read } = game.memory;
  const current =
    cards.find((c) =>
      reply
        ? c.island === reply.island && c.step === reply.step
        : c.island === (selected ?? read?.island),
    ) ?? cards[0];
  const turn = current && read?.island === current.island ? read.turn : 0;
  const pastGreeting =
    !!current &&
    read?.island === current.island &&
    game.memory.facts.pastGreeting === current.island;
  const text = current?.card.turns?.[turn] ?? current?.card.text;
  const more = current?.card.turns?.[turn + 1];
  const locked = !!reply || !!current?.card.locked || (!!current && compulsory(current.step));
  const offers = locked ? [] : offersHere(game);
  const [first] = offers;
  if (!first && !current) throw new Error("there is nothing to claim here");
  const local =
    current &&
    typeof current.step === "number" &&
    written(game.world, islandById(game.world, current.host).region)?.localTerms;
  const title = current
    ? local
      ? CLAIMING.title(officialName(game, current.host))
      : officialName(game, current.host)
    : first
      ? CLAIMING.title(officialName(game, first.island))
      : CLAIM_WORDS.pending;
  const said = reply && current?.card.choices[reply.choice];
  const answer = (command: Extract<Command, { type: "respond" }>) => {
    if (compulsory(command.step)) settle();
    history.current = said?.after ?? current?.card.more ?? text;
    order(command);
    if (game.claims.reply) return;
    // Nobody stops to chat beside a burning temple, and the trousers can wait to be asked about.
    const next = claimCards(game).find(
      (c) => c.island === command.island || c.host === first?.island,
    );
    if (
      !next ||
      (next.step === -1 && command.step !== -1 && next.card.deferAfterClaim) ||
      (next.step === "conflict" &&
        command.step !== "conflict" &&
        !current?.card.choices[command.choice]?.act) ||
      (compulsory(command.step) && !compulsory(next.step))
    )
      onClose();
    else {
      if (next.button && next.card.turns && !game.memory.read)
        order({ type: "conversation", scene: "read", island: next.island });
      select(next.island);
    }
  };
  if (reply && said?.picture && !said.after)
    return (
      <PictureReply
        label={title}
        picture={said.picture}
        ignoreSoon={ignoreSoon}
        go={() => answer({ type: "respond", ...reply })}
      />
    );
  const speaker = said?.who ?? current?.card.speaker;
  const host = current && !speaker && !said?.unseen ? contactOn(game, current.host) : null;
  const voice = said?.unseen ? null : (speaker ?? host);
  const mood = current && !speaker && !said?.unseen ? moodOn(game, current.host) : null;
  if (reply && said?.after) {
    const teller = said.who?.name ?? voice?.name ?? title;
    return (
      <Modal key="reply" class="claim with-contact" label={title} locked onClose={onClose}>
        <h2 class="unseen">{title}</h2>
        <section class="way ask" onClickCapture={ignoreSoon} onKeyDownCapture={ignoreRepeats}>
          <Exchange
            picture={said.picture}
            label={teller}
            game={game}
            island={current?.host}
            person={voice}
            mood={mood}
          >
            <header class="speaker">
              <h3>{teller}</h3>
              {mood && <small>{WELCOME[mood]}</small>}
            </header>
            <Turn previous={history.current} speaker={teller}>
              {voice ? (
                <WelcomeAshore
                  named
                  person={{ ...voice, line: said.after, opening: undefined }}
                  mood={mood}
                />
              ) : (
                <p>{narration(said.after ?? "")}</p>
              )}
            </Turn>
            <div class="responses">
              <button
                type="button"
                class="primary"
                data-first
                onClick={() => answer({ type: "respond", ...reply })}
              >
                {CLAIM_WORDS.continue}
              </button>
            </div>
          </Exchange>
        </section>
      </Modal>
    );
  }
  const greet =
    turn === 0 &&
    current &&
    typeof current.step === "number" &&
    !current.card.speaker &&
    (current.step === 0 || selected !== current.island);
  const person = first && contactOn(game, first.island);
  const contact: Contact | null = person && "greeting" in person ? person : null;
  const localGreeting = local && greet && contact && current.host === first?.island;
  const greeting =
    greet && !pastGreeting && host
      ? localGreeting
        ? contact.greeting
        : (host.line ?? greetingFor(host.name, mood ?? "neutral").line)
      : undefined;
  const greetingOnly =
    greeting !== undefined &&
    needsGreetingPage(
      localGreeting ? undefined : host?.opening,
      greeting,
      text,
      current?.card.more,
    );
  const choose = ({ how, island }: Offer) => {
    if (contact?.accepted && how === "outpost" && island === first?.island) {
      if (read) order({ type: "conversation", scene: "close" });
      order({ type: "claim", how });
      if (holdingOn(game, island)) setAccepted(contact);
      return;
    }
    // Back at sea first, so that what comes of it is seen there.
    onClose();
    order(how === "force" ? { type: "assault" } : { type: "claim", how });
  };
  return (
    <Modal
      key={
        current ? `${current.island}-${current.step}-${greetingOnly ? "greeting" : turn}` : "claim"
      }
      label={title}
      {...((current?.card.turns || greetingOnly || pastGreeting) && { describedBy: "request" })}
      locked={locked}
      class={contact || cards.length ? "claim with-contact" : "claim"}
      onClose={onClose}
    >
      <header class={current ? "unseen" : undefined}>
        <h2>{title}</h2>
        {!contact && !current && <p>{CLAIMING.about}</p>}
        {!current && (
          <button type="button" class="primary" data-first onClick={onClose}>
            {CLAIMING.leave} <Key of="C" />
          </button>
        )}
      </header>
      {current && (
        <section
          class="way ask"
          data-pulse={current.step === "altar" || undefined}
          onClickCapture={ignoreSoon}
          onKeyDownCapture={ignoreRepeats}
        >
          <Exchange
            game={game}
            island={current.host}
            person={voice}
            mood={mood}
            label={voice?.name ?? title}
          >
            <header class="speaker">
              <h3>{voice?.name ?? title}</h3>
              {mood && <small>{WELCOME[mood]}</small>}
            </header>
            <Turn previous={history.current} speaker={voice?.name ?? title}>
              <div
                id="request"
                style={
                  current.card.tilt && document.documentElement.dataset.motion === "all"
                    ? { rotate: `${current.card.tilt}deg` }
                    : undefined
                }
              >
                {!turn && !pastGreeting && current.card.scene && (
                  <p class="scene">{narration(current.card.scene ?? "")}</p>
                )}
                {localGreeting ? (
                  <div class="conversation">
                    {!pastGreeting && contact.scene && (
                      <p class="scene">{narration(contact.scene ?? "")}</p>
                    )}
                    {!pastGreeting && <p>“{narration(contact.greeting)}”</p>}
                    {!greetingOnly && <p>{narration(text ?? "")}</p>}
                    {!greetingOnly && current.card.more && (
                      <p>{narration(current.card.more ?? "")}</p>
                    )}
                    <Topics game={game} island={current.host} name={contact.name} />
                  </div>
                ) : voice ? (
                  <WelcomeAshore
                    named
                    person={
                      greet && !pastGreeting
                        ? voice
                        : { ...voice, line: text ?? current.card.text, opening: undefined }
                    }
                    mood={mood}
                  >
                    {greet && !pastGreeting && !greetingOnly && <p>{narration(text ?? "")}</p>}
                    {!greetingOnly && current.card.more && (
                      <p>{narration(current.card.more ?? "")}</p>
                    )}
                  </WelcomeAshore>
                ) : (
                  <>
                    <p>{narration(text ?? "")}</p>
                    {current.card.more && <p>{narration(current.card.more ?? "")}</p>}
                  </>
                )}
              </div>
            </Turn>
            <div class="responses">
              {more && current.card.skip && (
                <Choice kind="quiet" name={current.card.skip} onChoose={onClose} />
              )}
              {greetingOnly || more ? (
                <button
                  type="button"
                  class="primary"
                  data-first
                  onClick={() => {
                    if (greetingOnly) {
                      history.current = greeting;
                      return order({
                        type: "conversation",
                        scene: "request",
                        island: current.island,
                      });
                    }
                    history.current = text;
                    order({
                      type: "conversation",
                      scene: "read",
                      island: current.island,
                      choice: turn + 1,
                    });
                  }}
                >
                  {CLAIM_WORDS.continue}
                </button>
              ) : (
                answersFor(game, current).map(({ command, ...props }, i) => (
                  <Choice
                    key={props.name}
                    answer={i}
                    {...props}
                    {...((!command || current.card.choices[i]?.quiet) && {
                      kind: "quiet" as const,
                    })}
                    first={i === 0}
                    pulse={!!current.button && current.card.choices[i] === current.button}
                    primary={
                      current.step === "altar" ||
                      (!!current.button && current.card.choices[i] === current.button)
                    }
                    onChoose={() => (command ? answer(command) : onClose())}
                  />
                ))
              )}
            </div>
          </Exchange>
        </section>
      )}
      {cards
        .filter((c) => !locked && c !== current)
        .map((c) => (
          <button
            type="button"
            key={c.island}
            onClick={() => {
              history.current = undefined;
              if (read) order({ type: "conversation", scene: "close" });
              if (c.card.turns) order({ type: "conversation", scene: "read", island: c.island });
              select(c.island);
            }}
          >
            {CLAIM_WORDS.other(officialName(game, c.island))}
          </button>
        ))}
      {current && !locked && canLand(game) && (
        <button type="button" onClick={onLand}>
          {SITE.ashore}
        </button>
      )}
      {first &&
        contact &&
        !current &&
        (storyOn(game.world, first.island) ? (
          <GreetingPage
            game={game}
            island={first.island}
            person={contact}
            mood={moodOn(game, first.island)}
          />
        ) : (
          <Conversation
            game={game}
            island={first.island}
            contact={contact}
            mood={moodOn(game, first.island)}
            line={contact.greeting}
          />
        ))}
      {first && current && current.host !== first.island && (
        <h2>{officialName(game, first.island)}</h2>
      )}
      {offers.length > 0 && (
        <div class="claim-ways">
          {offers.map((offer) => (
            <Way
              key={offer.how}
              offer={offer}
              purchase={offer.how === "agreement" && !!premium(game, offer.island)}
              confirm={
                !!contact?.accepted && offer.how === "outpost" && offer.island === first?.island
              }
              onChoose={() => choose(offer)}
            />
          ))}
        </div>
      )}
    </Modal>
  );
}

function Conversation({
  game,
  island,
  contact,
  line,
  mood,
  children,
}: {
  game: Session["game"];
  island: number | undefined;
  contact: Contact;
  line: string;
  mood: Welcome;
  children?: ComponentChildren;
}) {
  return (
    <Exchange game={game} island={island} person={contact} mood={mood}>
      <div class="conversation">
        <header class="speaker">
          <h3>{contact.name}</h3>
          <small>{WELCOME[mood]}</small>
        </header>
        {mood !== "neutral" && line === contact.greeting && (
          <p class="scene">{greetingFor(contact.name, mood).line}</p>
        )}
        {contact.scene && <p class="scene">{narration(contact.scene ?? "")}</p>}
        <p>“{line}”</p>
      </div>
      {children}
    </Exchange>
  );
}

function Way({
  offer,
  purchase,
  confirm,
  onChoose,
}: {
  offer: Offer;
  purchase: boolean;
  confirm: boolean;
  onChoose: () => void;
}) {
  const { how, name, costs, gives, defenders, company, bar, war } = offer;
  return (
    <section class="way" aria-label={name} data-testid={`claim-${how}`}>
      <h3>{purchase ? CLAIM_WORDS.purchase : CLAIMING.ways[how].title}</h3>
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
            data-kind={how === "force" ? "harm" : undefined}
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
