import type { RefObject } from "preact";
import { useLayoutEffect, useRef, useState } from "preact/hooks";
import { captainAboard } from "../app/captains";
import { joinersAgainst } from "../app/company";
import { barterRows, looksLike } from "../app/dealing";
import { asPercent } from "../app/orders";
import { flagOf } from "../app/powers";
import type { Session } from "../app/session";
import { openingLine } from "../app/talking";
import { wordsFor } from "../app/words";
import { BOATS, MEETING_WORDS } from "../content/boats";
import { AT_SEA } from "../content/captain-words";
import { BARTER, MEETING } from "../content/fight-words";
import { HULLS } from "../content/hulls";
import { notices } from "../content/seas/kopekiya";
import { REFUSED } from "../content/text";
import { isArmed } from "../sim/battle";
import { isEnemy } from "../sim/boats";
import { capacity, cargoWeight } from "../sim/cargo";
import type { Command } from "../sim/game";
import { demandOdds } from "../sim/meeting";
import { inspection } from "../sim/seas/kopekiya-water";
import { type Boat, boatById, type Game, type Meeting as Met } from "../sim/state";
import { effectsOf } from "../sim/trades";
import { Arms } from "./Arms";
import { Choice } from "./Choice";
import { ShipState } from "./Condition";
import { DealTable } from "./DealTable";
import { Says } from "./keys";
import { Modal } from "./Modal";
import { Sign } from "./powers/Sign";
import type { KeyTaker } from "./Sea";

interface Props {
  session: Session;
  meeting: Met;
  /** Where to leave this dialog's keys for whoever listens to the keyboard. */
  keys: RefObject<KeyTaker | null>;
  order: (command: Command) => void;
  /** Go from here to what a captain of the player's has been told. */
  onCaptain: (id: number) => void;
}

/** Two boats alongside. Time has stopped, and somebody has to say something. */
export function Meeting({ session, meeting, keys, order, onCaptain }: Props) {
  const { game } = session;
  const [trading, setTrading] = useState(false);
  const boat = boatById(game, meeting.boat);
  const { kind, ship } = boat;
  const ours = captainAboard(game, boat);
  const name = ours?.name ?? boat.name;
  const stranger = `${BOATS[kind].name}, ${HULLS[ship.kind].name.toLowerCase()}. ${BOATS[kind].about}`;
  const { toll } = meeting;
  const relay = game.captains.find((c) => c.id === meeting.via);
  const flag = flagOf(game, boat);
  // Nobody fights their own captain, so nobody joins in.
  const would = ours ? { you: null, them: null } : joinersAgainst(game, boat);
  const leave = () => order({ type: "part" });
  const choices = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    // Escape is a step back first, and only then a way out.
    keys.current = (e) => {
      if (!trading || e.code !== "Escape") return false;
      choices.current?.querySelector("button")?.focus();
      if (!e.repeat) setTrading(false);
      return true;
    };
    return () => {
      keys.current = null;
    };
  });

  if (relay)
    return (
      <Modal label={name} class="meeting" onClose={leave}>
        <header>
          <h2>{name}</h2>
          <p>
            {relay.name} · {relay.called}
          </p>
        </header>
        <p>{stranger}</p>
        <p class="said" role="status" data-testid="said">
          <Says text={session.aside ?? openingLine(game)} />
        </p>
        <div class="choices">
          <Choice
            name={MEETING.talk}
            says={meeting.talked ? MEETING.talked : AT_SEA.talkAbout}
            first
            can={!meeting.talked}
            onChoose={() => order({ type: "talk" })}
          />
          <Choice name={MEETING.leave} says={AT_SEA.leaveAbout} hotkey="Esc" onChoose={leave} />
        </div>
      </Modal>
    );
  return (
    <Modal label={name} class="meeting" onClose={leave}>
      <header>
        {/* Hailed out of the blue, a key meant for the boat mustn't land on an answer. */}
        <h2 tabIndex={-1} data-first={meeting.by === "them" || undefined}>
          {name}
        </h2>
        <p>{inspection(game, boat) ? notices.inspector : (ours?.about ?? stranger)}</p>
        {flag && (
          <p class="flag" data-testid="flag">
            <Sign of={flag.id} /> {flag.whose}
          </p>
        )}
      </header>
      <p class="said" role="status" data-testid="said">
        <Says text={session.aside ?? openingLine(game)} />
      </p>
      {toll !== null && (
        <p class="toll">
          {inspection(game, boat) ? notices.fine(toll) : MEETING_WORDS.toll.ask(toll)}
        </p>
      )}
      {trading ? (
        <>
          <Barter game={game} boat={boat} order={order} />
          {(would.them || would.you) && (
            <p>
              {would.them} {would.you}
            </p>
          )}
        </>
      ) : (
        <div class="sides">
          <section aria-label={MEETING.them}>
            <h3>
              {MEETING.them}{" "}
              <em data-testid="looks">{ours ? AT_SEA.looks : looksLike(game, ship)}</em>
            </h3>
            {would.them && <p>{would.them}</p>}
            <ShipState ship={ship} />
            <Arms ship={ship} />
          </section>
          <section aria-label={MEETING.you}>
            <h3>{MEETING.you}</h3>
            {would.you && <p>{would.you}</p>}
            <ShipState ship={game.ship} effects={effectsOf(game)} />
            <Arms ship={game.ship} />
          </section>
        </div>
      )}
      {ours ? (
        <Friendly
          talked={meeting.talked}
          onTalk={() => order({ type: "talk" })}
          onOrders={() => onCaptain(ours.id)}
          onLeave={leave}
        />
      ) : (
        <Choices
          box={choices}
          game={game}
          boat={boat}
          meeting={meeting}
          order={order}
          trading={trading}
          onTrade={() => setTrading(!trading)}
          onLeave={leave}
        />
      )}
    </Modal>
  );
}

interface FriendlyProps {
  talked: boolean;
  onTalk: () => void;
  onOrders: () => void;
  onLeave: () => void;
}

/** What there is to do about somebody who works for the player. None of it is unkind. */
function Friendly({ talked, onTalk, onOrders, onLeave }: FriendlyProps) {
  return (
    <div class="choices">
      <Choice
        name={MEETING.talk}
        says={talked ? MEETING.talked : AT_SEA.talkAbout}
        can={!talked}
        first
        onChoose={onTalk}
      />
      <Choice name={AT_SEA.orders} says={AT_SEA.ordersAbout} onChoose={onOrders} />
      <Choice name={MEETING.leave} says={AT_SEA.leaveAbout} hotkey="Esc" onChoose={onLeave} />
    </div>
  );
}

interface ChoicesProps {
  box: RefObject<HTMLDivElement | null>;
  game: Game;
  boat: Boat;
  meeting: Met;
  order: (command: Command) => void;
  trading: boolean;
  onTrade: () => void;
  onLeave: () => void;
}

function Choices(props: ChoicesProps) {
  const { game, boat, meeting, order, trading } = props;
  const { toll, talked, demanded } = meeting;
  const odds = demandOdds(game);
  const armed = isArmed(game.ship);
  const flag = flagOf(game, boat);
  // Nobody trades with the other side in a war.
  const deals = boat.kind === "trader" && !isEnemy(game, boat);
  const cost = (says: string, comes: string | undefined) => (comes ? `${says}. ${comes}` : says);
  return (
    <div class="choices" ref={props.box}>
      {boat.kind === "trader" && (
        <Choice
          name={trading ? MEETING.stopTrading : MEETING.trade}
          {...(!deals && { says: REFUSED["at-war"] })}
          can={deals}
          primary={!trading}
          {...(trading ? { hotkey: "Esc" } : {})}
          first={deals}
          onChoose={props.onTrade}
        />
      )}
      {toll !== null && (
        <Choice
          name={game.coin < toll ? MEETING.payAll : MEETING.pay(toll)}
          says={game.coin < toll ? MEETING.payAllAbout(game.coin) : MEETING.payAbout(game.coin)}
          first
          onChoose={() => order({ type: "pay-toll" })}
        />
      )}
      {inspection(game, boat) && (
        <Choice name={notices.explain} onChoose={() => order({ type: "talk" })} />
      )}
      {toll === null && (
        <>
          <Choice
            name={MEETING.talk}
            says={talked ? MEETING.talked : MEETING.talkAbout}
            can={!talked}
            first={!deals}
            onChoose={() => order({ type: "talk" })}
          />
          <Choice
            name={MEETING.demand}
            says={
              !armed
                ? MEETING.unarmed
                : demanded
                  ? MEETING.demanded
                  : cost(
                      MEETING.demandOdds(asPercent(odds), wordsFor(odds, MEETING.odds)),
                      flag?.rob,
                    )
            }
            can={armed && !demanded}
            onChoose={() => order({ type: "demand" })}
          />
        </>
      )}
      <Choice
        name={MEETING.attack}
        kind="harm"
        says={armed ? cost(MEETING.attackAbout, flag?.attack) : MEETING.unarmed}
        can={armed}
        onChoose={() => order({ type: "attack" })}
      />
      <Choice
        name={toll === null ? MEETING.leave : MEETING.refuse}
        says={toll === null ? MEETING.leaveAbout : MEETING.refuseAbout}
        {...(toll === null && !trading ? { hotkey: "Esc" } : {})}
        onChoose={props.onLeave}
      />
    </div>
  );
}

function Barter(props: { game: Game; boat: Boat; order: (command: Command) => void }) {
  const { game, boat, order } = props;
  const rows = barterRows(game, boat);
  return (
    <section aria-label={BARTER.title} class="barter">
      <p>
        {BARTER.coin(game.coin, boat.coin)} {BARTER.room(capacity(game) - cargoWeight(game.ship))}
      </p>
      {rows.length === 0 ? (
        <p>{BARTER.nothing}</p>
      ) : (
        <DealTable
          rows={rows}
          words={BARTER}
          onDeal={(way, good, amount) => order({ type: "barter", way, good, amount })}
        />
      )}
    </section>
  );
}
