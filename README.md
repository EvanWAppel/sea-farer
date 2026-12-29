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

Then open the address it prints. W/S for sail, A/D to steer, E to anchor and get to work, G to stop
or start work, F to go ashore at home, P to patch the hull, M for the whole chart, Space to pause,
1/2/3 for speed, Esc for everything else.

The boat is fastest with the wind behind it and can't sail within 45° of straight into it: the red
wedge on the compass. To go that way, zigzag.

The title page of the dev server also offers a test game, for trying things out: coin and home's
stores never run short in one, and its menu can raise your level. Any other copy of the game offers
it with `?test` on the address.

`pnpm bot` has a bot play 60 planets and reports how long the first weapon takes. `pnpm check` runs
every check in parallel. The first run also needs
`pnpm exec playwright install --only-shell chromium`.

## Read

- [`PRD.md`](./PRD.md): what the game is
- [`TASKS.md`](./TASKS.md): milestones and progress
- [`DECISIONS.md`](./DECISIONS.md): why it is that way
