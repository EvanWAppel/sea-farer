# Sea Farer

You start with a sailboat and nothing in the hold. The planet is a flat disc whose sea pours off
the edge, and by the end of the game you own it.

A single-player browser game about sailing, gathering, crafting, fighting on hexes and holding
territory. In early development.

## Play

```
pnpm install
pnpm dev
```

Open [localhost:5173](http://localhost:5173). W/S for sail, A/D to steer, E to anchor and get to work, G to stop
or start work, F to go ashore at home, P to patch the hull, M for the whole chart, Space to pause,
1/2/3 for speed, Esc for everything else.

In the Reasonable Sea, click your ship or a captain's ship, then click a destination for half
ahead or double-click for full ahead. Use **Resume orders** to put a captain back on a route.

Once you claim a local island, go home and open **Ship → Assign route** beside a spare ship.
**Shipping routes** shows the fleet and stores. Choose **Repeating route** to deliver a fixed
amount or top up to a target at each stop. Choose **Build a workshop** to send the missing
planks and metal and start construction automatically. A suspended loop resumes afterwards.

The boat is fastest with the wind behind it and can't sail within 45° of straight into it: the red
wedge on the compass. To go that way, zigzag.

The title page of the dev server also offers a test game, for trying things out: coin and home's
stores never run short in one, and its menu can raise your level. Any other copy of the game offers
it with `?test` on the address.

`pnpm bot` has a bot play 60 planets and reports how long the first weapon takes. `pnpm check` runs
every check in parallel. The first run also needs
`pnpm exec playwright install --only-shell chromium`.

## Two local games

Start the stable server and the dev server in separate terminals. Use the same browser
profile for both. The start screen shows the release number and a **Stable** or **Dev** label.
Both builds share five games and a separate test game. Add `?test` on stable for the test game.

| Command | Address | What changes |
| --- | --- | --- |
| `pnpm dev` | [localhost:5173](http://localhost:5173) | Vite updates the page as you edit. |
| `pnpm prod` | [localhost:4173](http://localhost:4173) | Serves the last promoted build. Refresh to pick up a promotion. |
| `pnpm promote` | Local files only | Builds the current working tree and replaces the stable game on success. |

Both servers listen on localhost and stop if their port is taken. A fresh checkout needs one
`pnpm promote` before `pnpm prod`. Once you have a stable copy, run `pnpm promote` only when
you want to replace it. A failed build leaves the previous game playable.

Open [dev](http://localhost:5173/) once to bring over older dev saves. It copies them into
empty places, keeps the originals and offers recovery if there is a conflict or no room.
The address then changes to `localhost:4173/dev.html` so both pages can use the same browser
storage. Dev still loads its live modules from port 5173. Stable runs on its own. Without
the stable server, [the original dev library](http://localhost:5173/?original) is separate.

The fleet pin (`pnpm promote fleet`) takes gameplay from commit `2315643` and builds it with
the current save reader. The commit must be available locally. This pin reads version 19 and
older saves. Stable asks before taking over a dev game. It parks harvesting and pursuits and
suspends independent trade. A ship at sea on a market run may finish its crossing, without
making a purchase or sale. Orders resume in dev unless replaced. A captain's remote hail
ends on entering stable. Starting a game in a second tab stops the first tab saving to it. To test this pin
with both servers up, run `pnpm exec playwright test -c test/live/playwright.config.ts`.

The stable preview uses `.play/published/` and starts without compiling the game or loading its
Vite configuration. Regular builds and browser tests use `dist/`. Promotion switches the start
page in one step and retains older assets for tabs already open. These local copies are ignored
by Git. None of these commands deploys the game.

## Read

- [`PRD.md`](./PRD.md): what the game is
- [`TASKS.md`](./TASKS.md): milestones and progress
- [`DECISIONS.md`](./DECISIONS.md): why it is that way
