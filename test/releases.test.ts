import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, expect, it } from "vitest";
import { development, latestRelease, mergedRelease } from "../scripts/releases";

const roots: string[] = [];
afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true });
});

function repo() {
  const root = mkdtempSync(join(tmpdir(), "sea-history-"));
  roots.push(root);
  const git = (...args: string[]) =>
    execFileSync(
      "git",
      [
        "-c",
        "user.name=Test",
        "-c",
        "user.email=test@example.invalid",
        "-c",
        "commit.gpgsign=false",
        "-c",
        "core.hooksPath=/dev/null",
        ...args,
      ],
      { cwd: root, encoding: "utf8" },
    ).trim();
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
