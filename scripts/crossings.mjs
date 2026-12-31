// node scripts/crossings.mjs [generated planet name]
import "../test/helpers/resolve-ts.mjs";

const { embark, newGame } = await import("../src/sim/game.ts");
const { crossings, crossingTimes } = await import("../src/bot/crossings.ts");
const game = process.argv[2] ? newGame(process.argv[2]) : embark("hours");
console.log("From To Hull Median(s) P90(s) Route");
for (const leg of crossings(game.world)) {
  const { median: seconds, p90 } = crossingTimes(game, leg);
  const { from, to, kind } = leg;
  console.log(from.id, to.id, kind, seconds.toFixed(1), p90.toFixed(1), from.name, "→", to.name);
  if (kind !== "leviathan" && (seconds < 165 || seconds > 315)) process.exitCode = 1;
}
