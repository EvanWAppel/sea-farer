import { mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect, it } from "vitest";
import { followReleases, updateStable } from "../scripts/stable";

import { git, temporaryRoot } from "./helpers/git";

function ports() {
  const root = temporaryRoot();
  const upstream = join(root, "upstream");
  const published = join(root, ".play", "published");
  mkdirSync(join(upstream, "src"), { recursive: true });
  mkdirSync(join(upstream, "public"));
  mkdirSync(published, { recursive: true });
  const write = (file: string, text: string) => writeFileSync(join(upstream, file), text);

  git(root, "init", "-q", "-b", "dev");
  git(upstream, "init", "-q", "-b", "main");
  git(root, "remote", "add", "origin", upstream);
  write("src/main.js", "document.title=__SEA_VERSION__");
  write("public/flag.svg", "pinned");
  write("pnpm-lock.yaml", "same");
  writeFileSync(join(root, "pnpm-lock.yaml"), "same");
  writeFileSync(join(root, "index.html"), "unfinished development");
  writeFileSync(join(published, "index.html"), "previous fleet");
  const commit = (title: string, tag?: string) => {
    write(
      "index.html",
      `<title>${title}</title><script type="module" src="/src/main.js"></script>`,
    );
    git(upstream, "add", "index.html", "src", "public", "pnpm-lock.yaml");
    git(upstream, "commit", "-q", "-m", title);
    if (tag) git(upstream, "tag", tag);
  };
  const page = () => readFileSync(join(published, "index.html"), "utf8");
  return { root, upstream, git, write, commit, published, page };
}

it("serves only passing main tags, preserving the first pin, local edits and older assets", async () => {
  const { root, upstream, git, write, commit, page, published } = ports();
  commit("unchecked");
  expect(await updateStable(root)).toBeNull();
  expect(page()).toBe("previous fleet");
  git(root, "tag", "v0.99.0", git(upstream, "rev-parse", "HEAD"));
  commit("merged", "v0.13.0");
  const sha = git(upstream, "rev-parse", "HEAD");
  commit("later unchecked main");
  write("public/flag.svg", "unfinished");
  expect(await updateStable(root)).toEqual({ version: "0.13.0", sha });
  const first = page();
  expect(first).toContain("<title>merged</title>");
  expect(first).toContain(sha);
  const src = first.match(/src="([^"]+\.js)"/)?.[1];
  if (!src) throw Error("Missing stable game");
  expect(readFileSync(join(published, src), "utf8")).toContain("0.13.0");
  expect(readFileSync(join(root, "index.html"), "utf8")).toBe("unfinished development");
  expect(git(root, "tag", "-l")).toBe("v0.99.0");
  expect(git(root, "branch", "-r")).toBe("");
  expect(await updateStable(root)).toBeNull();
  expect(page()).toBe(first);
  commit("newest", "v0.15.0");
  await updateStable(root);
  expect(page()).toContain("<title>newest</title>");
  expect(readFileSync(join(published, src), "utf8")).toContain("0.13.0");
  git(upstream, "tag", "v0.14.0", "HEAD~1");
  expect(await updateStable(root)).toBeNull();
  expect(page()).toContain("<title>newest</title>");
});

it("keeps the page playable on failed builds and refuses dependency drift", async () => {
  const { root, write, commit, page } = ports();
  write("src/main.js", "import './missing.js'");
  commit("broken", "v0.13.0");
  await expect(updateStable(root)).rejects.toThrow(/missing/);
  expect(page()).toBe("previous fleet");
  write("pnpm-lock.yaml", "changed");
  commit("changed dependencies", "v0.14.0");
  await expect(updateStable(root)).rejects.toThrow(/lockfile/);
  expect(page()).toBe("previous fleet");
});

it("follows a passing PR that arrives while stable is already running", async () => {
  const { root, commit, page } = ports();
  commit("first", "v0.13.0");
  const stop = followReleases(root, 100);
  try {
    await expect.poll(page, { timeout: 10000 }).toContain("<title>first</title>");
    commit("second", "v0.14.0");
    await expect.poll(page, { timeout: 10000 }).toContain("<title>second</title>");
  } finally {
    stop();
  }
});

it("installs a release bigger than a command's output can be", async () => {
  const { root, published, write, commit, page } = ports();
  const size = 33 * 1024 * 1024;
  write("public/portraits.bin", "\0".repeat(size));
  commit("illustrated", "v0.13.0");
  await updateStable(root);
  expect(page()).toContain("<title>illustrated</title>");
  const edition = page().match(/src="\/([^/]+)\//)?.[1];
  if (!edition) throw Error("Missing stable game");
  expect(statSync(join(published, edition, "portraits.bin")).size).toBe(size);
  // Nothing of the download is left behind.
  expect(readdirSync(join(root, ".play"))).toEqual(["published"]);
});
