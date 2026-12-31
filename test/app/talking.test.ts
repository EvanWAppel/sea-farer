import { describe, expect, it } from "vitest";
import { portLine } from "../../src/app/hearsay";
import {
  boatToHail,
  gossipLine,
  newsLine,
  openingLine,
  partedLine,
  rumourLine,
  stoodUpLine,
} from "../../src/app/talking";
import { MEETING_WORDS } from "../../src/content/boats";
import { AT_SEA } from "../../src/content/captain-words";
import { GOODS, type Good } from "../../src/content/goods";
import { NEWS, type NewsId } from "../../src/content/powers";
import { type Game, newGame, obey } from "../../src/sim/game";
import { bandOrHub, landOf } from "../../src/sim/regions";
import type { Boat } from "../../src/sim/state";
import { command } from "../helpers/captains";
import { seaOf } from "../helpers/difficulty";
import { addBoat, meet } from "../helpers/fight";
import { gameInPort } from "../helpers/ports";

const alongside = (kind: Boat["kind"], by: "you" | "them" = "you"): Game => {
  const game = newGame("talk");
  const boat = addBoat(game, kind);
  return meet(game, boat, { by, toll: by === "them" ? 9 : null });
};
/** Everything said over many meetings, a decision of the other boat's apart. */
const heard = (game: Game, line: (game: Game) => string, every = 15): Set<string> => {
  const all = new Set<string>();
  for (let i = 0; i < 200; i++) all.add(line({ ...game, tick: i * every }));
  return all;
};

describe("what is said alongside", () => {
  it("suits who they are and who hailed whom", () => {
    const { greeting, toll } = MEETING_WORDS;
    expect(heard(alongside("trader"), openingLine)).toEqual(new Set(greeting.trader));
    expect(heard(alongside("pirate"), openingLine)).toEqual(new Set(greeting.pirate));
    expect(heard(alongside("pirate", "them"), openingLine)).toEqual(new Set(toll.lines));
    const boat = alongside("pirate");
    expect(heard(boat, (g) => partedLine(g, g.boats[0]?.id ?? -1))).toEqual(
      new Set(MEETING_WORDS.parted.pirate),
    );
  });

  it("is a patrol's own on a patrol", () => {
    const { greeting, parted } = MEETING_WORDS;
    const boat = alongside("patrol");
    expect(heard(boat, openingLine)).toEqual(new Set(greeting.patrol));
    expect(heard(boat, (g) => partedLine(g, g.boats[0]?.id ?? -1))).toEqual(new Set(parted.patrol));
  });

  it("is about work with a captain of the player's, and goes by how they are", () => {
    const game = alongside("patrol");
    const captain = command(game, {}, { name: "Ada Quill" });
    Object.assign(game.boats[0] as Boat, { captain: captain.id });
    expect(heard(game, openingLine)).toEqual(new Set(AT_SEA.greeting));
    expect(heard(game, (g) => partedLine(g, g.boats[0]?.id ?? -1))).toEqual(new Set(AT_SEA.parted));
    expect(heard(game, gossipLine)).toEqual(new Set(AT_SEA.talk.content));
    captain.loyalty = 5;
    expect(heard(game, gossipLine)).toEqual(new Set(AT_SEA.talk["for-sale"]));
  });

  it("names the port, the reason, the good and which way its price went, if there is news", () => {
    const game = alongside("trader");
    const [island] = game.world.islands;
    if (!island) throw new Error("no land");
    const line = (what: NewsId, good: Good, times: number) =>
      newsLine(game, { island: island.id, what, good, times });
    const dear = line("blight", "fibre", 1.8);
    for (const part of [island.name, NEWS.blight.about, GOODS.fibre.name.toLowerCase(), "dear"])
      expect(dear).toContain(part);
    expect(line("wreck", "metal", 0.5)).toContain("cheap");
  });

  it("gets stranger toward the rim, and is ordinary in the middle", () => {
    const game = alongside("trader");
    const { regions } = game.world;
    const inRing = (ring: string) => {
      game.region = regions.findIndex((r) => bandOrHub(r) === ring);
      return heard(game, gossipLine);
    };
    const { gossip } = MEETING_WORDS;
    for (const ring of ["easy", "middling", "hard"] as const)
      expect(inRing(ring)).toEqual(new Set(gossip[ring]));
    expect(inRing("hub")).toEqual(new Set(gossip.easy));
  });

  it("stays the same for as long as the meeting does, whatever changes hands", () => {
    const game = alongside("trader");
    const near = game.home;
    const [opening, rumour, no] = [openingLine(game), rumourLine(game, near), stoodUpLine(game, 1)];
    game.coin += 50;
    game.ship.hold.timber++;
    if (game.meeting) game.meeting.talked = true;
    expect([openingLine(game), rumourLine(game, near), stoodUpLine(game, 1)]).toEqual([
      opening,
      rumour,
      no,
    ]);
    expect(rumour).toContain(landOf(game, near).name);
  });

  it("says so of a place across water too deep for the ship, and which hull it takes", () => {
    const game = alongside("trader");
    const far = game.world.islands.find(
      (i) => bandOrHub(seaOf(game.world.regions, i.region)) === "hard",
    );
    if (!far) throw new Error("no land at the rim");
    const news = { what: "blight", good: "fibre", times: 1.8 } as const;
    const lines = (island: number) => [
      rumourLine(game, island),
      newsLine(game, { island, ...news }),
      portLine({ ...game, home: island }, { island, ...news }) ?? "",
    ];
    for (const line of lines(far.id)) {
      expect(line).toContain(far.name);
      expect(line).toMatch(/too deep.*frigate/);
    }
    for (const line of lines(game.home)) expect(line).not.toMatch(/too deep/);
    game.ship.kind = "frigate";
    for (const line of lines(far.id)) expect(line).not.toMatch(/too deep/);
  });
});

describe("who a shout is for", () => {
  it("is the nearest who will answer, or else the nearest, to hear why not", () => {
    const game = newGame("shout");
    Object.assign(game.ship, { x: 3000, y: 0, anchored: false });
    expect(boatToHail(game)).toBeNull();
    const shy = addBoat(game, "trader", { x: 3050, y: 0 }, { shy: 1e9 });
    expect(boatToHail(game)).toBe(shy);
    expect(obey(game, { type: "hail", boat: shy.id })).toEqual([{ type: "refused", why: "shy" }]);
    const open = addBoat(game, "trader", { x: 3100, y: 0 });
    expect(boatToHail(game)).toBe(open);
    // The nearest of those too far off to hear, whichever came first.
    open.ship.x = 3000 + 4000;
    shy.ship.x = 3000 + 5000;
    expect(boatToHail(game)).toBe(open);
  });

  it("is nobody from in port, where they can't be heard", () => {
    const { game } = gameInPort();
    addBoat(game, "trader");
    expect(boatToHail(game)).toBeNull();
  });
});
