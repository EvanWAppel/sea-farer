import { existsSync } from "node:fs";
import { copyFile, mkdir, mkdtemp, rename, rm } from "node:fs/promises";
import { basename, join } from "node:path";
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

/** Pin every asset, including public files, to its own edition. The last rename
 * is the only change a player sees. Older tabs can still fetch their own files. */
export async function promote(root: string, mode: "production" | "fleet" = "production") {
  const site = published(root);
  await mkdir(site, { recursive: true });
  const staging = await mkdtemp(join(root, ".play", "edition-"));
  const name = basename(staging);
  const edition = join(site, name);
  try {
    await build({ root, mode, envDir: false, base: `/${name}/`, build: { outDir: staging } });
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
