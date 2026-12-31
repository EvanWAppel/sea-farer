/** Labels and graduations shared by the sea watch and the Escape page. */
export const HELM_WORDS = {
  controls: "Time and menus",
  time: "Ship’s clock",
  navigation: "Navigation",
  commands: "Command",
  game: "Game",
  escape: "Esc",
  paused: "Paused",
  speed: (speed: number) => `${speed}×`,
  scale: (zoom: number) => `${Math.round(zoom * 100)}%`,
  troubled: "Compass disturbed",
  directions: ["N", "E", "S", "W"],
} as const;
