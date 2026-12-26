import type { Game } from "../sim/game";
import { parseSave, writeSave } from "../sim/save";

const KEY = "sea-farer:save";
const OWNER = "sea-farer:owner";

export function hasSave(): boolean {
  return localStorage.getItem(KEY) !== null;
}

/** The saved game, or null if there is none. Throws SaveError if there is one but it won't open. */
export function loadSave(): Game | null {
  const text = localStorage.getItem(KEY);
  return text === null ? null : parseSave(text);
}

/** Make this tab the one that may save. Returns its proof. */
export function claimSave(): string {
  const owner = String(Math.random());
  localStorage.setItem(OWNER, owner);
  return owner;
}

/**
 * Save, unless another tab has claimed the game since: its progress is newer.
 * Throws if the browser refuses, for example when storage is full or switched off.
 */
export function storeSave(game: Game, owner: string): "saved" | "elsewhere" {
  if (localStorage.getItem(OWNER) !== owner) return "elsewhere";
  localStorage.setItem(KEY, writeSave(game));
  return "saved";
}

export function downloadSave(game: Game, day: number): void {
  const url = URL.createObjectURL(new Blob([writeSave(game)], { type: "application/json" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `sea-farer-${game.seed.replace(/[^\w-]+/g, "-")}-day-${day}.json`;
  link.click();
  URL.revokeObjectURL(url);
}
