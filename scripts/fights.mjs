// Balance report for fights: the opponent plays itself thousands of times, on several cores.
//   pnpm fights [fights for each line, each way=90] [muskets|equal|arms|strength|foolish|twos|threes|odds|rivals|machine ...]
// Without a part it runs them all, which takes several minutes.
import { cpus } from "node:os";
import { fileURLToPath } from "node:url";
import { isMainThread, parentPort, Worker, workerData } from "node:worker_threads";
import { build } from "vite";

const outDir = "node_modules/.cache/fights";
const skiff = (hands, more) => ({ hull: "skiff", hands, ...more });
const cutter = (hands, more) => ({ hull: "cutter", hands, ...more });

/** Hulls that take more than muskets: a full crew, and how many arms fit. */
const HULLS = {
  cutter: [10, 2],
  sloop: [16, 2],
  brig: [26, 3],
  frigate: [45, 4],
  leviathan: [80, 6],
};
const BIG = Object.keys(HULLS);
const ship = (hull, ...gear) => ({ hull, hands: HULLS[hull][0], gear });
/** A full crew with these arms, and guns in whatever room is left. Nobody can use more than 5. */
const gunner = (hull, ...arms) =>
  ship(hull, ...arms, ...Array(Math.min(5, HULLS[hull][1] - arms.length)).fill("guns"));

const equals = [
  ["skiff 3 v 3", skiff(3), skiff(3)],
  ["skiff 5 v 5", skiff(5), skiff(5)],
  ["cutter 6 v 6", cutter(6), cutter(6)],
  ["cutter 10 v 10", cutter(10), cutter(10)],
];
const uneven = [
  ["1.5: skiff 3 v 2", skiff(3), skiff(2)],
  ["1.5: cutter 6 v 4", cutter(6), cutter(4)],
  ["1.5: cutter 9 v 6", cutter(9), cutter(6)],
  ["1.25: skiff 5 v 4", skiff(5), skiff(4)],
  ["1.25: cutter 10 v 8", cutter(10), cutter(8)],
  ["2: cutter 10 v 5", cutter(10), cutter(5)],
  ["skiff 5 v cutter 5", skiff(5), cutter(5)],
];
const others = [
  ["v trader, skiff 3 v 3", skiff(3), skiff(3, { kind: "trader" })],
  ["v trader, unarmed", skiff(3), skiff(3, { kind: "trader", unarmed: true })],
  ["v weak trader, 5 v 3", skiff(5), skiff(3, { kind: "trader" })],
  ["you unarmed, skiff 3 v 3", skiff(3, { unarmed: true }), skiff(3)],
];

/** Several a side: for each, a few ships that each side has one of, or the first so many of. */
const crews = {
  skiffs: [skiff(4), skiff(4), skiff(4)],
  cutters: [cutter(8), cutter(8), cutter(8)],
  "guns too": [gunner("sloop", "muskets"), gunner("sloop", "muskets"), gunner("sloop", "muskets")],
  mixed: [gunner("brig", "muskets"), ship("sloop", "muskets", "grapnels"), cutter(9)],
  big: [gunner("frigate", "muskets"), gunner("brig"), gunner("brig", "muskets")],
};
const melees = (...sides) =>
  sides.flatMap(([a, b]) =>
    Object.entries(crews).map(([name, all]) => ({
      name: `${a} v ${b}, ${name}`,
      you: all.slice(0, a),
      them: all.slice(0, b),
      several: true,
    })),
  );

/** The player's ships at the hub, against whoever is waiting there for ships like those. */
const downTo = (what) =>
  [1, 2, 3].flatMap((n) =>
    Object.entries(crews).map(([name, all]) => ({
      name: `${n}, ${name}`,
      you: all.slice(0, n),
      them: all.slice(0, n),
      several: true,
      what,
    })),
  );

const thinking = ([name, you, them]) => ({ name, you, them, style: "thinking" });
/** Close calls need more fights to call. */
const close = (line) => ({ ...thinking(line), times: 4 });
const bothWays = ([name, a, b]) => [thinking([name, a, b]), thinking([`  the other way`, b, a])];

/** The same ship with as few hands as make it this strong. */
function thinned(ship, strength, strengthFor) {
  const crews = Array.from({ length: ship.hands }, (_, i) => ({ ...ship, hands: i + 1 }));
  const off = (crew) => Math.abs(Math.log(strengthFor(crew) / strength));
  return crews.reduce((a, b) => (off(b) < off(a) ? b : a));
}

/** Every line of the report by part, each fought once with you moving first and once with them. */
const linesOf = (strengthFor) => ({
  twos: melees([2, 2]),
  threes: melees([3, 3]),
  odds: melees([2, 1], [3, 1], [3, 2]),
  rivals: downTo("rivals"),
  machine: downTo("machine"),
  muskets: [
    ...equals.map(close),
    ...uneven.flatMap(bothWays),
    ...others.map(thinking),
    ...["all at the crew", "all at the sails", "always boarding"].flatMap((style) =>
      [equals[0], equals[3]].map(([name, you, them]) => ({
        name: `${style}, ${name}`,
        you,
        them,
        style,
      })),
    ),
  ],
  equal: BIG.flatMap((hull) =>
    [
      [`${hull}, muskets and guns`, gunner(hull, "muskets")],
      [`${hull}, guns`, gunner(hull)],
      [`${hull}, muskets and grapnels`, ship(hull, "muskets", "grapnels")],
    ].map(([name, both]) => close([name, both, both])),
  ),
  arms: BIG.flatMap((hull) => {
    const boarder = ship(hull, "muskets", "grapnels");
    const line = (name, you, them) => thinking([`${hull}: ${name}`, you, them]);
    return [
      line("guns v muskets", gunner(hull), ship(hull, "muskets")),
      line("guns v muskets, grapnels", gunner(hull), boarder),
      line("both v muskets, grapnels", gunner(hull, "muskets"), boarder),
      line("both v guns", gunner(hull, "muskets"), gunner(hull)),
      line("one gun v grapnels", ship(hull, "muskets", "guns"), boarder),
      line("one gun v chaser", ship(hull, "muskets", "guns"), ship(hull, "muskets", "chaser")),
      line("chaser v grapnels", ship(hull, "muskets", "chaser"), boarder),
    ];
  }),
  strength: [
    ...BIG.flatMap((hull) => [
      [`1.5: ${hull}, muskets`, ship(hull, "muskets"), ship(hull, "muskets")],
      [`1.5: ${hull}, both`, gunner(hull, "muskets"), gunner(hull, "muskets")],
      [`1.5: ${hull}, guns v both`, gunner(hull), gunner(hull, "muskets")],
    ]),
    ...BIG.slice(1).map((hull, i) => [
      `1.5: ${hull} v ${BIG[i]}, both`,
      gunner(hull, "muskets"),
      gunner(BIG[i], "muskets"),
    ]),
    ...BIG.slice(1).map((hull, i) => [
      `1.5: ${BIG[i]} v ${hull}, both`,
      gunner(BIG[i], "muskets"),
      gunner(hull, "muskets"),
    ]),
  ].map(([name, a, b]) => thinking([name, a, thinned(b, strengthFor(a) / 1.5, strengthFor)])),
  foolish: BIG.flatMap((hull) =>
    ["all at the hull", "all at the sails", "always boarding"].map((style) => ({
      name: `${style}, ${hull}`,
      you: gunner(hull, "muskets"),
      them: gunner(hull, "muskets"),
      style,
    })),
  ),
});

const [n = "90", ...asked] = process.argv.slice(2);
const load = () => import(new URL(`../${outDir}/duel.js`, import.meta.url).href);

if (isMainThread) {
  await build({
    logLevel: "error",
    build: { ssr: "src/bot/duel.ts", outDir, emptyOutDir: true },
  });
  const { strengthFor } = await load();
  const parts = linesOf(strengthFor);
  for (const part of asked) if (!(part in parts)) throw new Error(`no part called ${part}`);
  for (const part of asked.length > 0 ? asked : Object.keys(parts)) {
    const started = performance.now();
    (parts[part][0].several ? reportCompany : report)(
      parts[part],
      await fought(part, Number(n)),
      strengthFor,
    );
    console.log(`(${part}, ${((performance.now() - started) / 1000).toFixed(0)} s)\n`);
  }
  console.log("Edge: points gained by moving first. Lost: share of the winner's crew.");
  console.log("Strength: how many times theirs yours is said to be.");
} else {
  const { descend, duels, planet, strengthFor, melee, STYLES } = await load();
  const { part, from, to } = workerData;
  const game = planet(`fights-${from}`);
  /** The same, with the time the player's side takes to think about each ship's turn, in ms. */
  const fightAll = (game, name, { you, them, what }, first) =>
    Array.from({ length: to - from }, (_, i) => {
      const turns = new Map();
      const timed = (game, who) => {
        // Its own time and nobody else's, or a busy computer would make it look slow.
        const began = process.threadCpuUsage();
        const act = STYLES.thinking(game, who);
        const { user, system } = process.threadCpuUsage(began);
        const key = `${game.battle.round} ${who}`;
        turns.set(key, (turns.get(key) ?? 0) + (user + system) / 1000);
        return act;
      };
      const seed = `${name}-${from + i}`;
      const result = what
        ? descend(game, seed, you, what, timed)
        : melee(game, seed, you, them, first, timed);
      return { ...result, turns: [...turns.values()] };
    });
  parentPort.postMessage(
    linesOf(strengthFor)[part].map(({ times = 1, ...line }, i) =>
      Object.fromEntries(
        ["you", "them"].map((first) => [
          first,
          line.several
            ? fightAll(game, `${i}-${first}`, line, first)
            : duels(game, `${i}-${first}`, { ...line, first }, from * times, to * times),
        ]),
      ),
    ),
  );
}

/** Every fight of a part: for each line, those you began and those they did. */
async function fought(part, n) {
  const crews = Math.max(1, Math.min(2, cpus().length - 2));
  const shares = await Promise.all(
    Array.from(
      { length: crews },
      (_, w) =>
        new Promise((resolve, reject) => {
          const from = Math.floor((n * w) / crews);
          const data = { part, from, to: Math.floor((n * (w + 1)) / crews) };
          const worker = new Worker(fileURLToPath(import.meta.url), { workerData: data });
          worker.on("message", resolve);
          worker.on("error", reject);
        }),
    ),
  );
  return shares[0].map((_, i) =>
    ["you", "them"].map((first) => shares.flatMap((s) => s[i][first])),
  );
}

function report(lines, results, strengthFor) {
  const share = (all, test) => `${Math.round((all.filter(test).length / all.length) * 100)}%`;
  const wins = (all) => (all.filter((r) => r.winner === "you").length / all.length) * 100;
  const mean = (all, of) => all.reduce((sum, r) => sum + of(r), 0) / all.length;
  const row = (name, ...cells) =>
    console.log(name.padEnd(36) + cells.map((c) => String(c).padStart(9)).join(""));
  const hows = ["struck", "sunk", "boarded", "fled", "unfinished"];
  row("", "strength", "you win", "edge", "rounds", "lost", ...hows.slice(0, 4), "stuck");
  lines.forEach(({ name, you, them }, i) => {
    const [first, second] = results[i];
    const all = [...first, ...second];
    row(
      name,
      (strengthFor(you) / strengthFor(them)).toFixed(2),
      `${wins(all).toFixed(1)}%`,
      (wins(first) - wins(second)).toFixed(1),
      mean(all, (r) => r.rounds).toFixed(1),
      `${Math.round(mean(all, (r) => r.lost) * 100)}%`,
      ...hows.map((how) => share(all, (r) => r.how === how)),
    );
  });
}

/** Several a side: who wins, how soon, and how long it takes to think of. */
function reportCompany(lines, results, strengthFor) {
  const row = (name, ...cells) =>
    console.log(name.padEnd(20) + cells.map((c) => String(c).padStart(10)).join(""));
  row(
    "",
    "strength",
    "you win",
    "edge",
    "rounds",
    "over 10",
    "lost",
    "stuck",
    "ms",
    "ms, 99%",
    "by work",
  );
  const sum = (fits) => fits.reduce((all, fit) => all + strengthFor(fit), 0);
  lines.forEach(({ name, you, them, what }, i) => {
    const [first, second] = results[i];
    const all = [...first, ...second];
    const wins = (some) => (some.filter((r) => r.winner === "you").length / some.length) * 100;
    const turns = all.flatMap((r) => r.turns).sort((a, b) => a - b);
    row(
      name,
      // At the hub they are matched to yours, and yours always go first: the edge is only luck.
      what ? "matched" : (sum(you) / sum(them)).toFixed(2),
      `${wins(all).toFixed(1)}%`,
      (wins(first) - wins(second)).toFixed(1),
      (all.reduce((n, r) => n + r.rounds, 0) / all.length).toFixed(1),
      `${Math.round((all.filter((r) => r.rounds > 10).length / all.length) * 100)}%`,
      `${Math.round((all.reduce((n, r) => n + r.lost, 0) / all.length) * 100)}%`,
      all.filter((r) => r.how === "unfinished").length,
      (turns.reduce((n, t) => n + t, 0) / turns.length).toFixed(1),
      turns[Math.floor(turns.length * 0.99)].toFixed(1),
      `${Math.round((all.filter((r) => r.how === "tended").length / (all.length || 1)) * 100)}%`,
    );
  });
}
