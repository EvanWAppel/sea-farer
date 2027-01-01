import { useState } from "preact/hooks";
import { ARRIVAL, CLARA } from "../../content/arcadia";
import type { Gender } from "../../content/gender";
import { TITLE } from "../../content/text";
import { PLAYER_NAME_LENGTH } from "../../content/tuning";
import { GenderChoice } from "../GenderChoice";
import { Modal } from "../Modal";
import { ignoreRepeats } from "../settle";
import { Exchange, Turn } from "../Welcome";

interface Props {
  onClose: () => void;
  onAnswer: (name: string, gender: Gender, lessons: boolean) => void;
}

/** Until Clara has an answer there is no running clock or save to leave behind. */
export function Landing({ onClose, onAnswer }: Props) {
  const [name, setName] = useState("");
  const [gender, setGender] = useState<Gender | null>(null);
  const [ashore, land] = useState(false);
  const player = name.trim();
  if (!ashore || !gender)
    return (
      <Modal class="naming" label={TITLE.start} onClose={onClose}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (player && gender) land(true);
          }}
        >
          <label>
            {ARRIVAL.name}
            <input
              data-first
              type="text"
              required
              maxLength={PLAYER_NAME_LENGTH}
              value={name}
              onInput={(e) => setName(e.currentTarget.value)}
            />
          </label>
          <small>{ARRIVAL.hint}</small>
          <GenderChoice gender={gender} onPick={setGender} />
          <div class="also">
            <button type="submit" class="primary" aria-disabled={!player || !gender}>
              {ARRIVAL.land}
            </button>
            <button type="button" onClick={onClose}>
              {ARRIVAL.cancel}
            </button>
          </div>
        </form>
      </Modal>
    );

  return (
    <Modal key="beach" class="beach" label={ARRIVAL.beach} onClose={onClose}>
      <Exchange person={CLARA} mood="neutral">
        <Turn speaker={CLARA.name} previous={undefined}>
          <div class="beach-words">
            <h2 tabIndex={-1} data-first>
              {ARRIVAL.beach}
            </h2>
            <div>
              <h3>{player}</h3>
              <p>“{ARRIVAL.claim(player)}”</p>
            </div>
            <div>
              <h3>{CLARA.name}</h3>
              <p>“{CLARA.reply}”</p>
            </div>
          </div>
        </Turn>
        <div class="responses" onKeyDownCapture={ignoreRepeats}>
          <div class="answers">
            <button type="button" class="primary" onClick={() => onAnswer(player, gender, true)}>
              {ARRIVAL.yes}
            </button>
            <button type="button" onClick={() => onAnswer(player, gender, false)}>
              {ARRIVAL.no}
            </button>
          </div>
          <small>{ARRIVAL.help}</small>
        </div>
      </Exchange>
    </Modal>
  );
}
