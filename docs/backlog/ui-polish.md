# A designer's pass on the HUD and the pages

**Status: Ready,** with four questions of taste at the end. Each has a default: build that, and make it easy to change. Evan asked for it
2027-01-01 and hasn't seen the details. Build it after [Bigger pictures](big-pictures.md),
[Battles that do what you meant](battles.md) and [What opens the water](what-opens-the-water.md), which change the same pages.

## What the player sees

The same old paper and ink, tidied up by somebody who does it for a living. The ship's name is the biggest thing on her card. A hull
at 40% looks like a hull at 40%. The sea they are in has its name on a painted plate, and its colour follows them into every
harbour and conversation there. People speak in plain, large letters, with room for a long answer.

## Why

Evan, 2027-01-01: "It's improving, but could use a bit of a graphic designer's touch."

What is weak now, from every screen of the game at 1280 by 800:

- **Everything is a box.** A page is a box of boxes, with the same thin line round a heading, a level, an answer and a price.
- **Too many sizes.** The styles hold more than fifty font sizes, many of them a hair apart, and the HUD's gauges are under 13 pixels.
- **Italics mean nothing.** Headings, labels, jokes, notices and speech are all italic, so speech doesn't stand out.
- **Colour says two things.** Red is the enemy, damage, and also wherever the keyboard is, so an ordinary page looks like an error.
  The gauge of a ship at 40% is the same calm green as one at 100%.
- **Two looks for one job.** In a fight the chosen weapon and "End turn" are both solid black.
- **What can't be pressed can't be read.** It fades to 40%, and the reason why fades with it.
- **The edge of the screen cuts off notices** and the envoy's card on the right.
- **On a phone's width the compass card writes "right behind" one letter to a line.**

## Canon

- **Touches** P8. Every sea changes the chart, and every sea's entry says that buttons and gauges stay where they are. This keeps that: a sea
  changes one colour and nothing else about them.
- **Canon's open list has the HUD,** which Evan wants to talk about. This request settles how it looks. What else it should tell the
  player stays open, so nothing is added and nothing the player needs goes.
- It changes PRD §12 only where it says so below. Old paper, the instruments at the left, and the compass with the sea, day, depth,
  heading and wind all stay.

## The pictures

They show the arrangement, not the wording: the game's words stay as they are. Where a picture and this page differ, this page wins. Sizes are
for a window of 1280 by 720. The charts, edges, portrait and harbour strips in them are the game's own.

| Picture | What it shows |
|---|---|
| [hud-calm.jpg](ui-polish/hud-calm.jpg) | The HUD with nothing wrong |
| [hud-busy.jpg](ui-polish/hud-busy.jpg) | The HUD with everything wrong |
| [talk.jpg](ui-polish/talk.jpg) | A conversation |
| [market.jpg](ui-polish/market.jpg) | A harbour |
| [workshop.jpg](ui-polish/workshop.jpg) | The workshop, the busiest page |
| [fight.jpg](ui-polish/fight.jpg) | A fight, with the orders from [Battles that do what you meant](battles.md) |
| [seas.jpg](ui-polish/seas.jpg) | One card on four seas. The two dark charts are stand-ins for seas that aren't built. |
| [parts.jpg](ui-polish/parts.jpg) | Type, colours, buttons, icons and gauges |

[icons.svg](ui-polish/icons.svg) has the icons to use.

## The parts

Name each of these once, as a custom property in `src/styles.css`, and use the names everywhere. No other size or colour of text in the
interface.

### Type

Two families that were drawn to go together, both free to use and packed with the game, so that it looks the same on every computer
and asks nothing of a server: **Alegreya** for reading and names, **Alegreya Sans** for buttons, figures and labels. They come from
`@fontsource/alegreya` (400, 400 italic, 700) and `@fontsource/alegreya-sans` (500, 700), about 25 KB each. The old list of fonts stays
behind them as the fallback. Lettering on the chart doesn't change.

| Size | In rem | Line | For |
|---|---|---|---|
| 32 | 2 | 1.1 | The title of a page, and the speed. Bold. |
| 24 | 1.5 | 1.15 | Whoever is speaking, and a page's main heading. Bold. |
| 20 | 1.25 | 1.5 | Speech. Bold at 1.2 for a card's heading. |
| 17 | 1.0625 | 1.4 | Anything else to be read |
| 15 | 0.9375 | 1.35 | Buttons and figures, in Sans. Short notes, in Alegreya. |
| 13 | 0.8125 | 1.35 | Labels, in Sans. Nothing is smaller, but for the "Test game" tab and the letter on a key, which is 12. |

- **Upright is for speech, headings and facts. Italic is for asides:** the crew's remark on a place, or a stage direction in a conversation.
- Figures line up in columns (`tabular-nums lining-nums`). No small capitals.
- The player's own text size still multiplies all of it.

### Space

Use 4, 8, 12, 16, 24 and 32 pixels, in rem. A card has 12 above and below and 16 at the sides, and a page 24 and 32. Cards stand 12 apart, and 16 from
every edge of the window. Inside a card, things are set apart by space or by one thin line (the ink at 22%), not by a box. Only what can be pressed has a box.

### Colour

| Name | Value | For |
|---|---|---|
| Ink | `#2b3a42` | Words and the main button |
| Soft ink | `#56646b` | Labels, asides, and what can't be pressed |
| Sheet | `#faf3e4` | Every card and page, as now |
| Raised | `#fffaf0` | The row that is picked |
| Good | `#116a65` | The player's side, and what is going well |
| Low | `#865608` | What needs a look soon. New. |
| Bad | `#ac3818` | Harm and enemies, and nothing else |
| Plate, and the words on it | By sea | The one thing that changes |

Each of these has at least 4.5 to 1 against the sheet and against its darkest stain. The clear palette gets a Low of its own, which has to stay apart from its Good and Bad.
Nothing goes by colour alone.

### The sea's plate

- Each sea has two colours, in `src/content` with the rest of that sea: its plate and the words on it. A test checks that they have 4.5 to 1.
- The plate is in three places: behind the sea's name on the compass card, behind the harbour's name, and round a portrait.
- The Reasonable Sea is `#1d525e` with `#fffaf0`. Ur-Gamesh is `#184986` with `#ffebbe`, which are its lapis and its light.
- A later sea picks its own when it is built. One that hasn't picked yet has the Reasonable Sea's.
- The paper, type, buttons, gauges and their places are the same in every sea, and light even on a black chart. A card's burnt edge is what sets it
  off from any chart, so nothing else is needed.

### Buttons

| Kind | How it looks | Where |
|---|---|---|
| Main | Solid ink | One to a card or page, at most: what most people want next |
| Ordinary | A line of ink, 1.25 pixels | Everything else |
| Quiet | Underlined, no box | Not now, Put it aside, Abandon |
| Harm | A line and words in Bad | Attack, Take by force. Never the main one. |
| Chosen | A wash of Good and a bar of it down the left | One of several that stays picked, such as what to fire at |
| Can't | A dashed line, soft ink, the reason under it at full strength | Anything refused. It still takes the keyboard. |

- Under the mouse: a wash of ink at 10%. Held down: 20%. On a solid button, the ink lightens by as much.
- **Where the keyboard is:** 3 pixels of ink with a gap of 2, not red. On a plate, the ring is in the plate's own words colour.
- The key is always a small cap at the right end, never in brackets after the words.
- At least 36 pixels high, and 44 for an answer in a conversation. Only the small move buttons in the workshop are lower, at 26.
- [BURN IT DOWN](burn-it-down.md)'s button keeps its own look, which is the point of it.

### Gauges and icons

- A gauge is an icon, a bar 6 pixels high, the figure in bold, and its name. The figure comes before the name.
- **Low** is when half or less is left: Low's colour, notched. **Bad** is whenever the game gives an alarm now: Bad's colour, striped. The half is a number in
  `src/content`, for Evan to balance. Low is for hull, sails or engine, fuel and food. A full hold is the alarm it is now.
- A flagship has no gauge for what she doesn't use, so a ship under sail shows no fuel. In a list of several ships the dash stays, to keep the columns straight.
- Icons are 18 pixels, drawn with one line 1.75 thick, and always have a word or a figure beside them. The pause button is the one exception, and
  its name is still read out.

## Screen by screen

### The HUD

Three cards at the left, where there are up to five. They are still 19.25 rem wide.

1. **You and your ship.** One card for what are now the level card and the flotilla. Its top line is the level with its bar, the number of islands, and
   the coin. Each keeps the key and the page it opens now. An island in trouble comes next, in a band of pale red with the warning icon. Then the flotilla's name, small, and
   the ship's name, large. Then the gauges, then what she is doing and the food. With more ships, the list opens and scrolls as it does now.
2. **Where you are.** The name at the left, what it is at the right, and the crew's name for it underneath. One button to a row, across the
   card, so none wraps. The aside goes first if the window is short. Two places at once are two cards, as now.
3. **The compass.** The sea and day on the plate. The dial grows from 86 to 104 pixels. The speed is the largest figure on the HUD, with its bar under it
   and the heading at the right, then what she is doing, the wind and the depth, a line each.

At the right:

- **Pause, speed and menu** are one strip, without boxes.
- **Notices** are 320 pixels wide and stop 16 short of the edge. Each has an icon and a stripe down its left: a warning is Bad with the warning icon, a tip is Good with the lamp, and news is
  ink with the letter. The words are upright. What is urgent comes first, and the rest wait as they do now.
- **An envoy or an offer** is the same width, with the words at 17 and the answers below.

### Conversations

It keeps the layout of [Bigger pictures](big-pictures.md) and dresses it.

- Who is speaking is at the top left, with how they feel about the player under it. The portrait is square, with a thin line round it, on the sea's plate. Under it are the island, its sea and the crew's name for it.
- **Room for longer lines.** Speech is 20 pixels, upright, at most 60 letters to a line. At 1280 by 720 about 80 words and four answers
  show whole, or 110 words and two. A longer turn scrolls.
- **One turn at a time.** What they said just before stays above, smaller and in soft ink. Anything earlier goes, and so does that if the
  new turn needs the room.
- **The answers stay put** at the bottom left, each with a number key, and only the words above them scroll. "Go on" has the same place.
- **For when people speak aloud:** each turn is a piece of its own, with its speaker known, and the line that has the speaker's name keeps 44 pixels free at its right for a
  button to hear it again. No button yet.
- Buying the island and taking it by force go below everything, side by side, under one thin line. Force is a Harm button.
- A boat hailed at sea has no portrait, so its page keeps its width and takes the type, buttons and gauges.

### Harbours and the workshop

- The name goes on the plate at the top, and the picture of the harbour runs on from it, 84 pixels high, drawn to fit. It still shows what has been built.
- Tabs are words with a thick line under the one that is open.
- **The market.** Coin and hold are in its heading. Rows are 34 high. "Cheap" has an arrow down in Good, and "dear" an arrow up in Low. What the player has none of shows its price without a box.
- **The workshop.** The forty-eight small move buttons lose their boxes until the mouse or the keyboard is in their row. Their words always show, and on a touch screen the boxes do too.
- The queue has what is in hand on a raised row with a bar of Good, and the rest on lines.

### A fight

- Who is winning is at the top of the panel, in words, then both sides next to each other with the same three gauges.
- The orders are in three groups, each with a label: steer, fire at, or do this instead. What can't be done now stays in its place.
- Ending the turn is the only solid button. It is always at the bottom, across the panel.
- On a short window the orders scroll and that button doesn't. With several ships a side, each ship other than the one in hand is one line.

### The other pages

The empire, the powers, captains, the record, the menu, help, settings, the title page, cards that come up by themselves and the prizes after a fight take the same parts and no new
layout, but for these:

- **Powers.** A single order is as high as an ordinary button, not as high as the page.
- **The record.** The keyboard's ring goes round the choice that has it, not round half the page.
- **The menu.** Its four groups of buttons stay. Keys are drawn as caps, and grouped by sailing, ashore and pages.
- **The empire.** An island in trouble uses Bad, and a grumbling one Low.

## The order to build it

Each part leaves the game whole, so a night can end after any of them. All in one pull request.

1. Type, space, colours, buttons and gauges, across every page.
2. The HUD.
3. The sea's plate, and conversations.
4. Harbours and the workshop.
5. The fight.
6. The other pages.

## Out of scope

- The chart and its lettering, portraits, sound and the "Test game" tab.
- Any word the player reads, except a label that an icon or a heading has made unnecessary.
- New facts on the HUD, new keys, and controls made for a phone.
- A look of its own for any sea, beyond its plate.
- An icon for every good.
- Voices.

## Done when

- A test reads the styles and finds no size of text outside the six, but for the two exceptions, and no colour of text outside the table.
- A test checks every colour on the sheet, and every sea's two, for 4.5 to 1. That includes buttons that can't be pressed, and the clear palette.
- Every page in `e2e/screens.ts` has been pictured before and after, in the Reasonable Sea and, for those at sea, Ur-Gamesh, and somebody other than the builder has looked at them side by side.
- At 1280 by 720, at a phone's width (390), at 1920 by 1080 and at 200% text, nothing is cut off, covers an answer or wraps a letter at a time.
- The HUD with everything wrong at once still leaves the ship and the middle of the chart in sight.
- One turn of 80 words with four answers shows whole at 1280 by 720.
- Everything that could be done by keyboard still can, with the same keys, and is read out as it was. "Stronger patterns" and a computer set to more contrast still get plain cards.
- A frame at sea costs no more than it did, and the game opens without a flash of another font.
- `DECISIONS.md` has the type and the plate, and PRD §12 has a line on each.
- Evan has sailed both seas with it.

## For Evan to settle

Nobody waits for these. Build the default.

| Question | The default |
|---|---|
| Is Alegreya the right face? Evan's Mac shows Iowan Old Style now, and a Windows computer shows something else. | Alegreya. It is one line to change. |
| One colour for each sea, or should the paper itself change too, such as clay cards in Ur-Gamesh? | One colour |
| Do burnt edges stay on everything, or only on pages, with cleaner cards at sea? | Everything |
| May a ship under sail lose the empty fuel gauge? | Yes |
