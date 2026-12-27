import { useState } from "preact/hooks";
import { barterRows, looksLike } from "../app/dealing";
import { asPercent } from "../app/orders";
import type { Session } from "../app/session";
import { openingLine } from "../app/talking";
import { wordsFor } from "../app/words";
import { BOATS, MEETING_WORDS } from "../content/boats";
import { BARTER, MEETING } from "../content/fight-words";
import { HULLS } from "../content/hulls";
import { isArmed } from "../sim/battle";
import { capacity, weightOf } from "../sim/cargo";
import type { Command } from "../sim/game";
import { demandOdds } from "../sim/meeting";
import { type Boat, boatById, type Game, type Meeting as Met } from "../sim/state";
import { Choice } from "./Choice";
import { ShipState } from "./Condition";
import { DealTable } from "./DealTable";
import { Modal } from "./Modal";

interface Props {
  session: Session;
  meeting: Met;
  order: (command: Command) => void;
}

/** Two boats alongside. Time has stopped, and somebody has to say something. */
export function Meeting({ session, meeting, order }: Props) {
  const { game } = session;
  const [trading, setTrading] = useState(false);
  const boat = boatById(game, meeting.boat);
  const { name, kind, ship } = boat;
  const { toll } = meeting;
  const leave = () => order({ type: "part" });

  return (
    <Modal label={name} class="meeting" onClose={leave}>
      <header>
        {/* Hailed out of the blue, a key meant for the boat mustn't land on an answer. */}
        <h2 tabIndex={-1} data-first={meeting.by === "them" || undefined}>
          {name}
        </h2>
        <p>
          {BOATS[kind].name}, {HULLS[ship.kind].name.toLowerCase()}. {BOATS[kind].about}
        </p>
      </header>
      <p class="said" role="status" data-testid="said">
        {session.aside ?? openingLine(game)}
      </p>
      {toll !== null && <p class="toll">{MEETING_WORDS.toll.ask(toll)}</p>}
      {trading ? (
        <Barter game={game} boat={boat} order={order} />
      ) : (
        <div class="sides">
          <section aria-label={MEETING.them}>
            <h3>
              {MEETING.them} <em data-testid="looks">{looksLike(game, ship)}</em>
            </h3>
            <ShipState ship={ship} />
          </section>
          <section aria-label={MEETING.you}>
            <h3>{MEETING.you}</h3>
            <ShipState ship={game.ship} />
          </section>
        </div>
      )}
      <Choices
        game={game}
        boat={boat}
        meeting={meeting}
        order={order}
        trading={trading}
        onTrade={() => setTrading(!trading)}
        onLeave={leave}
      />
    </Modal>
  );
}

interface ChoicesProps {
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
  return (
    <div class="choices">
      {boat.kind === "trader" && (
        <Choice
          name={trading ? MEETING.stopTrading : MEETING.trade}
          primary={!trading}
          first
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
      {/* Nobody makes conversation while waiting to be paid. */}
      {toll === null && (
        <>
          <Choice
            name={MEETING.talk}
            says={talked ? MEETING.talked : MEETING.talkAbout}
            can={!talked}
            first={boat.kind !== "trader"}
            onChoose={() => order({ type: "talk" })}
          />
          <Choice
            name={MEETING.demand}
            says={
              !armed
                ? MEETING.unarmed
                : demanded
                  ? MEETING.demanded
                  : MEETING.demandOdds(asPercent(odds), wordsFor(odds, MEETING.odds))
            }
            can={armed && !demanded}
            onChoose={() => order({ type: "demand" })}
          />
        </>
      )}
      <Choice
        name={MEETING.attack}
        says={armed ? MEETING.attackAbout : MEETING.unarmed}
        can={armed}
        onChoose={() => order({ type: "attack" })}
      />
      <Choice
        name={toll === null ? MEETING.leave : MEETING.refuse}
        says={toll === null ? MEETING.leaveAbout : MEETING.refuseAbout}
        {...(toll === null ? { hotkey: "Esc" } : {})}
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
        {BARTER.coin(game.coin, boat.coin)} {BARTER.room(capacity(game) - weightOf(game.ship.hold))}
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
