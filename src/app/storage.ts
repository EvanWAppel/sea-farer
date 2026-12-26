import type { Game } from "../sim/game";
import { parseSave, writeSave } from "../sim/save";

const KEY = "sea-farer:save";

export function hasSave(): boolean {
  return localStorage.getItem(KEY) !== null;
}

/** The saved game, or null if there is none. Throws SaveError if there is one but it won't open. */
export function loadSave(): Game | null {
  const text = localStorage.getItem(KEY);
  return text === null ? null : parseSave(text);
}

/** Throws if the browser refuses, for example when storage is full or switched off. */
export function storeSave(game: Game): void {
  localStorage.setItem(KEY, writeSave(game));
}

export function downloadSave(game: Game, day: number): void {
  const url = URL.createObjectURL(new Blob([writeSave(game)], { type: "application/json" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `sea-farer-${game.seed.replace(/[^\w-]+/g, "-")}-day-${day}.json`;
  link.click();
  URL.revokeObjectURL(url);
}
