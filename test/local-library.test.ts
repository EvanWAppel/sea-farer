import { mkdtemp, readFile, realpath, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, it } from "vitest";
import { promote } from "../scripts/play";

it("keeps the shared dev entry separate from the pinned start page", async () => {
  const root = await mkdtemp(join(await realpath(tmpdir()), "local-games-"));
  try {
    await writeFile(join(root, "index.html"), "<title>Stable</title>");
    await promote(root);
    const site = join(root, ".play", "published");
    expect(await readFile(join(site, "dev.html"), "utf8")).toContain("http://localhost:5173/");
    expect(await readFile(join(site, "index.html"), "utf8")).not.toContain("5173");
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
