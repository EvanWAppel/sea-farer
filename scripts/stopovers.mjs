// node scripts/stopovers.mjs
import "../test/helpers/resolve-ts.mjs";

const { embark } = await import("../src/sim/game.ts");
const { STOPOVERS } = await import("../src/content/tuning.ts");
const { crossingTimes, crossings } = await import("../src/bot/crossings.ts");
const game = embark("hours");
const { regions } = game.world;
const stops = regions.filter((r) => r.ring === "stopover");
const rim = crossings(game.world);
for (const [i, [a, b]] of STOPOVERS.gaps.entries()) {
  const from = regions[a],
    to = regions[b],
    stop = stops[i];
  const kind =
    from.ring === "inner" ? "leviathan" : rim.find((l) => l.from === from && l.to === to).kind;
  const times = (start, end) => crossingTimes(game, { from: start, to: end, kind }).median;
  const first = times(from, stop),
    second = times(stop, to);
  if (!Number.isFinite(first + second)) throw Error("incomplete crossing");
  console.log(
    `| ${from.name} | ${stop.name} | ${to.name} | ${kind} | ${first.toFixed(1)} | ${second.toFixed(1)} |`,
  );
}
