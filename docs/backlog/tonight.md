# Tonight

What to build while Evan is asleep, in order. It adds nothing to the backlog: every step is an entry that is already
**Ready**, and `AGENTS.md`, `CLAUDE.md` and [canon](../canon/README.md) hold as usual. Last checked 2027-01-01.

## To start it

Evan pastes this to Claude Code in `~/Documents/sea-farer`:

> Work through docs/backlog/tonight.md on the latest main, from the first step that isn't done, and follow its rules. I'm
> asleep, so don't wait for an answer. You may push the branches it names and open their pull requests. Don't merge or
> deploy anything. Stop at the end of the list and leave me the morning note.

## Before the first step

1. Fetch `main` and check that it has `ur-gamesh-people.md`, `big-pictures.md` and `stopovers.md` in this folder. If one is
   missing, a pull request wasn't merged. Skip the steps that need it and say so in the morning note.
2. A step is done if its entry says **Done** on `main`, or if its branch has an open pull request. Don't build it twice.
   If the earlier steps are still waiting to be merged, carry on from the last of their branches.

## The steps

| Step | Build | Branch | Needs | Stop short of |
|---|---|---|---|---|
| 1 | [Ur-Gamesh, again](ur-gamesh-people.md), with the parts of [People remember](people-remember.md) it uses | `night/1-people` | Nothing | Every other sea. Clara is the only person outside Ur-Gamesh who changes. |
| 2 | [Bigger pictures](big-pictures.md) | `night/2-pictures` | Step 1, which changes the same pages | If nothing here can draw, build the layout, leave the faces and say so. |
| 3 | [The player's gender](player-gender.md) | `night/3-gender` | Nothing | Sarnai, who comes with Tena |
| 4 | [Battles that do what you meant](battles.md) | `night/4-battles` | Nothing | The review's proposals. Put the list in `BLOCKED.md` and build none of it. |
| 5 | [LOOSI IS A GREAT RIDE](great-ride.md) | `night/5-signs` | Nothing | Whatever waits for The Bleeding Edge or The Asylum. Until Loosi can be told, the signs keep their first rate. |
| 6 | [The trade network](trade-network.md) | `night/6-network` | Nothing. It is the largest step, and it takes the old hauling orders out. | Pen friends, in People remember |
| 7 | [Stopovers](stopovers.md) | `night/7-stopovers` | Nothing. After step 6, its islands bring their links. Without it, D-145 holds. | Any culture. Never run it beside other work on the map. |

Then stop. Don't take the next thing from the backlog.

Step 1 comes first because Evan wants to play it before any other sea is built or changed to match. The rest are worth
having whatever Evan says about it.

## How to work

- **One step at a time, one branch and one pull request each.** Start each branch from the last finished one, because
  several steps change the saved game. Every pull request goes into `main`, names the one it sits on, and says to
  merge in order with "Create a merge commit".
- **Finish a step before starting the next:** built test first, reviewed by somebody who didn't build it, `pnpm check`
  passed once, entry marked **Done** in its file and in the [backlog table](README.md), pull request open. Evan can then stop
  after any step and keep what is there.
- **If time is running out,** don't start another step. Leave an unfinished one on its branch without a pull
  request, and say in the morning note what is left.
- **If a step can't be finished,** start the next from the last finished branch, not from the broken one.
- **Review findings:** fix what a failing test proves. List the rest in the pull request for Evan.
- **Every number is provisional.** Evan balances later. Keep them in `src/content`, take the entry's where it has one, and
  don't spend the night tuning.
- **Keep `BLOCKED.md` true.** Each step adds a line saying how to play it, and mends any line it makes out of date.

## When something is unclear

Evan can't answer until morning. Don't wait, and don't guess at anything that is Evan's.

| What it is | What to do |
|---|---|
| The entry is silent on something small and easy to change, such as a size, a place on the page or a start value | Choose the plainest answer, record it in `DECISIONS.md` as *draft for Evan*, and carry on |
| It would change the story, a character, a line of Evan's, a choice and its effects, or what the player can do | Leave that part out. Put the question in `BLOCKED.md` with a recommended answer, and finish the rest of the step if it stands without it |
| It breaks a canon rule, or two entries disagree | Leave that part out, and name the rule or both entries in `BLOCKED.md` |
| The step makes no sense without the answer | Leave the step, log it, and go on to the next one that doesn't need it |
| It would merge, deploy, delete, spend money or reach anything outside this repository, beyond the branches and pull requests above | Don't |

## The morning note

One message, and the same text in the last pull request: which steps are done, with their links in the order to merge; what to play
first, and how to get to it; each question that waits for Evan, with the recommended answer; and what was left unfinished.

## Not tonight

- **Any other sea.** They wait until Evan has played step 1 and said whether the others should follow. After that:
  1. [BURN IT DOWN](burn-it-down.md)'s button with [The Reasonable Sea](reasonable-sea.md), which uses it. The stamp comes with Kopekiya.
  2. [Tena](tena.md), which needs step 3.
  3. [Mai Tai Town](mai-tai-town.md), then [Free Frunkle](free-frunkle.md).
  4. [Kopekiya](kopekiya.md), which needs step 3.
  5. [Greenwood](greenwood.md), and then the warlords' seas. [Blue Murder](blue-murder.md) needs Tena and Mai Tai Town.
- **The deep and the inner seas.** Their entries wait until those waters can be reached the way canon says (O3, O4). No
  entry covers that yet.
- **How the player progresses round the map:** what opens each crossing, what is sold where and at what level. Evan is
  still being interviewed. Leave the crossings, the prices of hulls and engines and where they are sold as they are.
- **The fifteen new cultures.** None is ready.
- Anything in `IDEAS.md`, and any open question in `BLOCKED.md`.
