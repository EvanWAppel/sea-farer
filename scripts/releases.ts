import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";

// Last main before this policy and the last development commit at 0.12.0.
export const MAIN_BASE = "59deb01f5940d40299bebc94507a9f5847c69ec0";
export const DEV_BASE = "746d0e572254e14db7f5883debbf4b23bb194366";

export interface Release {
  version: string;
  sha: string;
}
const versionPattern = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;
function parts(version: string) {
  const m = versionPattern.exec(version);
  if (!m?.slice(1).every((n) => Number.isSafeInteger(Number(n))))
    throw Error("Invalid release version");
  return m.slice(1).map(Number) as [number, number, number];
}

export function newer(a: string, b: string) {
  const [a1, a2, a3] = parts(a);
  const [b1, b2, b3] = parts(b);
  return (a1 - b1 || a2 - b2 || a3 - b3) > 0;
}

function git(root: string, ...args: string[]) {
  return execFileSync("git", args, { cwd: root, encoding: "utf8" }).trim();
}

function history(root: string, ref: string) {
  return git(
    root,
    "log",
    "--first-parent",
    "--format=%H %D",
    "--decorate=short",
    "--decorate-refs=refs/tags/v*",
    ref,
    "--",
  )
    .split("\n")
    .map((line) => {
      const sha = line.slice(0, 40);
      const tags = line
        .slice(41)
        .split(", ")
        .filter((label) => /^tag: v(0|[1-9]\d*)\.(0|[1-9]\d*)\.0$/.test(label));
      return { sha, versions: tags.map((tag) => tag.slice(6)) };
    });
}

export function latestRelease(root: string, ref: string): Release | null {
  let best: Release | null = null;
  for (const { sha, versions } of history(root, ref))
    for (const version of versions)
      if (!best || newer(version, best.version)) best = { version, sha };
  return best;
}

export function development(root: string, base: string, version: string) {
  const commits = history(root, "HEAD");
  for (const [n, { sha, versions }] of commits.entries()) {
    const tag = versions.sort((a, b) => (newer(a, b) ? -1 : 1))[0];
    if (tag || sha === base) {
      const [major, minor, patch] = parts(tag ?? version);
      return [major, minor, patch + n].join(".");
    }
  }
  // A squash merge or pull-request test checkout can omit the branch's patch anchor.
  if (git(root, "rev-parse", "--is-shallow-repository") === "true")
    throw Error("Version needs full Git history and tags.");
  const before = commits.findIndex((c) => c.sha === MAIN_BASE);
  if (before < 0) throw Error("Missing version anchor");
  const [major, minor, patch] = parts(version);
  return [major, minor, patch + before].join(".");
}

// Merged PRs are identified by the forge, never by parsing a commit subject.
// Count them in main's order so a delayed retry cannot claim a later PR's number.
export function mergedRelease(
  root: string,
  base: string,
  version: string,
  sha: string,
  merges: string[],
) {
  const known = new Set(merges);
  if (sha === base || !known.has(sha)) return null;
  const revisions = git(root, "rev-list", "--first-parent", sha).split("\n");
  const stop = revisions.indexOf(base);
  if (stop < 0) throw Error("Missing main history for release");
  const [major, minor] = parts(version);
  return [
    major,
    minor + revisions.slice(0, stop).filter((commit) => known.has(commit)).length,
    0,
  ].join(".");
}

export function baseline(root: string) {
  return JSON.parse(readFileSync(join(root, "package.json"), "utf8")).version as string;
}

export function buildVersion(root = process.cwd()) {
  const release = process.env.SEA_RELEASE;
  if (release) {
    parts(release);
    return release;
  }
  return development(root, DEV_BASE, baseline(root));
}

if (import.meta.main) {
  if (process.argv[2] === "candidate") {
    const root = process.cwd();
    const sha = git(root, "rev-parse", "HEAD");
    const merges = readFileSync(0, "utf8").trim().split(/\s+/);
    console.log(mergedRelease(root, MAIN_BASE, baseline(root), sha, merges) ?? "");
  } else console.log(buildVersion());
}
