# Tonight

What to build while Evan is asleep, in order. It adds nothing to the backlog: every step is an entry that is already
**Ready**, and `AGENTS.md`, `CLAUDE.md` and [canon](../canon/README.md) hold as usual. Last checked 2027-01-01.

## To start it

Evan pastes this to Claude Code in `~/Documents/sea-farer`:

> Work through docs/backlog/tonight.md on the latest main, from the first step that isn't done, and follow its rules. I'm
> asleep, so don't wait for an answer. You may push the branches it names and open their pull requests. Don't merge or
> deploy anything. After each step, fetch main, merge it in and read the file again in case it has grown. Stop at the end of the list and leave me the morning note.

## Before the first step

1. Fetch `main` and check that it has `ur-gamesh-people.md`, `big-pictures.md`, `stopovers.md` and `what-opens-the-water.md` in this folder. If one is
   missing, a pull request wasn't merged. Skip the steps that need it and say so in the morning note.
2. A step is done if its entry says **Done** on `main`, or if its branch has an open pull request. Don't build it twice.
   If the earlier steps are still waiting to be merged, carry on from the last of their branches.

3. After each step, fetch `main` again, merge it into your branch and read this file afresh. Evan may have merged more steps
   since you began.

## The steps

| Step | Build | Branch | Needs | Stop short of |
|---|---|---|---|---|
| 1 | [Ur-Gamesh, again](ur-gamesh-people.md), with the parts of [People remember](people-remember.md) it uses | `night/1-people` | Nothing | Every other sea. Clara is the only person outside Ur-Gamesh who changes. |
| 1b | [Saying more](saying-more.md), the longer lines for Ur-Gamesh | `night/1b-words` | Step 1. If you first read this after step 2 or later, do it next. | Other seas' lines. They are built with their seas. |
| 1c | [Saying more at sea](saying-more-at-sea.md), the longer lines for boats, captains, envoys and event cards | `night/1c-sea-words` | Nothing. If you first read this after step 2 or later, do it next. | Any line the entry doesn't list |
| 2 | [Bigger pictures](big-pictures.md) | `night/2-pictures` | Step 1, which changes the same pages | If nothing here can draw, build the layout, leave the faces and say so. |
| 3 | [The player's gender](player-gender.md) | `night/3-gender` | Nothing | Sarnai, who comes with Tena |
| 4 | [Battles that do what you meant](battles.md) | `night/4-battles` | Nothing | The review's proposals. List them in [Questions for Evan](../QUESTIONS.md#22-what-should-the-warning-show-during-a-fight-at-the-machine) and build none of them. |
| 5 | [What opens the water](what-opens-the-water.md) | `night/5-water` | Step 1, which changes the same shops | New sellers, other prices, how the deep is reached, and the leviathan's parts |
| 5b | [A designer's pass on the HUD and the pages](ui-polish.md) | `night/5b-ui` | Steps 2, 4 and 5, which change the same pages. If you first read this after step 6 or later, do it next. | New facts on the HUD, and any change of wording. |
| 6 | [LOOSI IS A GREAT RIDE](great-ride.md) | `night/6-signs` | Nothing | Whatever waits for The Bleeding Edge or The Asylum. Until Loosi can be told, the signs keep their first rate. |
| 7 | [The trade network](trade-network.md) | `night/7-network` | Nothing. It is the largest step, and it takes the old hauling orders out. | Pen friends, in People remember |
| 8 | [Stopovers](stopovers.md) | `night/8-stopovers` | Step 5, whose crossing rules it follows. After step 7, its islands bring their links. Without it, D-145 holds. | Any culture. Never run it beside other work on the map. |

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
- **Keep `BLOCKED.md` true.** Add each route to [What to play](../PLAY.md) and missing pictures to [the picture list](../PORTRAITS.md). Keep the summary links current.

## When something is unclear

Evan can't answer until morning. Don't wait, and don't guess at anything that is Evan's.

| What it is | What to do |
|---|---|
| The entry is silent on something small and easy to change, such as a size, a place on the page or a start value | Choose the plainest answer, record it in `DECISIONS.md` as *draft for Evan*, and carry on |
| It would change the story, a character, a line of Evan's, a choice and its effects, or what the player can do | Leave that part out. Put the question in [Questions for Evan](../QUESTIONS.md) with a recommended answer, and finish the rest of the step if it stands without it |
| It breaks a canon rule, or two entries disagree | Leave that part out. Name the rule or both entries in [Questions for Evan](../QUESTIONS.md) and flag any blocking canon conflict in `BLOCKED.md` |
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
- **The deep and the inner seas,** which wait for the same reason. Then come [the way into the deep](reaching-the-deep.md), after
  four warlords' seas, and [the way into the inner seas](breaking-in.md), after the deep seas that are written.
- **[Things that matter in another sea](things-between-seas.md)** go in with whichever of their two seas is built second.
- **The rest of how the player progresses round the map.** Step 5 is the only part that is settled. Evan is still being
  interviewed about prices, who sells what, things and people that travel between seas, and the hub.
- **[A leviathan in eight parts](leviathan-parts.md)** is a Draft. Leviathans are built as they are today.
- **The fifteen new cultures.** They wait for Evan to play step 1, like the seas. [Not Amused](not-amused.md) and
  [Up to the Hilt](up-to-the-hilt.md) are Ready and can follow then, after step 8 and BURN IT DOWN. The rest are Drafts or aren't written.
- Anything in `IDEAS.md`, and any open question in [Questions for Evan](../QUESTIONS.md) or `BLOCKED.md`.
