import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { copyFile, mkdir, mkdtemp, rename, rm, writeFile } from "node:fs/promises";
import { basename, dirname, join, relative } from "node:path";
import { build, createServer, type InlineConfig, preview } from "vite";

export const devConfig = {
  envDir: false,
  server: {
    host: "localhost",
    port: 5173,
    strictPort: true,
    watch: { ignored: ["**/.play/**"] },
  },
} satisfies InlineConfig;

const published = (root: string) => join(root, ".play", "published");

/** No app configuration, transforms or access to the live public directory. */
export function prodConfig(root: string): InlineConfig {
  const site = published(root);
  if (!existsSync(join(site, "index.html")))
    throw Error("No local production build. Run pnpm promote first.");
  return {
    configFile: false,
    envDir: false,
    publicDir: false,
    root: site,
    build: { outDir: "." },
    preview: { host: "localhost", port: 4173, strictPort: true },
  };
}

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

/** Pin every asset, including public files, to its own edition. The last rename
 * is the only change a player sees. Older tabs can still fetch their own files. */
export async function promote(root: string, mode: "production" | "fleet" = "production") {
  const site = published(root);
  await mkdir(site, { recursive: true });
  const staging = await mkdtemp(join(root, ".play", "edition-"));
  const name = basename(staging);
  const edition = join(site, name);
  try {
    const source = mode === "fleet" ? await mkdtemp(join(root, ".play", "pin-")) : root;
    try {
      if (source !== root) await fleetSource(root, source);
      await build({
        root: source,
        ...(source === root
          ? {}
          : { configFile: join(root, "vite.config.ts"), publicDir: join(root, "public") }),
        mode,
        envDir: false,
        base: `/${name}/`,
        build: { outDir: staging, emptyOutDir: true },
      });
    } finally {
      if (source !== root) await rm(source, { recursive: true, force: true });
    }
    await copyFile(new URL("./dev.html", import.meta.url), join(staging, "dev.html"));
    await rename(staging, edition);
    await rename(join(edition, "dev.html"), join(site, "dev.html"));
    await rename(join(edition, "index.html"), join(site, "index.html"));
  } finally {
    await rm(staging, { recursive: true, force: true });
  }
}

if (import.meta.main) {
  const root = process.cwd();
  switch (process.argv[2]) {
    case "dev": {
      const server = await createServer(devConfig);
      await server.listen();
      server.printUrls();
      break;
    }
    case "prod": {
      const server = await preview(prodConfig(root));
      server.printUrls();
      break;
    }
    case "promote":
      await promote(root, process.argv[3] === "fleet" ? "fleet" : "production");
      console.log("Local production build ready. Refresh localhost:4173 or start pnpm prod.");
      break;
    default:
      throw Error("Choose dev, prod or promote.");
  }
}
