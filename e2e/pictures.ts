import type { Page } from "@playwright/test";
import { VIEW } from "../src/content/view";
import type { Game } from "../src/sim/game";
import type { Vec } from "../src/sim/geometry";

/** How long one picture may take, at twice the pixels on a busy machine. */
const SHOT = 20_000;

/** Zoom in so many steps, or out for fewer than none, and say what the zoom is then. */
export async function zoom(page: Page, from: number, steps: number): Promise<number> {
  for (let i = 0; i < Math.abs(steps); i++)
    await page.keyboard.press(steps > 0 ? "Equal" : "Minus");
  await page.waitForTimeout(150);
  return from * VIEW.step ** steps;
}

/**
 * A picture of the chart and nothing else, as far as `reach` from somewhere on it, into `shots/`.
 * The view has to be following the ship.
 */
export async function picture(
  page: Page,
  name: string,
  game: Game,
  at: Vec,
  reach: number,
  zoom: number,
): Promise<void> {
  await page.addStyleTag({ content: ".hud { visibility: hidden !important; }" });
  const { width, height } = page.viewportSize() ?? { width: 1280, height: 800 };
  const half = reach * zoom;
  const x = Math.max(0, width / 2 + (at.x - game.ship.x) * zoom - half);
  const y = Math.max(0, height / 2 + (at.y - game.ship.y) * zoom - half);
  const clip = {
    x,
    y,
    width: Math.min(width - x, half * 2),
    height: Math.min(height - y, half * 2),
  };
  await page.screenshot({ path: `shots/${name}.png`, clip, timeout: SHOT });
}
