import { useState } from "preact/hooks";
import { bestLoad, foodFor, gearLeft, wreckageOf } from "../../app/dealing";
import type { Shown } from "../../app/replay";
import { type Sending, sendingOf } from "../../app/ships";
import { whyNot } from "../../app/trial";
import { listed, listGoods } from "../../app/words";
import { BATTLE, SPOILS_WORDS } from "../../content/fight-words";
import { SENDING } from "../../content/fleet-words";
import { GOOD_IDS, type Goods } from "../../content/goods";
import { spoilsRoom } from "../../sim/battle";
import { type Boat, boatById, type Command, type Game, type Spoils as Way } from "../../sim/state";
import { Modal } from "../Modal";
import { Cargo } from "./Cargo";
import { SideBySide } from "./SideBySide";
import "./spoils.css";

const WAYS: readonly Way[] = ["loot", "commandeer", "send", "sink", "release"];

interface Props {
  game: Game;
  them: Shown;
  /** Names of those lost in winning it. */
  missing: readonly string[];
  order: (command: Command) => void;
}

/** Whose cargo there is to move: theirs when looting, and your own when moving into their ship. */
function holdFor(game: Game, boat: Boat, way: Way): Goods | null {
  if (way === "loot") return boat.ship.hold;
  return way === "commandeer" ? game.ship.hold : null;
}

/** The other side has given up. What happens to their ship is up to the player. */
export function Spoils({ game, them, missing, order }: Props) {
  if (them.boat === null) throw new Error("nobody beats their own ship");
  const boat = boatById(game, them.boat);
  const best = (way: Way) => {
    const hold = holdFor(game, boat, way);
    const next = way === "loot" ? game.ship : boat.ship;
    const food = foodFor(game.ship.hands, next.hold);
    return hold ? bestLoad(hold, spoilsRoom(game, way), food) : {};
  };
  const [choose, setChoose] = useState<Way>("loot");
  const [take, setTake] = useState<Partial<Goods>>(() => best("loot"));
  const hold = holdFor(game, boat, choose);
  const room = spoilsRoom(game, choose);
  const sending = sendingOf(game, boat.id);
  const barred = choose === "send" && sending.why !== null;
  const title = SPOILS_WORDS.title(boat.name);

  return (
    <Modal label={title} class="spoils" onClose={() => {}}>
      <header>
        <h2>{title}</h2>
        <p>{SPOILS_WORDS.about}</p>
        {missing.length > 0 && (
          <p data-testid="missing">{BATTLE.missing(listed(missing), missing.length)}</p>
        )}
      </header>
      <fieldset class="ways">
        <legend class="unseen">{title}</legend>
        {WAYS.map((way, i) => {
          const { name, does, costs } = SPOILS_WORDS.choices[way];
          return (
            <label key={way}>
              <input
                type="radio"
                name="spoils"
                data-first={i === 0 || undefined}
                checked={way === choose}
                onChange={() => {
                  setChoose(way);
                  setTake(best(way));
                }}
              />
              <strong>{name}</strong>
              <span class="does">
                {does}
                {way === "sink" && <Floats game={game} boat={boat} />}
              </span>
              <span class="costs">{costs}</span>
            </label>
          );
        })}
      </fieldset>
      <div class="details">
        {(choose === "loot" || choose === "commandeer" || (choose === "send" && !barred)) && (
          <p class="coin">{SPOILS_WORDS.coin(boat.coin)}</p>
        )}
        {choose === "commandeer" && <Move game={game} boat={boat} />}
        {choose === "send" && <Send sending={sending} />}
        {hold && (
          <Cargo
            title={choose === "loot" ? SPOILS_WORDS.take : SPOILS_WORDS.bring}
            empty={choose === "loot" ? SPOILS_WORDS.empty : SPOILS_WORDS.nothing}
            hold={hold}
            room={room}
            take={take}
            best={best(choose)}
            onTake={setTake}
          />
        )}
        <button
          type="button"
          class="primary"
          aria-disabled={barred}
          onClick={() => {
            if (!barred) order({ type: "spoils", choose, take });
          }}
        >
          {SPOILS_WORDS.choices[choose].name}
        </button>
      </div>
    </Modal>
  );
}

/** What comes up from a ship when it goes down, and how much of it there is room for. */
function Floats({ game, boat }: { game: Game; boat: Boat }) {
  const { floats, fits } = wreckageOf(game, boat.ship.kind);
  const all = GOOD_IDS.every((g) => fits[g] === floats[g]);
  return (
    <>
      {SPOILS_WORDS.floats(listGoods(floats))}
      {!all && ` ${SPOILS_WORDS.fits(listGoods(fits))}`}
    </>
  );
}

/** Sending it home: who goes, where to and when they get there, or why it can't be done. */
function Send({ sending }: { sending: Sending }) {
  if (sending.why !== null)
    return (
      <p class="alarm" data-testid="cant-send">
        {whyNot("spoils", sending.why)}
      </p>
    );
  const { hands, left, place, days } = sending;
  return (
    <p data-testid="sending">
      {SENDING.goes(hands, place, days)} {SENDING.leaves(left)}
    </p>
  );
}

/** Moving into their ship: how the two compare, what is in it already, and what stays behind. */
function Move({ game, boat }: { game: Game; boat: Boat }) {
  const aboard = listGoods(boat.ship.hold);
  const left = gearLeft(game.ship, boat.ship);
  return (
    <>
      <SideBySide game={game} theirs={boat.ship} />
      <p>
        <span data-testid="aboard">{aboard ? SPOILS_WORDS.aboard(aboard) : SPOILS_WORDS.bare}</span>
        {left.length > 0 && ` ${SPOILS_WORDS.leaves(listed(left))}`}
      </p>
    </>
  );
}
