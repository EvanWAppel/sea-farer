import type { Spot } from "../../content/lessons";

/** Where on the page each thing a lesson can be about is. The first of these that is there. */
const SPOTS: Record<Spot, readonly string[]> = {
  helm: [".helm"],
  shore: [".here .card.brief", ".here .card.site:last-child"],
  place: [".here .card.site:last-child"],
  boat: [".here .card.boat"],
  edge: [".here .card.edge"],
  hub: [".here .card.hub"],
  hull: [".ship [data-testid=hull]"],
  crew: [".ship [data-testid=crew]"],
  food: [".ship [data-testid=food]"],
  gauge: [".ship [data-testid=gauge]"],
  hold: [".ship [data-testid=hold]"],
  class: [".ship [data-testid=class]"],
  clock: [".hud nav.card"],
  chart: ["[data-spot=chart]"],
  drawn: [".legend [data-spot=drawn]", "[data-spot=chart]"],
  region: [".hud header > .card:first-child"],
  level: ["[data-testid=player-level]"],
  empire: ["[data-testid=empire]"],
  powers: ["[data-spot=powers]"],
  envoy: [".envoy", "[data-spot=powers]"],
  captains: ["[data-spot=captains]"],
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
export function pointAt(spot: Spot | null): void {
  const at = spot && find(spot);
  for (const old of document.querySelectorAll("[data-pointed]"))
    if (old !== at) old.removeAttribute("data-pointed");
  if (!at || at.hasAttribute("data-pointed")) return;
  at.setAttribute("data-pointed", "");
  // The key to the chart can be longer than it has room for. `scrollIntoView` would move the page too.
  const box = at.closest(".legend");
  if (box)
    box.scrollTop += at.getBoundingClientRect().bottom - box.getBoundingClientRect().bottom + 8;
}
