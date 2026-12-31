import { execFile } from "node:child_process";
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { promisify } from "node:util";
import { promote } from "./publish.ts";
import { latestRelease, newer, type Release, TRACKED_MAIN } from "./releases.ts";

const run = promisify(execFile);
const minute = 60_000;

export async function installed(root: string): Promise<Release | null> {
  const path = join(root, ".play", "published", "index.html");
  if (!existsSync(path)) return null;
  const page = await readFile(path, "utf8");
  const pin = /<!-- sea-stable ([0-9.]+) ([0-9a-f]{40}) -->\s*$/.exec(page);
  return pin?.[1] && pin[2] ? { version: pin[1], sha: pin[2] } : null;
}

/** Read the main branch and release tags together. Leave the working tree,
 * the player's branches and tags, and FETCH_HEAD alone. */
export async function updateStable(root: string): Promise<Release | null> {
  await run(
    "git",
    [
      "fetch",
      "--no-tags",
      "--refmap=",
      "--no-write-fetch-head",
      "--no-recurse-submodules",
      "--atomic",
      "--prune",
      "origin",
      `refs/heads/main:${TRACKED_MAIN}`,
      "refs/tags/v*:refs/sea-farer/tags/v*",
    ],
    {
      cwd: root,
      timeout: 45_000,
      env: { ...process.env, GIT_TERMINAL_PROMPT: "0" },
    },
  );
  const candidate = latestRelease(root, TRACKED_MAIN);
  if (!candidate) return null;
  const active = await installed(root);
  if (active?.version === candidate.version && active.sha !== candidate.sha)
    throw Error("The active release tag has moved. Keeping the installed game.");
  if (!newer(candidate.version, active?.version ?? "0.12.0")) return null;
  await promote(root, candidate);
  return candidate;
}

/** Never overlap checks. Offline play continues from the last working build. */
export function followReleases(root: string, interval = minute) {
  let stopped = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  async function check() {
    try {
      const next = await updateStable(root);
      if (next) console.log("Stable updated to", next.version, next.sha, "— refresh to play.");
    } catch (error) {
      console.error("Stable update failed. Keeping the previous game.", error);
    }
    if (!stopped) timer = setTimeout(check, interval);
  }
  void check();
  return () => {
    stopped = true;
    clearTimeout(timer);
  };
}
