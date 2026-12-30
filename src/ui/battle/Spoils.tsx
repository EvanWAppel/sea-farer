import { useMemo, useState } from "preact/hooks";
import type { Fate } from "../../app/company";
import { bestLoad, foodFor, gearLeft, isLocked, wreckageOf } from "../../app/dealing";
import type { Shown } from "../../app/replay";
import { crewBetween, cutOff, lenderFor, sendingOf } from "../../app/ships";
import { barWords } from "../../app/trial";
import { listed, listGoods } from "../../app/words";
import { TOGETHER } from "../../content/company-words";
import { BATTLE, SPOILS_WORDS } from "../../content/fight-words";
import { SENDING } from "../../content/fleet-words";
import { GOOD_IDS, type Goods } from "../../content/goods";
import { spoilsRoom } from "../../sim/battle";
import type { Ship } from "../../sim/sailing";
import { type Boat, boatById, type Command, type Game, type Spoils as Way } from "../../sim/state";
import { Says } from "../keys";
import { Modal } from "../Modal";
import { Cargo } from "./Cargo";
import { Fates } from "./Fates";
import { SideBySide } from "./SideBySide";
import "./spoils.css";

const WAYS: readonly Way[] = ["loot", "commandeer", "send", "sink", "release"];

interface Props {
  game: Game;
  them: Shown;
  /** Names of those lost in winning it. */
  missing: readonly string[];
  /** What came of the last one, if this isn't the first, and how many there are after it. */
  said: string | null;
  more: number;
  /** What became of everybody, if there were more than two. */
  fates: readonly Fate[];
  /** What was picked up of any that sank. */
  salvaged: Goods;
  order: (command: Command) => void;
}

/** What taking the ship costs the crew, which is green in any that was somebody else's. */
function startsAgain(yours: Ship, theirs: Ship): string {
  const crew = crewBetween(yours, theirs);
  return crew ? SPOILS_WORDS.startsAgain(crew.was.name, crew.is.name) : "";
}

/** Whose cargo there is to move: theirs when looting, and your own when moving into their ship. */
function holdFor(game: Game, boat: Boat, way: Way): Goods | null {
  if (way === "loot") return boat.ship.hold;
  return way === "commandeer" ? game.ship.hold : null;
}

/** The other side has given up. What happens to their ship is up to the player. */
export function Spoils(props: Props) {
  const { game, them, missing, said, more, fates, salvaged, order } = props;
  if (them.boat === null) throw new Error("nobody beats their own ship");
  const boat = boatById(game, them.boat);
  const best = (way: Way) => {
    const hold = holdFor(game, boat, way);
    const next = way === "loot" ? game.ship : boat.ship;
    const food = foodFor(game.ship.hands, next.hold);
    return hold ? bestLoad(hold, spoilsRoom(game, way), food, next) : {};
  };
  const [choose, setChoose] = useState<Way>("loot");
  const [take, setTake] = useState<Partial<Goods>>(() => best("loot"));
  const hold = holdFor(game, boat, choose);
  const room = spoilsRoom(game, choose);
  const bar = barWords(game, { type: "spoils", choose, take });
  const title = SPOILS_WORDS.title(boat.name);
  // Worked out on a copy of the whole game, and nothing changes while this is open.
  const cut = cutOff(game, boat.ship);
  const lender = useMemo(() => lenderFor(game, boat.id), [game, boat.id]);

  return (
    <Modal label={title} class="spoils" onClose={() => {}}>
      <header>
        <h2>{title}</h2>
        {fates.length > 0 && said && (
          <p role="status" data-testid="last">
            <Says text={said} />
          </p>
        )}
        <p>{SPOILS_WORDS.about}</p>
        {missing.length > 0 && (
          <p data-testid="missing">{BATTLE.missing(listed(missing), missing.length)}</p>
        )}
        {more > 0 && <p data-testid="more">{TOGETHER.more(more)}</p>}
        {fates.length > 0 && listGoods(salvaged) && (
          <p data-testid="salvaged">{TOGETHER.salvaged(listGoods(salvaged))}</p>
        )}
        <Fates fates={fates} />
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
                {way === "send" && lender ? TOGETHER.send.does(lender.ship) : does}
                {way === "sink" && <Floats game={game} boat={boat} />}
              </span>
              <span class="costs">
                {way === "commandeer" && cut && `${cut} `}
                {costs}
                {way === "commandeer" && startsAgain(game.ship, boat.ship)}
              </span>
            </label>
          );
        })}
      </fieldset>
      <div class="details">
        {bar && (
          <p class="alarm" role="alert" data-testid={`cant-${choose}`}>
            {bar}
          </p>
        )}
        {!bar && (choose === "loot" || choose === "commandeer" || choose === "send") && (
          <p class="coin">{SPOILS_WORDS.coin(boat.coin)}</p>
        )}
        {choose === "commandeer" && <Move game={game} boat={boat} bar={bar} />}
        {choose === "send" && <Send game={game} boat={boat} lender={lender} />}
        {!bar && hold && (
          <Cargo
            title={choose === "loot" ? SPOILS_WORDS.take : SPOILS_WORDS.bring}
            empty={choose === "loot" ? SPOILS_WORDS.empty : SPOILS_WORDS.nothing}
            hold={hold}
            ship={choose === "loot" ? game.ship : boat.ship}
            room={room}
            take={take}
            best={best(choose)}
            onTake={setTake}
          />
        )}
        <button
          type="button"
          class="primary"
          aria-disabled={bar !== null}
          onClick={() => {
            if (!bar) order({ type: "spoils", choose, take });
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

interface SendProps {
  game: Game;
  boat: Boat;
  /** The captain's ship they come off, if they aren't the player's own. */
  lender: ReturnType<typeof lenderFor>;
}

/** Sending it home, if it can be done: who goes, where to and when they get there. */
function Send({ game, boat, lender }: SendProps) {
  const sending = sendingOf(game, boat.id);
  if (sending.why !== null) return null;
  const { hands, left, place, days } = sending;
  return (
    <p data-testid="sending">
      {SENDING.goes(hands, place, days)}{" "}
      {lender ? TOGETHER.prizeCrew(lender.ship, lender.left) : SENDING.leaves(left)}
    </p>
  );
}

/** Moving into their ship: how the two compare, what is in it already, and what stays behind. */
function Move({ game, boat, bar }: { game: Game; boat: Boat; bar: string | null }) {
  const aboard = listGoods(boat.ship.hold);
  const left = gearLeft(game.ship, boat.ship);
  return (
    <>
      <SideBySide game={game} theirs={boat.ship} bar={bar} />
      <p>
        <span data-testid="aboard">{aboard ? SPOILS_WORDS.aboard(aboard) : SPOILS_WORDS.bare}</span>
        {left.length > 0 && ` ${SPOILS_WORDS.leaves(listed(left))}`}
        {isLocked(game.ship, boat.ship) && ` ${SPOILS_WORDS.locked}`}
      </p>
    </>
  );
}
