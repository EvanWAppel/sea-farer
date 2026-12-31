import type { Spot } from "../../content/lessons";

/** Where on the page each thing a lesson can be about is. The first of these that is there. */
const SPOTS: Record<Spot, readonly string[]> = {
  helm: [".helm"],
  shore: [".here .card.brief", ".here .card.site:last-child"],
  place: [".here .card.site:last-child"],
  boat: [".here .card.boat"],
  edge: [".here .card.edge"],
  hub: [".here .card.hub"],
  hull: [".card.flotilla [data-spot=hull]"],
  crew: [".card.flotilla [data-spot=crew]"],
  food: [".card.flotilla [data-testid=food]"],
  gauge: [".card.flotilla [data-spot=gauge]"],
  hold: [".card.flotilla [data-spot=hold]"],
  class: [".card.flotilla [data-testid=class]"],
  clock: [".hud nav.card"],
  chart: ["[data-spot=chart]", "[data-spot=menu]"],
  drawn: [".legend [data-spot=drawn]", "[data-spot=chart]", "[data-spot=menu]"],
  region: [".helm .position"],
  level: ["[data-testid=player-level]"],
  empire: ["[data-testid=empire]"],
  powers: ["[data-spot=powers]", "[data-spot=menu]"],
  envoy: [".envoy", "[data-spot=powers]", "[data-spot=menu]"],
  captains: ["[data-spot=captains]", "[data-spot=menu]"],
  steps: [".orders .steps"],
  acts: [".orders .acts"],
};

const find = (spot: Spot): Element | null => {
  for (const where of SPOTS[spot]) {
    const found = document.querySelector(where);
    if (found) return found;
  }
  return null;
};

/** Mark what a lesson is about, and nothing else. What was marked may have been drawn again since. */
export function pointAt(spot: Spot | null): Element | null {
  const at = spot && find(spot);
  for (const old of document.querySelectorAll("[data-pointed]"))
    if (old !== at) old.removeAttribute("data-pointed");
  if (!at || at.hasAttribute("data-pointed")) return at;
  at.setAttribute("data-pointed", "");
  // The key to the chart can be longer than it has room for. `scrollIntoView` would move the page too.
  const box = at.closest(".legend");
  if (box)
    box.scrollTop += at.getBoundingClientRect().bottom - box.getBoundingClientRect().bottom + 8;
  return at;
}
