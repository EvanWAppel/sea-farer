import { expect, it } from "vitest";
import { development, latestRelease, MAIN_BASE, mergedRelease } from "../scripts/releases";

import { git as inRepo, temporaryRoot } from "./helpers/git";

function repo() {
  const root = temporaryRoot();
  const git = (...args: string[]) => inRepo(root, ...args);
  git("init", "-q", "-b", "main");
  const commit = () => {
    git("commit", "-q", "--allow-empty", "-m", "Test change");
    return git("rev-parse", "HEAD");
  };
  const base = commit();
  return { root, base, git, commit };
}

it("increments patches for each new commit and restarts at zero on a successful release", () => {
  const { root, base, git, commit } = repo();
  const read = () => development(root, base, "0.12.0");
  expect(read()).toBe("0.12.0");
  commit();
  expect(read()).toBe("0.12.1");
  commit();
  expect(read()).toBe("0.12.2");
  git("tag", "v0.13.0");
  expect(read()).toBe("0.13.0");
  git("switch", "-q", "-c", "dev");
  commit();
  expect(read()).toBe("0.13.1");
  git("switch", "-q", "main");
  expect(read()).toBe("0.13.0");
});

it("gives only a merged PR on main a minor, even on retries, squash merges and out-of-order checks", () => {
  const { root, base, commit } = repo();
  const first = commit();
  const direct = commit();
  const second = commit();
  const merges = [second, first, first, "a".repeat(40)];
  const version = (sha: string) => mergedRelease(root, base, "0.12.0", sha, merges);
  expect(version(second)).toBe("0.14.0");
  expect(version(first)).toBe("0.13.0");
  expect(version(direct)).toBeNull();
  expect(version(second)).toBe("0.14.0");
  expect(version(base)).toBeNull();
});

it("orders only final minor releases numerically and ignores candidates outside main", () => {
  const { root, git, commit } = repo();
  git("tag", "v0.9.0");
  const current = commit();
  git("tag", "v0.10.0");
  commit();
  git("tag", "v0.11.0-rc.1");
  git("tag", "v0.10.1");
  git("switch", "-q", "-c", "unmerged");
  commit();
  git("tag", "v0.99.0");
  expect(latestRelease(root, "main")).toEqual({ version: "0.10.0", sha: current });
});

it("does not count the existing main through PR 18 as new minor releases", () => {
  const previous = "ca73140e5d3fa3efc5444329f3d0a1ecce20a70b";
  expect(mergedRelease(process.cwd(), MAIN_BASE, "0.12.0", previous, [previous])).toBeNull();
});

it("counts a two-parent merge once even if the side branch also contains merged PRs", () => {
  const { root, base, git, commit } = repo();
  git("switch", "-q", "-c", "feature");
  const side = commit();
  const tree = git("rev-parse", "HEAD^{tree}");
  const merge = git("commit-tree", tree, "-p", base, "-p", side, "-m", "PR into main");
  expect(mergedRelease(root, base, "0.12.0", merge, [side, merge])).toBe("0.13.0");
});
