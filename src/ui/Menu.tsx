import { HUD, KEYS } from "../content/text";
import { Modal } from "./Modal";

interface Props {
  name: string;
  /** Why the game isn't being saved, if it isn't. */
  problem: string | null;
  onClose: () => void;
  onExport: () => void;
  onLeave: () => void;
}

export function Menu({ name, problem, onClose, onExport, onLeave }: Props) {
  return (
    <Modal label={HUD.menu} class="menu" onClose={onClose}>
      <h2>{name}</h2>
      {problem && <p role="alert">{problem}</p>}
      <dl>{KEYS.map(([key, does]) => [<dt key={key}>{key}</dt>, <dd key={does}>{does}</dd>])}</dl>
      <button type="button" class="primary" data-first onClick={onClose}>
        {HUD.resume}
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
