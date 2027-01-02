import { execFileSync } from "node:child_process";
import { copyFile, mkdir, mkdtemp, readFile, rename, rm, writeFile } from "node:fs/promises";
import { basename, dirname, join, relative } from "node:path";
import { build } from "vite";
import type { Release } from "./releases.ts";

export const published = (root: string) => join(root, ".play", "published");

/** Only save compatibility advances on the local fleet pin. Build the old game in
 * isolation so even a new default in the simulation cannot change its rules. */
const FLEET = "23156432ac450b7186fb8062ec8df28f39b8fc91";
export async function fleetSource(root: string, dir: string) {
  const files = execFileSync("git", ["ls-tree", "-r", "--name-only", FLEET, "--", "src"], {
    cwd: root,
    encoding: "utf8",
  })
    .split("\n")
    .filter((p) => /^src\/[a-z0-9_/-]+\.(tsx?|css)$/i.test(p) && !/secret|credentials/i.test(p));
  const input = execFileSync(
    "git",
    ["archive", "--format=tar", FLEET, "--", "index.html", ...files],
    { cwd: root, maxBuffer: 16 * 1024 * 1024 },
  );
  execFileSync("tar", ["-xf", "-", "-C", dir], { input });
  for (const path of ["src/sim/save.ts", "src/app/edition.ts", "src/content/version.ts"]) {
    const target = join(dir, path);
    const source = relative(dirname(target), join(root, path));
    await writeFile(target, `export * from ${JSON.stringify(source)};\n`);
  }
}

/** Only static game sources come from the tagged commit. Never run its scripts,
 * checkout hooks, package manager or Vite configuration on the play machine. */
async function releaseSource(root: string, dir: string, release: Release) {
  const git = (...args: string[]) =>
    execFileSync("git", args, { cwd: root, maxBuffer: 32 * 1024 * 1024 });
  const lock = git("show", `${release.sha}:pnpm-lock.yaml`);
  if (!lock.equals(await readFile(join(root, "pnpm-lock.yaml"))))
    throw Error(
      "Stable lockfile differs from this checkout. Install the matching dependencies before updating.",
    );
  const files: string[] = [];
  const entries = git("ls-tree", "-rz", release.sha, "--", "index.html", "src", "public")
    .toString()
    .split("\0");
  for (const entry of entries) {
    if (!entry) continue;
    const [meta, path] = entry.split("\t");
    if (
      !path ||
      !meta?.startsWith("100") ||
      !/^[a-z0-9_/-]+\.[a-z0-9]+$/i.test(path) ||
      /secret|credentials|\.(pem|key)$/i.test(path)
    )
      throw Error("Unexpected file in release source");
    files.push(path);
  }
  if (!files.includes("index.html")) throw Error("Missing stable entry point");
  // On disk, as the pictures outgrow any limit on a command's output.
  const archive = `${dir}.tar`;
  try {
    git("archive", "--format=tar", "-o", archive, release.sha, "--", ...files);
    execFileSync("tar", ["-xf", archive, "-C", dir]);
  } finally {
    await rm(archive, { force: true });
  }
}

/** Pin every asset, including public files, to its own edition. The last rename
 * is the only change a player sees. Older tabs can still fetch their own files. */
export async function promote(root: string, snapshot?: "fleet" | Release) {
  const site = published(root);
  const mode = snapshot === "fleet" ? "fleet" : "production";
  await mkdir(site, { recursive: true });
  const staging = await mkdtemp(join(root, ".play", "edition-"));
  const name = basename(staging);
  const edition = join(site, name);
  try {
    const source = snapshot ? await mkdtemp(join(root, ".play", "pin-")) : root;
    try {
      if (snapshot === "fleet") await fleetSource(root, source);
      else if (snapshot) await releaseSource(root, source, snapshot);
      await build({
        root: source,
        ...(snapshot === "fleet"
          ? { configFile: join(root, "vite.config.ts"), publicDir: join(root, "public") }
          : { configFile: false as const }),
        ...(snapshot
          ? {
              define: {
                __SEA_VERSION__: JSON.stringify(snapshot === "fleet" ? "0.12.0" : snapshot.version),
              },
            }
          : {}),
        oxc: { jsx: { runtime: "automatic", importSource: "preact" } },
        mode,
        envDir: false,
        base: `/${name}/`,
        build: { outDir: staging, emptyOutDir: true, target: "es2022", assetsInlineLimit: 0 },
      });
    } finally {
      if (source !== root) await rm(source, { recursive: true, force: true });
    }
    if (snapshot && snapshot !== "fleet") {
      const start = join(staging, "index.html");
      const html = await readFile(start, "utf8");
      await writeFile(start, `${html}\n<!-- sea-stable ${snapshot.version} ${snapshot.sha} -->\n`);
    }
    await copyFile(new URL("./dev.html", import.meta.url), join(staging, "dev.html"));
    await rename(staging, edition);
    await rename(join(edition, "dev.html"), join(site, "dev.html"));
    await rename(join(edition, "index.html"), join(site, "index.html"));
  } finally {
    await rm(staging, { recursive: true, force: true });
  }
}
