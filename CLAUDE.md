@VOICE.md
# sea-farer

A wry sci-fi seafaring conquest game: start with a sailboat, end up owning a flat planet

prime directive: don't do anything you're unclear about ask me about it.
This is a TypeScript project (D-001); it overrides the portfolio's Python defaults.
use pnpm; add deps with pnpm add LIB or pnpm add -D LIB, never by editing package.json by hand
use vitest to implement tdd; shared setup goes in test/helpers to DRY
use biome to lint and format
use tsc --noEmit to typecheck
use prek for precommits
use console.debug to help ai debug
do not hide or wrap errors.

## Voice (D-066, set by Evan 2026-12-27)
- Player-facing words and names in `src/content` spoken by crew, captains, pirates and the ship's log:
  `VOICE.md`'s **Personal/Raw** register, full profanity, no slurs. Evan has cleared the register and
  the profanity for this text, so don't ask again.
- Officials, notices and the machine stay deadpan. Buttons, keys and menu titles stay plain; a warning
  says the fact first and any remark after it.
- Literary references are to writers and songs of the disc, made up, never to real ones.
- Everything else keeps its register: project documents Professional, commits and PRs Code.

## Canon
- `docs/canon/README.md` holds the rules of the disc. Read it before any work on places, peoples, story,
  progression or claims, and check every request against it, including Evan's own. If one breaks a rule,
  name the rule and ask which should change. Working unattended, leave the task and log it in
  `BLOCKED.md`. Only Evan changes canon.

## How the work is split
- Read that section of `AGENTS.md`: who plans, builds and reviews, which tests to run, and the
  **Faster next time** note every pull request ends with.

Codex: allowed (Evan, 2026-12-31). It builds from the backlog, only what is marked **Ready**. Claude writes
the brief, checks the work and reviews it.

## Boundaries
- `src/sim` is pure: no DOM, no `Date`, no `performance`, no `Math.random`, no imports from `src/ui`,
  `src/render` or `src/app`. `step(game, commands)` advances the game in place and returns events. A test
  enforces the purity.
- All randomness comes from the generator stored in the game state, so a seed replays exactly.
- Tunable numbers and all player-facing words live in `src/content`, never inline.
- Changing the shape of saved state means bumping the save version and adding a migration.
- **Browser exception (D-006):** Playwright with headless Chromium is allowed in this repo, against
  the local dev or preview server only. Evan's own Chrome (`mcp__claude-in-chrome__*`) stays off limits.
- Never add an API key, a server call or tracking.
- `IDEAS.md` holds proposals, not approved work: check with Evan and get his go-ahead before implementing any idea in it.

<!-- factotum:blocked-protocol -->
**Blockers → `BLOCKED.md` (system standard).** Anything only Evan can resolve — a credential, a deploy, external access, or a decision — goes in a root `BLOCKED.md`: one `- [ ]` per blocker, prefixed 🔴 blocking / 🟡 nice-to-have, **each with the specific steps a human takes to unblock it** (the action, where, any URL / path / env-var). Security-related blockers carry `[sec]` right after the emoji (`- [ ] 🔴 [sec] …`). _system's blocked-router scans every `BLOCKED.md` under `~/Documents` and mirrors open items into Evan's todo dashboard, so nothing waits on him invisibly. Keep the file even when nothing is blocked — heading plus "nothing blocked right now" and zero `- [ ]` lines. Full rule: Evan's global `~/.claude/CLAUDE.md`.
<!-- /factotum:blocked-protocol -->

<!-- factotum:recl-standing-rules -->
**ROCRLL** — this project follows Requirements → Orchestrate → Check → Review → Loop → Ledger.

- **Requirements.** Draft/keep a `PRD.md` via interview — walk every branch, don't guess.
  The interview also produces the `TASKS.md` grouping and seeds the Ledger.
- **Orchestrate.** Default is linear. Fan out to subagents **only when a task group has ≥3
  genuinely independent tasks**; give each its **own git worktree**, merge back one at a
  time, and remove each worktree and its branch once merged or abandoned.
  **Precondition:** the project must be its own standalone git repo. Worktrees are for
  overlapping-file work — disjoint-file fan-out may use lighter same-tree partitioning.
  **Agents are hands, you're the head:** subagents write code in their worktrees; they never
  inspect raw data or make design/verdict calls — those escalate to the orchestrator.
- **Check.** TDD, test-first. **The human inspects the data; the agent never sees raw data.**
  Run Check **centrally at the orchestrator** at each merge join, not inside each worktree:
  **affected tests + lint + typecheck at each join; the full suite once, before the group's
  final merge to main.**
- **Review.** Independent adversarial review on **every merge to the main line**. Default
  reviewer: a fresh-context same-model subagent; escalate cross-model for high-stakes/security.
  **High-severity findings block, but the human adjudicates them against the primary source** —
  reviewers over-call; never auto-action a finding. Everything below high is advisory.
- **Loop.** Iterate.
- **Ledger.** Record every **decision with a real trade-off** (chose X, rejected Y, why) in a
  `DECISIONS.md` append log. The agent drafts the entry; the human confirms it.

**Guardrails (always on):** TDD-first · nothing external sent/merged/published/deployed
without explicit human approval · the agent never sees raw data · **no autonomous
(Ralph-style) self-feeding loops** · **prime directive — if anything is unclear, stop and ask.**

**Standard artifacts:** `PRD.md` · `TASKS.md` (parallel groups marked) ·
`AGENTS.md`/`CLAUDE.md` · `DECISIONS.md` · `BLOCKED.md`.

<!-- /factotum:recl-standing-rules -->
