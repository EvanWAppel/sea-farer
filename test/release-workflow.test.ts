import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

const ci = readFileSync(".github/workflows/ci.yml", "utf8");
const job = (id: string) => ci.split(`\n  ${id}:\n`)[1]?.split(/\n {2}\w+:\n/)[0] ?? "";

it("uses full history and the same merged version for both checks", () => {
  expect(job("version")).toContain("github.event_name == 'push'");
  expect(job("version")).toContain("merged_at");
  expect(job("version")).toContain("scripts/releases.ts candidate");
  for (const id of ["version", "check", "browser"]) expect(job(id)).toContain("fetch-depth: 0");
  for (const id of ["check", "browser"]) {
    expect(job(id)).toContain("needs: version");
    expect(job(id)).toMatch(/SEA_RELEASE: \$\{\{ needs\.version\.outputs\.number \}\}/);
  }
});

it("only the final successful main merge job can write an immutable tag", () => {
  const release = job("release");
  expect(ci.match(/contents: write/g)).toHaveLength(1);
  expect(release).toContain("contents: write");
  expect(release).toContain("needs: [version, check, browser]");
  expect(release).toContain("github.ref == 'refs/heads/main'");
  expect(release).toContain("needs.version.outputs.number != ''");
  expect(release).toContain('git push origin "$GITHUB_SHA:refs/tags/v$SEA_RELEASE"');
  expect(release).not.toMatch(/--force|always\(\)|pnpm/);
});
