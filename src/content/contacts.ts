import * as registry from "./seas";

export { BIRCH, HOME_CONTACTS, LIGNITE, MONUMENT, OLD_MAN } from "./seas/reasonable";
export interface Contact {
  island: string;
  former?: string;
  rock?: { x: number; y: number };
  nick?: string;
  scene?: string;
  name: string;
  portrait: string;
  description: string;
  greeting: string;
  wary?: string;
  warm?: string;
  membership?: "fang" | "bandage";
  opening?: string | undefined;
  line?: string;
  accepted?: string;
}

export const CONTACTS: readonly Contact[] = Object.values(registry).flatMap(
  (s) => s.contacts ?? [],
);
export const HANDOVER = {
  confirm: "Confirm claim",
  back: "Go back",
  done: "Back aboard",
  pay: "Hand over the supplies and leave a hand here?",
};
