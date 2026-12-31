import { expect, it } from "vitest";
import { lettersTo, mindedBy, reportOn } from "../../src/app/powers";
import { VIEW } from "../../src/content/powers";
import { dismay, launchAt, please, sway } from "../../src/sim/dealings";
import { newGame, obey, step } from "../../src/sim/game";
import { powerOf } from "../../src/sim/powers";
import { landOf } from "../../src/sim/regions";
import { parseSave, writeSave } from "../../src/sim/save";
import { agreed, foes, neighbours, passTime, SLOW } from "../helpers/dealings";
import { addBoat } from "../helpers/fight";
import { anchorBy, gameAt } from "../helpers/game";

it("keeps strangers out of opinions, letters, envoys, attacks and wars", () => {
  const game = neighbours();
  const power = powerOf(game, "bureau");
  agreed(game, power.id, { kind: "unaware" });
  foes(game, "bureau", "salvage");
  expect(reportOn(game, power.id, [])).toMatchObject({
    terms: "Unaware",
    thinks: "",
    reasons: [],
    crowd: null,
  });
  expect(lettersTo(game, power.id)).toEqual([]);
  expect(mindedBy(game, "salvage")).toBeNull();
  expect(obey(game, { type: "propose", to: power.id, what: "peace" })).toMatchObject([
    { type: "refused" },
  ]);
  power.view = -80;
  please(game, "salvage", 5);
  dismay(game, 6);
  sway(game, power.id, 2);
  const [island] = game.holdings;
  if (!island) throw new Error("needs a holding");
  expect(launchAt(game, power.id, island, 10)).toEqual([]);
  expect(passTime(game, 20)).not.toContainEqual(expect.objectContaining({ power: power.id }));
  expect(power).toMatchObject({ view: -80, wants: null, terms: { kind: "unaware" } });
});

it("signs a peace treaty only after making contact, and remembers it", () => {
  const game = newGame("views");
  const to = "salvage";
  const power = powerOf(game, to);
  expect(power.terms.kind).toBe("unaware");
  obey(game, { type: "introduce", to });
  expect(power.terms.kind).toBe("neutral");
  expect(lettersTo(game, to)).toContainEqual(expect.objectContaining({ what: "peace", can: true }));
  expect(obey(game, { type: "propose", to, what: "peace" })).toContainEqual({
    type: "terms",
    power: to,
    kind: "peace",
    by: "you",
  });
  expect(powerOf(parseSave(writeSave(game)), to).terms.kind).toBe("peace");
  expect(obey(game, { type: "introduce", to })).toMatchObject([{ type: "refused" }]);
  expect(power.terms.kind).toBe("peace");
});

it("opens relations at a held coast and never resets them on return", () => {
  const game = newGame("views");
  const power = powerOf(game, "bureau");
  if (power.seat === null) throw new Error("missing seat");
  anchorBy(game, landOf(game, power.seat));
  game.tick = SLOW - 1;
  step(game, []);
  expect(power.terms.kind).toBe("neutral");
  expect(power.view).toBe(VIEW.starts.bureau);
  obey(game, { type: "declare", on: power.id });
  game.tick += SLOW - 1;
  step(game, []);
  expect(power.terms.kind).toBe("war");
});

it("meets only the flag that actually answers a hail", () => {
  const game = gameAt({ x: 0, y: 0 }, 0, "views");
  const boat = addBoat(game, "trader", { x: game.ship.x + 10000 }, { flag: "salvage" });
  const command = { type: "hail", boat: boat.id } as const;
  expect(obey(game, command)).toMatchObject([{ type: "refused" }]);
  expect(powerOf(game, "salvage").terms.kind).toBe("unaware");
  boat.ship.x = game.ship.x;
  expect(obey(game, command)).toEqual([]);
  expect(powerOf(game, "salvage").terms.kind).toBe("neutral");
  expect(powerOf(game, "bureau").terms.kind).toBe("unaware");
});
