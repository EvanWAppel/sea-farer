import { guests, SEA, speak, W, words } from "../../content/seas/over-my-dead-body-words";
import type { Game } from "../state";

type Guest = (typeof guests)[number]["id"];
export function gone(g: Game, id: Guest) {
  const f = g.seas[SEA]?.facts;
  return f?.end === "list" && f[id] === true;
}
export function membership(g: Game, island: string) {
  const f = g.seas[SEA]?.facts;
  if (f?.end !== "wrap" && f?.end !== "nip") return;
  const guest = guests.find((p) => p.island === island && f[`member:${p.id}`]);
  if (!guest) return;
  return {
    mark: guest.id === "elf" ? ("fang" as const) : ("bandage" as const),
    scene:
      "extra" in guest ? guest.extra : guest.id === "quill" ? words.forms : speak(guest, W.guest),
    sons: guest.id === "sons",
  };
}
