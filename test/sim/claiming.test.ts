import { isValidElement } from "preact";
import { expect, it, vi } from "vitest";
import { answersFor, askAshore, contactOn, moodOn } from "../../src/app/contact";
import { offersHere } from "../../src/app/empire";
import { PURCHASE, type SeaClaims } from "../../src/content/claiming";
import { BIRCH, LIGNITE, MONUMENT } from "../../src/content/contacts";
import { GOODS } from "../../src/content/goods";
import { claimCards, purchasePrice } from "../../src/sim/claiming";
import { watersOf } from "../../src/sim/depths";
import { embark, type Game, obey } from "../../src/sim/game";
import { claimsHere, holdingOn, takeIsland } from "../../src/sim/holdings";
import { parseSave, writeSave } from "../../src/sim/save";
import { forcesOn } from "../../src/sim/stability";
import { ticksIn } from "../../src/sim/state";
import { Portrait } from "../../src/ui/Welcome";
import { anchorBy } from "../helpers/game";
import { CUTTER, END, spoils } from "../helpers/stakes";

vi.mock("../../src/content/claiming", async (original) => ({
  ...(await original<typeof import("../../src/content/claiming")>()),
  SEA_CLAIMS: [
    {
      sea: "The Reasonable Sea",
      problems: [
        {
          island: "Lignite Mountain",
          steps: [
            {
              text: "Take the parcel?",
              choices: [
                {
                  says: "Collect",
                  costs: { coin: 12, goods: { canvas: 2 } },
                  give: ["parcel"],
                  next: 1,
                },
                { says: "Pay instead", costs: { coin: 500 } },
              ],
            },
            {
              text: `${"One ".repeat(39)}here. ${"Two ".repeat(29)}there? / ${"Three ".repeat(29)}more! ${"Now ".repeat(17)}hand it over.`,
              where: { island: "Birch Landing" },
              days: 1,
              choices: [
                { says: "Deliver", take: ["parcel"], next: 2 },
                { says: "Leave it", costs: { coin: 10 } },
                { says: "Wrap it", costs: { coin: 1, goods: { canvas: 3 } } },
              ],
            },
            {
              text: "Go sailing",
              where: { sea: "The Reasonable Sea" },
              choices: [{ says: "Sail", next: 3 }],
            },
            { text: "Drop anchor?", where: "deep", choices: [{ says: "Done" }] },
          ],
        },
        {
          island: "Birch Landing",
          keepAsking: true,
          hurt: "contacts/hurt.jpg",
          steps: [
            {
              text: "Help?",
              choices: [
                // The next page shows this one, so it acts at once.
                { says: "Yes", picture: { path: "yes.jpg", description: "A nod." } },
                {
                  says: "Pay",
                  pictureOnly: true,
                  costs: { coin: 1 },
                  picture: { path: "coin.jpg", description: "A coin." },
                },
              ],
            },
          ],
        },
      ],
      conflict: {
        island: "Monument Island",
        text: "Whose statue?",
        choices: [{ says: "Mine", as: "mine" }, { says: "Nobody's" }],
      },
    },
  ] satisfies SeaClaims[],
}));

function island(game: Game, name: string) {
  const land = game.world.islands.find((i) => i.name === name);
  if (!land) throw Error(name);
  return land;
}
function visit(name = LIGNITE, testing = false) {
  const game = embark("claims", "sail", testing);
  const land = island(game, name);
  anchorBy(game, land);
  return { game, id: land.id };
}
const answer = (game: Game, island: number, step: number | "conflict", choice = 0) =>
  obey(game, { type: "respond", island, step, choice });
const buy = (game: Game) => obey(game, { type: "claim", how: "agreement" });
const save = (game: Game) => parseSave(writeSave(game));

it("holds a picture alone for Go on, rechecking the price and the exact choice", () => {
  const { game, id } = visit(BIRCH);
  game.coin = 0;
  expect(answer(game, id, 0, 1)).toMatchObject([{ type: "refused", why: "no-coin" }]);
  expect(game.claims.reply).toBeNull();
  game.coin = 1;
  expect(answer(game, id, 0, 1)).toEqual([]);
  expect(game.coin).toBe(1);
  expect(game.claims.reply).toEqual({ island: id, step: 0, choice: 1 });
  const back = save(game);
  expect(obey(back, { type: "conversation", scene: "close" })).toMatchObject([
    { type: "refused", why: "engaged" },
  ]);
  expect(answer(back, id, 0)).toMatchObject([{ type: "refused", why: "engaged" }]);
  back.coin = 0;
  expect(answer(back, id, 0, 1)).toMatchObject([{ type: "refused", why: "no-coin" }]);
  expect(back.claims.reply).toEqual(game.claims.reply);
  back.coin = 1;
  expect(answer(back, id, 0, 1)[0]?.type).toBe("claimed");
  expect(back.coin).toBe(0);
  expect(back.claims.reply).toBeNull();
});

it("saves each turn of a 120-word errand on another island, respecting sentences and the slash", () => {
  const { game, id } = visit();
  game.ship.hold.canvas = 2;
  game.coin = 20;
  answer(game, id, 0);
  game.tick += ticksIn(1);
  anchorBy(game, island(game, BIRCH));
  const turns = claimCards(game).find((c) => c.island === id)?.card.turns;
  expect(turns?.map((s) => s.split(" ").length)).toEqual([40, 30, 50]);
  expect(turns?.map((s) => s.split(" ").at(-1))).toEqual(["here.", "there?", "over."]);
  let resumed = game;
  for (const choice of [0, 1, 2]) {
    expect(obey(resumed, { type: "conversation", scene: "read", island: id, choice })).toEqual([]);
    resumed = save(resumed);
    expect(resumed.memory.read).toEqual({ island: id, turn: choice });
    if (choice < 2) expect(answer(resumed, id, 1)).toMatchObject([{ type: "refused" }]);
  }
  expect(answer(resumed, id, 1)).toEqual([]);
  expect(save(resumed).memory.read).toBeNull();
});

it("charges for the dearest answer at each step, valuing goods as well as coin", () => {
  const { game } = visit();
  game.coin = PURCHASE.timesCost * (500 + 1 + 3 * GOODS.canvas.value);
  expect(buy(game)[0]?.type).toBe("claimed");
  expect(game.coin).toBe(0);
});

it("offers the ask ashore with its costs and a way out that spends nothing", () => {
  const { game } = visit();
  const before = writeSave(game);
  expect(askAshore(game)).toBe(true);
  const card = claimCards(game)[0];
  if (!card) throw Error("ask");
  const choices = answersFor(game, card);
  expect(choices).toMatchObject([
    { name: "Collect", can: false, says: expect.stringContaining("12 coin") },
    { name: "Pay instead", can: false },
    { can: true, command: null },
  ]);
  expect(choices[0]?.says).toMatch(/canvas/i);
  expect(writeSave(game) === before).toBe(true);
  game.ship.anchored = false;
  expect(askAshore(game)).toBe(false);
});

it("leaves the ask alone, charges once, waits for time and place, and settles at sea", () => {
  const { game, id } = visit();
  expect(answer(game, id, 0)).toMatchObject([{ type: "refused", why: "no-coin" }]);
  game.coin = 20;
  const before = writeSave(game);
  expect(claimCards(game)).toMatchObject([{ island: id, step: 0 }]);
  expect(answer(game, id, 0)).toMatchObject([{ type: "refused", why: "short" }]);
  expect(writeSave(game) === before).toBe(true);
  game.ship.hold.canvas = 2;
  const coin = game.coin;
  answer(game, id, 0);
  expect(game.coin).toBe(coin - 12);
  expect(game.ship.hold.canvas).toBe(0);
  expect(answer(game, id, 0)).toMatchObject([{ type: "refused" }]);
  const copy = save(game);
  expect(copy.claims.things).toEqual(["parcel"]);
  anchorBy(copy, island(copy, BIRCH));
  expect(answer(copy, id, 1)).toMatchObject([{ type: "refused" }]);
  copy.tick += ticksIn(1);
  copy.ship.anchored = false;
  expect(answer(copy, id, 1)).toMatchObject([{ type: "refused" }]);
  copy.ship.anchored = true;
  const missing = structuredClone(copy);
  missing.claims.things = [];
  expect(answer(missing, id, 1)).toMatchObject([{ type: "refused", why: "short" }]);
  answer(copy, id, 1);
  expect(copy.claims.things).toEqual([]);
  const elsewhere = structuredClone(copy);
  const away = elsewhere.world.islands.find((i) => i.region !== island(copy, LIGNITE).region);
  if (!away) throw Error("another sea");
  anchorBy(elsewhere, away);
  expect(answer(elsewhere, id, 2)).toMatchObject([{ type: "refused" }]);
  answer(copy, id, 2);
  expect(answer(copy, id, 3)).toMatchObject([{ type: "refused" }]);
  const crossing = watersOf(copy.world).crossings[0];
  if (!crossing) throw Error("crossing");
  const { start, end } = crossing;
  Object.assign(copy.ship, { anchored: false, x: (start.x + end.x) / 2, y: (start.y + end.y) / 2 });
  expect(answer(copy, id, 3)).toContainEqual({ type: "claimed", island: id, how: "agreement" });
  expect(copy.claimedSkiffs).toEqual([id]);
  obey(copy, { type: "abandon", island: id });
  const lost = save(copy);
  anchorBy(lost, island(lost, LIGNITE));
  expect(claimCards(lost)).toEqual([]);
  expect(answer(lost, id, 0, 1)).toMatchObject([{ type: "refused" }]);
  lost.tick += ticksIn(6);
  lost.coin = purchasePrice(lost, id);
  expect(buy(lost)).toContainEqual({ type: "claimed", island: id, how: "agreement" });
  expect(lost.captains).toHaveLength(0);
});

it.each([LIGNITE, BIRCH])("quotes and charges a premium without goodwill at %s", (name) => {
  const { game, id } = visit(name);
  const price = purchasePrice(game, id);
  expect(price).toBeGreaterThan(750);
  game.coin = price - 1;
  expect(offersHere(game)).toMatchObject([
    { how: "agreement", costs: expect.stringContaining(String(price)) },
    { how: "force", costs: expect.stringContaining("stability") },
  ]);
  expect(buy(game)).toMatchObject([{ type: "refused", why: "no-coin" }]);
  expect(obey(game, { type: "claim", how: "outpost" })).toMatchObject([{ type: "refused" }]);
  game.coin++;
  buy(game);
  expect(game.coin).toBe(0);
  const copy = save(game);
  expect(copy.claimedSkiffs).toEqual([id]);
  expect(claimCards(copy)).toHaveLength(name === BIRCH ? 1 : 0);
  if (name === BIRCH) {
    expect(answer(copy, id, 0)).toEqual([]);
    expect(copy.captains).toHaveLength(0);
    expect(claimCards(copy)).toEqual([]);
  }
});

it.each([LIGNITE, BIRCH])("remembers winning by force on %s, even after loss", (name) => {
  const { game, id } = visit(name);
  Object.assign(game.ship, structuredClone(CUTTER));
  offersHere(game);
  expect(game.claims.forced).toEqual([]);
  obey(game, { type: "assault" });
  expect(save(game).stake).toEqual({ island: id, what: "assault" });
  END.win(game);
  spoils(game, "release");
  expect(game.claimedSkiffs).toEqual([id]);
  anchorBy(game, island(game, name));
  expect(claimCards(game)).toHaveLength(name === BIRCH ? 1 : 0);
  const holding = holdingOn(game, id);
  if (!holding) throw Error("holding");
  game.tick += ticksIn(10);
  expect(forcesOn(game, holding)).toContainEqual({ what: "resentful", by: expect.any(Number) });
  expect(forcesOn(game, holding).find((f) => f.what === "resentful")?.by).toBeLessThan(0);
  obey(game, { type: "abandon", island: id });
  const copy = save(game);
  expect(moodOn(copy, id)).toBe("wary");
  const person = contactOn(copy, id);
  if (!person) throw Error("contact");
  const face = Portrait({ person, mood: "wary" });
  if (name === LIGNITE) expect(face.props.class).toContain("bruised");
  else {
    const img = face.props.children;
    if (!isValidElement(img) || img.type !== "img") throw Error("portrait");
    expect(img.props).toMatchObject({ src: expect.stringContaining("contacts/hurt.jpg") });
  }
});

it.each(["buy", "settle", "force"])(
  "reserves the ruler, counts home and the last claim (%s), and keeps a deferred choice",
  (how) => {
    const { game, id } = visit(MONUMENT);
    expect(claimsHere(game)).toEqual([]);
    expect(answer(game, id, "conflict")).toMatchObject([{ type: "refused" }]);
    const ruler = island(game, MONUMENT);
    for (const i of game.world.islands) {
      if (
        i.region === ruler.region &&
        ![id, game.home].includes(i.id) &&
        ![LIGNITE, BIRCH].includes(i.name)
      )
        takeIsland(game, i.id, "outpost");
    }
    takeIsland(game, island(game, BIRCH).id, "force");
    anchorBy(game, island(game, LIGNITE));
    game.coin = 500;
    offersHere(game);
    expect(game.claims.conflicts).toEqual([]);
    if (how === "buy") {
      game.coin = purchasePrice(game, island(game, LIGNITE).id);
      buy(game);
    } else if (how === "force") {
      Object.assign(game.ship, structuredClone(CUTTER));
      obey(game, { type: "assault" });
      END.win(game);
      spoils(game, "release");
    } else answer(game, island(game, LIGNITE).id, 0, 1);
    expect(claimCards(game)).toMatchObject([{ island: id, step: "conflict" }]);
    const missing = structuredClone(game);
    missing.claims.conflicts = [];
    expect(() => save(missing)).toThrow(/damaged/);
    obey(game, { type: "abandon", island: island(game, LIGNITE).id });
    const copy = save(game);
    const unnamed = save(game);
    answer(unnamed, id, "conflict", 1);
    expect(save(unnamed).claims.conflicts).toEqual([{ island: id, result: true }]);
    expect(answer(copy, id, "conflict")).toContainEqual({
      type: "claimed",
      island: id,
      how: "agreement",
    });
    expect(copy.claimedSkiffs).toContain(id);
    expect(save(copy).claims.conflicts).toEqual([{ island: id, result: "mine" }]);
    expect(answer(copy, id, "conflict", 1)).toMatchObject([{ type: "refused" }]);
  },
);

it("doesn't run short in a test game", () => {
  const { game, id } = visit(LIGNITE, true);
  game.coin = 0;
  answer(game, id, 0);
  expect(game.claims.things).toEqual(["parcel"]);
  expect(game.ship.hold.canvas).toBe(0);
});

it("migrates 24 and rejects unknown, duplicate and impossible progress in 25", () => {
  const { game, id } = visit();
  const file = JSON.parse(writeSave(game));
  delete file.game.claims;
  expect(() => parseSave(JSON.stringify(file))).toThrow(/damaged/);
  expect(parseSave(JSON.stringify({ ...file, version: 24 }))).toEqual(game);
  const problem = { island: id, step: 1, since: 0, claimed: false };
  for (const change of [
    { things: ["missing"] },
    { things: ["parcel", "parcel"] },
    { forced: [game.home] },
    { forced: [id, id] },
    { problems: [problem, problem] },
    { problems: [{ ...problem, step: 4 }] },
    { problems: [{ ...problem, since: 1 }] },
    { problems: [{ ...problem, island: game.home }] },
    { problems: [{ ...problem, claimed: 0 }] },
    { problems: [{ ...problem, lost: true }] },
    { conflicts: [{ island: id, result: null }] },
    { conflicts: [{ island: island(game, MONUMENT).id, result: null }] },
    { conflicts: [{ island: island(game, MONUMENT).id, result: "bad" }] },
  ]) {
    file.game.claims = { ...game.claims, ...change };
    expect(() => parseSave(JSON.stringify(file))).toThrow(/damaged/);
  }
});
