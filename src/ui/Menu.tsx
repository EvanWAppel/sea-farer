import type { ComponentChildren } from "preact";
import { type Slot, TEST_PLACE } from "../app/storage";
import { TOGETHER } from "../content/company-words";
import { BATTLE } from "../content/fight-words";
import { HELM_WORDS as W } from "../content/helm";
import { AT_WORKS } from "../content/hub-words";
import { HELP } from "../content/lessons";
import { PLACE } from "../content/place-words";
import { SETTINGS } from "../content/settings-words";
import { TEST_WORDS } from "../content/test-games";
import { HUD, MENU_KEYS, TITLE } from "../content/text";
import { PLACES } from "../content/tuning";
import { VERSION } from "../content/version";
import { useKeys } from "./keys";
import { Modal } from "./Modal";
import { Press } from "./Press";
import "./menu.css";

interface Props {
  children?: ComponentChildren;
  name: string;
  /** Where the game is kept, if it is. */
  place: Slot | null;
  /** The button that raises the player a level, which only a test game has. */
  levelUp: { says: string; can: boolean } | null;
  onLevelUp: () => void;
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
    place,
    levelUp,
    onLevelUp,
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
  const { shown } = useKeys(fighting ? "fight" : "sea");
  const inFight = [
    ...BATTLE.keys,
    ...(company ? TOGETHER.keys : []),
    ...(machine ? [AT_WORKS.key] : []),
  ];
  // The same everywhere.
  const groups = fighting
    ? [{ title: "", keys: [...inFight, SETTINGS.sound.key] }]
    : MENU_KEYS.map(({ title, keys }, i) => ({
        title,
        keys: i === 0 ? [...keys, SETTINGS.sound.key] : keys,
      }));
  return (
    <Modal label={HUD.menu} class="menu" onClose={onClose}>
      <header>
        <div>
          <h2>{name}</h2>
          {place !== null && (
            <p class="kept">{place === TEST_PLACE ? TEST_WORDS.kept : PLACE.of(place, PLACES)}</p>
          )}
          {problem && <p role="alert">{problem}</p>}
        </div>
        <button type="button" class="primary" data-first onClick={onClose}>
          {fighting ? BATTLE.resume : HUD.resume}
        </button>
      </header>
      <div class="menu-page">
        <div class="menu-actions">
          {props.children}
          <section>
            <h3>{W.game}</h3>
            <div class="game-options">
              <button type="button" onClick={onSettings}>
                {SETTINGS.title}
              </button>
              <button type="button" onClick={onHelp}>
                {HELP.title}
              </button>
              <button type="button" onClick={onExport}>
                {HUD.save}
              </button>
              {levelUp && (
                <Press can={levelUp.can} onPress={onLevelUp}>
                  {levelUp.says}
                </Press>
              )}
              <button type="button" onClick={onLeave}>
                {problem ? HUD.abandon : HUD.quit}
              </button>
            </div>
          </section>
          <p class="version">{TITLE.version(VERSION)}</p>
        </div>
        <section class="menu-keys">
          <h3>{SETTINGS.keys.title}</h3>
          {groups.map(({ title, keys }) => (
            <div key={title}>
              {title && <h4>{title}</h4>}
              <dl>
                {keys.map(([key, does]) => (
                  <div key={key}>
                    <dt>
                      <kbd>{shown(key)}</kbd>
                    </dt>
                    <dd>{does}</dd>
                  </div>
                ))}
              </dl>
            </div>
          ))}
        </section>
      </div>
    </Modal>
  );
}
