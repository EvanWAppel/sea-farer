import { TOGETHER } from "../content/company-words";
import { BATTLE } from "../content/fight-words";
import { AT_WORKS } from "../content/hub-words";
import { HELP } from "../content/lessons";
import { SETTINGS } from "../content/settings-words";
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
  /** Whether it is the one about the machine, which has one more. */
  machine: boolean;
  onClose: () => void;
  onSettings: () => void;
  onHelp: () => void;
  onExport: () => void;
  onLeave: () => void;
}

export function Menu(props: Props) {
  const {
    name,
    problem,
    fighting,
    company,
    machine,
    onClose,
    onSettings,
    onHelp,
    onExport,
    onLeave,
  } = props;
  const inFight = [
    ...BATTLE.keys,
    ...(company ? TOGETHER.keys : []),
    ...(machine ? [AT_WORKS.key] : []),
  ];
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
      <button type="button" onClick={onSettings}>
        {SETTINGS.title}
      </button>
      <button type="button" onClick={onHelp}>
        {HELP.title}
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
