import { PEOPLE, ROLES, type RoleId } from "../content/crew";
import { DRIVES } from "../content/drives";
import { FITTINGS } from "../content/fittings";
import { FLEET_NOTICE } from "../content/fleet-words";
import { HULLS } from "../content/hulls";
import { UR_SHOP } from "../content/ur-goods";
import { fittingOf } from "../sim/fittings";
import type { Game, GameEvent } from "../sim/state";
import { crewPlace, doingWords, fittingDoes } from "./ships";

/** Things that happen to the player's ships, and to the people on them. */
export type FleetEvent = Extract<
  GameEvent,
  {
    type:
      | "launched"
      | "brought-in"
      | "refitted"
      | "found-gadget"
      | "part-saved"
      | "signed-on"
      | "person-lost"
      | "unpaid";
  }
>;

const jobOf = (role: RoleId) => ROLES[role].name;

/** What there is to say about it. */
export function fleetLine(game: Game, event: FleetEvent): string {
  switch (event.type) {
    case "launched":
    case "brought-in": {
      if (event.type === "launched" && game.called === event.called)
        return UR_SHOP.command(event.called);
      const words = event.type === "launched" ? FLEET_NOTICE.launched : FLEET_NOTICE.broughtIn;
      return words(event.called, HULLS[event.hull].name, crewPlace(game, event.island));
    }
    case "refitted":
      return event.drive === "sail"
        ? FLEET_NOTICE.rigged(event.called)
        : FLEET_NOTICE.refitted(event.called, DRIVES[event.drive].name);
    case "found-gadget": {
      const { ship } = game;
      if (fittingOf(event.gear).part) return FLEET_NOTICE.foundPart(FITTINGS[event.gear].name);
      const does = doingWords(fittingDoes(event.gear, ship.kind));
      return FLEET_NOTICE.found(FITTINGS[event.gear].name, does, ship.gear.includes(event.gear));
    }
    case "part-saved":
      return FLEET_NOTICE.savedPart(FITTINGS[event.gear].name);
    case "signed-on": {
      const person = game.people.find((p) => p.role === event.role);
      if (!person) throw new Error(`no ${event.role} aboard`);
      return FLEET_NOTICE.signedOn(person.name, jobOf(event.role));
    }
    case "person-lost": {
      const { name, role } = event.person;
      return (event.how === "fight" ? FLEET_NOTICE.fell : FLEET_NOTICE.left)(name, jobOf(role));
    }
    case "unpaid":
      return FLEET_NOTICE.unpaid(PEOPLE.patience);
  }
}
