import { expect, it, vi } from "vitest";
import type { SeaClaims } from "../../src/content/claiming";
import { claimCards } from "../../src/sim/claiming";
import { embark, type Game, obey } from "../../src/sim/game";
import { takeIsland } from "../../src/sim/holdings";
import { parseSave, writeSave } from "../../src/sim/save";
import { atLanding, atSea, conversation, optionsHere } from "../../src/sim/ur-people";
import { anchorBy } from "../helpers/game";

vi.mock("../../src/content/claiming", async (original) => {
  const answers = ["One", "Two", "Three"].map((label) => ({ label, reply: [] }));
  const speech = { lines: ["Why?"], answers };
  return {
    ...(await original<typeof import("../../src/content/claiming")>()),
    SEA_CLAIMS: [
      {
        sea: "The Reasonable Sea",
        problems: [
          {
            island: "Sabot",
            steps: [{ text: "Here", choices: [{ says: "Yes", give: ["gift"] }] }],
          },
        ],
        wares: { Sabot: [{ drive: "solar", coin: 15, level: 1, name: "Sun", about: "Sunlight" }] },
        conflict: { island: "Monument Island", text: "Name?", choices: [{ says: "No", as: "no" }] },
        button: { at: "conflict", says: "Now", result: "refused" },
        people: {
          no: {
            why: speech,
            letter: { ...speech, lines: ["Dear [character name],"] },
            replies: [["One"], ["Two"], ["Three"]],
          },
        },
        memories: {
          George: {
            bought: "Unfinished",
            boughtOnlyWhileOpen: true,
            force: ["Mine"],
            amends: { label: "Give", costs: { coin: 2 }, lines: ["Thank you"] },
            second: { no: { lines: ["Later"] } },
          },
        },
      },
      {
        sea: "Elsewhere",
        problems: [],
        conflict: { island: "Away", text: "Elsewhere", choices: [{ says: "Finish" }] },
      },
    ] satisfies SeaClaims[],
  };
});

import { SEA_CLAIMS } from "../../src/content/claiming";

const sea = "The Reasonable Sea";
function begin() {
  const g = embark("another");
  g.memory.introduced = true;
  for (const i of g.world.islands.filter(
    (i) => i.region === g.region && i.id !== g.home && i.name !== "Monument Island",
  )) {
    takeIsland(g, i.id, i.name === "Sabot" ? "force" : "agreement");
    if (i.name === "Sabot") anchorBy(g, i);
  }
  return g;
}
function settle(g: Game, choice: number) {
  const card = claimCards(g)[0];
  if (!card) throw Error("missing choice");
  return obey(g, { type: "respond", island: card.island, step: "conflict", choice });
}
it.each(["refused", "kills", "works"] as const)(
  "keeps an ordinary choice after a non-settling button that %s",
  (result) => {
    const button = SEA_CLAIMS[0]?.button;
    if (!button) throw Error("no button");
    button.result = result;
    const g = begin();
    const coin = g.coin;
    expect(claimCards(g)[0]?.card.choices[1]?.says).toBe("Now");
    expect(settle(g, 1)[0]?.type).not.toBe("refused");
    const copy = parseSave(writeSave(g));
    expect(copy.coin).toBe(coin);
    expect(copy.losses).toBe(result === "kills" ? 1 : 0);
    expect(claimCards(copy)[0]?.card.choices).toHaveLength(1);
    expect(copy.claims.conflicts[0]?.result).toBeNull();
    settle(copy, 0);
    expect(copy.claims.conflicts[0]?.result).toBe("no");
  },
);
it("routes a second sea's why, letters, amends and second visit through the shared cursor", () => {
  const g = begin();
  g.player = "Jo / Ray";
  g.coin = 4;
  const read = (scene: ReturnType<typeof atSea>, choice?: number) => {
    if (!scene) throw Error("missing scene");
    expect(obey(g, { type: "conversation", scene })).toEqual([]);
    expect(conversation(parseSave(writeSave(g)))).toBeTruthy();
    if (scene === "aboard" && g.seas[sea]?.reason !== null && g.seas[sea]?.letter === null)
      expect(conversation(g)?.text).toBe("Dear Jo / Ray,");
    expect(
      obey(g, { type: "conversation", scene: "next", ...(choice !== undefined && { choice }) }),
    ).toEqual([]);
  };
  read(atLanding(g));
  settle(g, 0);
  read(atSea(g), 2);
  expect(g.seas[sea]?.reason).toBe(2);
  expect(g.memory.reason).toBeNull();
  const away = g.world.islands.find((i) => i.region !== g.region);
  if (!away) throw Error("no sea");
  anchorBy(g, away);
  read(atSea(g), 0);
  const george = g.world.islands.find((i) => i.name === "Sabot");
  if (!george) throw Error("no island");
  anchorBy(g, george);
  read(atSea(g));
  expect(g.seas[sea]?.replied).toBe(true);
  expect(atLanding(g)).toBeNull();
  read(optionsHere(g)[0] ?? null);
  expect(g.coin).toBe(2);
  expect(optionsHere(g)).toEqual([]);
  expect(g.seas[sea]?.won).toEqual([george.id]);
  expect(atLanding(g)).toBeNull();
  const other = g.world.islands.find(
    (i) =>
      i.region !== george.region &&
      g.world.regions[i.region]?.ring !== "hub" &&
      g.world.regions[i.region]?.name !== "Ur-Gamesh",
  );
  if (!other) throw Error("no island");
  const region = g.world.regions[other.region];
  if (!region) throw Error("missing region");
  region.name = "Elsewhere";
  other.name = "Away";
  for (const land of g.world.islands.filter((i) => i.region === region.id && i !== other))
    takeIsland(g, land.id, "agreement");
  settle(g, 0);
  expect(atLanding(g)).toBe("ashore");
  read(atLanding(g));
  expect(g.seas[sea]?.second).toEqual([george.id]);
  expect(atLanding(g)).toBeNull();
});
it("lets a second sea retire a purchase speech once the problem is settled", () => {
  const g = embark("settled");
  const land = g.world.islands.find((i) => i.name === "Sabot");
  if (!land) throw Error("no Sabot");
  anchorBy(g, land);
  expect(obey(g, { type: "respond", island: land.id, step: 0, choice: 0 })).toContainEqual(
    expect.objectContaining({ type: "claimed" }),
  );
  obey(g, { type: "abandon", island: land.id });
  takeIsland(g, land.id, "agreement");
  expect(atLanding(parseSave(writeSave(g)))).toBeNull();
});
it("keeps a second sea's gifts and offer to make amends on repurchase", () => {
  const g = begin();
  const land = g.world.islands.find((i) => i.name === "Sabot");
  if (!land) throw Error("no Sabot");
  obey(g, { type: "conversation", scene: "ashore" });
  obey(g, { type: "conversation", scene: "next" });
  g.claims.things.push("gift");
  expect(optionsHere(g)).toContain("amends");
  obey(g, { type: "abandon", island: land.id });
  takeIsland(g, land.id, "agreement");
  const back = parseSave(writeSave(g));
  expect(optionsHere(back)).toContain("amends");
  expect(back.claims.things).toEqual(["gift"]);
});
it("checks the seller before fitting a drive from another sea's data", () => {
  const g = begin();
  g.coin = 20;
  const cmd = { type: "sea-buy", drive: "solar" } as const;
  g.ship.anchored = false;
  expect(obey(g, cmd)).toMatchObject([{ type: "refused" }]);
  g.ship.anchored = true;
  expect(obey(g, cmd)).toContainEqual(
    expect.objectContaining({ type: "refitted", drive: "solar" }),
  );
  expect(g.coin).toBe(5);
  expect(parseSave(writeSave(g)).ship.drive).toBe("solar");
});

it("can settle a problem with a button and remember the answer", () => {
  const data = SEA_CLAIMS[0];
  if (!data) throw Error("missing sea");
  const original = data.button;
  if (!original) throw Error("missing button");
  try {
    data.button = { at: { island: "Sabot", step: 0 }, says: "Now", result: "works", as: "done" };
    const g = embark("step button");
    const land = g.world.islands.find((i) => i.name === "Sabot");
    if (!land) throw Error("no Sabot");
    anchorBy(g, land);
    expect(obey(g, { type: "respond", island: land.id, step: 0, choice: 1 })).toContainEqual(
      expect.objectContaining({ type: "claimed" }),
    );
    expect(parseSave(writeSave(g)).seas[sea]?.answers[land.id]).toBe(1);
  } finally {
    data.button = original;
  }
});
it("can keep offering a temptation until the sea is won", () => {
  const data = SEA_CLAIMS[0];
  if (!data) throw Error("missing sea");
  const original = data.button;
  if (!original) throw Error("missing button");
  try {
    data.button = { ...original, result: "works", untilWon: true };
    const g = begin();
    settle(g, 1);
    expect(claimCards(parseSave(writeSave(g)))[0]?.button?.says).toBe("Now");
    settle(g, 0);
    expect(claimCards(g)).toEqual([]);
  } finally {
    data.button = original;
  }
});
