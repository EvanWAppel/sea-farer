import { expect, test } from "@playwright/test";
import { testSeas } from "../src/app/testing";
import { claimCards } from "../src/sim/claiming";
import { embarkInSea } from "../src/sim/game";
import { blankSea } from "../src/sim/sea-memory";
import { respondAt, visitIsland } from "../test/helpers/warlords";
import { choose, claimAround, goToTest } from "./test-game";

test("Peg keeps her greeting beside the Skeptic's label and Frunkle's reply after a save", async ({
  page,
}) => {
  const sea = testSeas().find((s) => s.name === "Mai Tai Town");
  if (!sea) throw Error("Missing test start");
  const g = embarkInSea("frost", sea.id);
  g.memory.introduced = true;
  visitIsland(g, "Proof");
  const free = claimCards(g)[0]?.card.choices.findIndex((a) => a.says === "Free Frunkle");
  respondAt(g, "Proof", free);
  claimAround(g, "Twisted Pines Inn");
  respondAt(g, "Twisted Pines Inn", 0);
  visitIsland(g, "Lintel");
  g.seas["The Small Hours"] = { ...blankSea(), arrived: true };
  await choose(page, { text: 200, motion: "less" });
  await goToTest(page, { game: () => g, keys: ["KeyC"] });
  const card = page.getByRole("dialog");
  await expect(card).toContainText("Somebody in a sheet, probably");
  await expect(card).toContainText("ABOUT FUCKING TIME");
  await expect(card).toContainText("Peg");
});
