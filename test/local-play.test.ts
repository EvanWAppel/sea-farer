import { mkdir, mkdtemp, readFile, realpath, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { build, resolveConfig } from "vite";
import { expect, it } from "vitest";
import { devConfig, fleetSource, prodConfig, promote } from "../scripts/play";

it("keeps the hot server and the stable preview local and separate", async () => {
  expect(devConfig.server).toMatchObject({ host: "localhost", port: 5173, strictPort: true });
  const root = await mkdtemp(join(await realpath(tmpdir()), "sea-play-"));
  try {
    expect(() => prodConfig(root)).toThrow("pnpm promote");
    const published = join(root, ".play", "published");
    await mkdir(published, { recursive: true });
    await writeFile(join(published, "index.html"), "stable");
    await writeFile(join(root, "vite.config.ts"), "broken !!!!!!!");
    await writeFile(join(root, "tsconfig.json"), "broken !!!!!!!");
    const prod = prodConfig(root);
    expect(prod.configFile).toBe(false);
    expect(prod.publicDir).toBe(false);
    expect(prod.preview).toMatchObject({ host: "localhost", port: 4173, strictPort: true });
    const config = await resolveConfig(prod, "serve", "production", "production", true);
    expect(config.root).toBe(published);
    expect(config.build.outDir).toBe(".");
    expect(config.publicDir).toBe("");
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

it("promotes complete local builds, keeping assets independent of edits and failed builds", async () => {
  const root = await mkdtemp(join(await realpath(tmpdir()), "sea-promote-"));
  try {
    await mkdir(join(root, "public"));
    const flag = join(root, "public", "flag.svg");
    const entry = join(root, "index.html");
    await writeFile(flag, "first flag");
    await writeFile(
      entry,
      '<title>first</title><img src="/flag.svg"><script type="module" src="/main.js"></script>',
    );
    await writeFile(join(root, "main.js"), 'document.title = "first"');
    await promote(root);
    const site = join(root, ".play", "published");
    const page = () => readFile(join(site, "index.html"), "utf8");
    const first = await page();
    const asset = (html: string, file: string) => {
      const path = [...html.matchAll(/src="([^"]+)"/g)].find(([, path]) =>
        path?.includes(file),
      )?.[1];
      if (!path) throw Error(`Expected a built reference to ${file}`);
      return readFile(join(site, path), "utf8");
    };
    expect(first).toContain("first");
    expect(await asset(first, "flag.svg")).toBe("first flag");
    expect(await asset(first, ".js")).toContain("first");
    await writeFile(flag, "next flag");
    await writeFile(entry, '<title>next</title><img src="/flag.svg">');
    await build({ root, envDir: false, logLevel: "silent" });
    expect(await page()).toBe(first);
    expect(await asset(first, "flag.svg")).toBe("first flag");
    await writeFile(entry, '<script type="module" src="/missing.js"></script>');
    await expect(promote(root)).rejects.toThrow(/missing/);
    expect(await page()).toBe(first);
    await writeFile(entry, '<title>next</title><img src="/flag.svg">');
    await promote(root);
    const second = await page();
    expect(second).toContain("next");
    expect(await asset(second, "flag.svg")).toBe("next flag");
    expect(await asset(first, "flag.svg")).toBe("first flag");
    expect(await asset(first, ".js")).toContain("first");
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

it("pins fleet gameplay independently of the current save reader", async () => {
  const source = await mkdtemp(join(await realpath(tmpdir()), "sea-pin-"));
  try {
    await fleetSource(process.cwd(), source);
    const chart = await readFile(join(source, "src/ui/Chart.tsx"), "utf8");
    expect(chart).toContain("routeDetails");
    expect(chart).not.toContain("legProgress");
    expect(await readFile(join(source, "src/sim/save.ts"), "utf8")).toContain("export * from");
    expect(await readFile(join(source, "src/app/edition.ts"), "utf8")).toContain("export * from");
  } finally {
    await rm(source, { recursive: true, force: true });
  }
});
