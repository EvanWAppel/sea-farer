import { TOGETHER } from "../content/company-words";
import { BATTLE } from "../content/fight-words";
import { HUD, KEYS } from "../content/text";
import { Modal } from "./Modal";

interface Props {
  name: string;
  /** Why the game isn't being saved, if it isn't. */
  problem: string | null;
  /** Whether it is over a fight, which has keys of its own. */
  fighting: boolean;
  /** Whether that fight has more than two ships in it, and so a few more keys. */
  company: boolean;
  onClose: () => void;
  onExport: () => void;
  onLeave: () => void;
}

export function Menu(props: Props) {
  const { name, problem, fighting, company, onClose, onExport, onLeave } = props;
  const inFight = company ? [...BATTLE.keys, ...TOGETHER.keys] : BATTLE.keys;
  return (
    <Modal label={HUD.menu} class="menu" onClose={onClose}>
      <h2>{name}</h2>
      {problem && <p role="alert">{problem}</p>}
      <dl>
        {(fighting ? inFight : KEYS).map(([key, does]) => [
          <dt key={key}>{key}</dt>,
          <dd key={does}>{does}</dd>,
        ])}
      </dl>
      <button type="button" class="primary" data-first onClick={onClose}>
        {fighting ? BATTLE.resume : HUD.resume}
      </button>
      <button type="button" onClick={onExport}>
        {HUD.save}
      </button>
      <button type="button" onClick={onLeave}>
        {problem ? HUD.abandon : HUD.quit}
      </button>
    </Modal>
  );
}
