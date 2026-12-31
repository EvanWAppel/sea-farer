import { expect, it } from "vitest";
import { Session } from "../../src/app/session";
import { NOTICE } from "../../src/content/text";
import { pastEdge } from "../helpers/deeps";

it("clears an imminent crossing notice when the skipper turns away or crosses", () => {
  for (const turn of [true, false]) {
    const game = pastEdge(-120);
    const session = new Session(game);
    const warning = NOTICE.deep.ahead("deep", "Skiff");
    const shown = () => session.shown.map((n) => n.text);
    for (let i = 0; i < 100 && !shown().includes(warning); i++) session.frame(40);
    expect(shown()).toContain(warning);
    if (turn) game.ship.heading += Math.PI;
    for (let i = 0; i < 50; i++) session.frame(40);
    expect(shown()).not.toContain(warning);
    if (!turn) expect(shown()).toContain(NOTICE.deep.in("deep", "Skiff"));
  }
});
