import { useState } from "preact/hooks";
import { bestLoad, loadWeight } from "../../app/dealing";
import type { Shown } from "../../app/replay";
import { SPOILS_WORDS } from "../../content/fight-words";
import type { Goods } from "../../content/goods";
import { HULLS } from "../../content/hulls";
import { spoilsRoom } from "../../sim/battle";
import type { Ship } from "../../sim/sailing";
import { boatById, type Command, type Game, type Spoils as Way } from "../../sim/state";
import { ShipState } from "../Condition";
import { Modal } from "../Modal";
import { Cargo } from "./Cargo";
import "./spoils.css";

const WAYS: readonly Way[] = ["loot", "commandeer", "sink", "release"];

interface Props {
  game: Game;
  them: Shown;
  order: (command: Command) => void;
}

/** The other side has given up. What happens to their ship is up to the player. */
export function Spoils({ game, them, order }: Props) {
  if (them.boat === null) throw new Error("nobody beats their own ship");
  const boat = boatById(game, them.boat);
  const { hold } = boat.ship;
  const [choose, setChoose] = useState<Way>("loot");
  const carries = choose === "loot" || choose === "commandeer";
  const room = carries ? spoilsRoom(game, choose) : 0;
  const [take, setTake] = useState<Partial<Goods>>(() => bestLoad(hold, room));
  const words = SPOILS_WORDS.choices[choose];

  return (
    <Modal label={SPOILS_WORDS.title(boat.name)} class="spoils" onClose={() => {}}>
      <header>
        <h2>{SPOILS_WORDS.title(boat.name)}</h2>
        <p>{SPOILS_WORDS.about}</p>
      </header>
      <fieldset class="ways">
        <legend class="unseen">{SPOILS_WORDS.title(boat.name)}</legend>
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
                  setTake(
                    bestLoad(hold, way === "sink" || way === "release" ? 0 : spoilsRoom(game, way)),
                  );
                }}
              />
              <strong>{name}</strong>
              <span class="does">{does}</span>
              <span class="costs">{costs}</span>
            </label>
          );
        })}
      </fieldset>
      <div class="details">
        {choose === "loot" && <p class="coin">{SPOILS_WORDS.coin(boat.coin)}</p>}
        {choose === "commandeer" && <SideBySide yours={game.ship} theirs={boat.ship} />}
        {carries && <Cargo hold={hold} room={room} take={take} onTake={setTake} />}
      </div>
      <button
        type="button"
        class="primary"
        disabled={loadWeight(take) > room}
        onClick={() => order({ type: "spoils", choose, take: carries ? take : {} })}
      >
        {words.name}
      </button>
    </Modal>
  );
}

/** The ship you have and the ship you could have, and whether there are hands enough for it. */
function SideBySide({ yours, theirs }: { yours: Ship; theirs: Ship }) {
  const hull = HULLS[theirs.kind];
  return (
    <>
      <div class="sides">
        {[
          { title: SPOILS_WORDS.yours, ship: yours },
          { title: SPOILS_WORDS.theirs, ship: theirs },
        ].map(({ title, ship }) => {
          const { name, speed, hold, minHands, maxHands } = HULLS[ship.kind];
          return (
            <section key={title} aria-label={title}>
              <h3>
                {title} <em>{name}</em>
              </h3>
              <ShipState ship={ship} />
              <dl class="figures">
                <dt>{SPOILS_WORDS.speed}</dt>
                <dd>{(speed / 10).toFixed(1)}</dd>
                <dt>{SPOILS_WORDS.carries}</dt>
                <dd>{hold}</dd>
                <dt>{SPOILS_WORDS.needs}</dt>
                <dd>{SPOILS_WORDS.needsRange(minHands, maxHands)}</dd>
              </dl>
            </section>
          );
        })}
      </div>
      {yours.hands < hull.minHands && (
        <p class="alarm" role="alert">
          {SPOILS_WORDS.short(yours.hands, hull.minHands, hull.name)}
        </p>
      )}
    </>
  );
}
