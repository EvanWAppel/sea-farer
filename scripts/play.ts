import { existsSync } from "node:fs";
import { join } from "node:path";
import { createServer, type InlineConfig, preview } from "vite";
import { promote, published } from "./publish.ts";
import { followReleases, installed, updateStable } from "./stable.ts";

export { fleetSource, promote } from "./publish.ts";

export const devConfig = {
  envDir: false,
  server: {
    host: "localhost",
    port: 5173,
    strictPort: true,
    watch: { ignored: ["**/.play/**"] },
  },
} satisfies InlineConfig;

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
      if (!existsSync(join(published(root), "index.html"))) {
        const first = await updateStable(root);
        if (!first) await promote(root, "fleet");
      }
      const server = await preview(prodConfig(root));
      server.httpServer.once("close", followReleases(root));
      server.printUrls();
      break;
    }
    case "promote": {
      if (process.argv[3] === "fleet") {
        if (await installed(root))
          throw Error("A PR release is installed. Cannot replace it with the bootstrap fleet.");
        await promote(root, "fleet");
        console.log("Fleet pinned until the first passing PR.");
      } else {
        const next = await updateStable(root);
        console.log(
          next ? `Stable updated to ${next.version}. Refresh to play.` : "No newer passing PR.",
        );
      }
      break;
    }
    default:
      throw Error("Choose dev, prod or promote.");
  }
}
