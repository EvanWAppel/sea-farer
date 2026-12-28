import { describe, expect, it } from "vitest";
import { accountOf } from "../../src/app/account";
import { Session } from "../../src/app/session";
import { ANSWER_IDS, WIN } from "../../src/content/hub";
import { ACCOUNT, EPILOGUES, HUB_WORDS } from "../../src/content/hub-words";
import { NOTICE } from "../../src/content/text";
import { TICKS_PER_SECOND } from "../../src/content/tuning";
import { obey } from "../../src/sim/game";
import { regionsHeld } from "../../src/sim/hub";
import { parseSave, writeSave } from "../../src/sim/save";
import { type Game, ticksIn } from "../../src/sim/state";
import { command } from "../helpers/captains";
import { neighbours } from "../helpers/dealings";
import { layUp } from "../helpers/fleet";
import { control, hubGame, settleBy } from "../helpers/hub";
import { hold, islandsIn } from "../helpers/upkeep";

const play = (s: Session, seconds: number) => {
  for (let i = 0; i < seconds * 60; i++) s.frame(1000 / 60);
};
const texts = (s: Session) => s.notices.map((n) => n.text);
const again = (s: Session) => new Session(parseSave(writeSave(s.game)));

/** At sea with enough of the planet that the hub opens in under a second. */
function about(): Session {
  const game = neighbours();
  control(game, WIN.regions);
  return new Session(game);
}
/** The same once it has. */
function opened(): Session {
  const s = about();
  play(s, 1);
  return s;
}
/** In a fight at the hub that has just ended this way, with all of it shown. */
function fought(how: "won" | "lost" | "fled" | "tended", cleared = false): Session {
  const game = hubGame(0, { cleared });
  const s = new Session(game);
  s.order({ type: "go-down" });
  settleBy(game, how, (c) => {
    s.order(c);
    return [];
  });
  s.showRest();
  return s;
}

describe("the hub opens", () => {
  it("and time stops until that has been read", () => {
    const s = opened();
    expect(s.game.hub.stage).toBe("open");
    expect(s.page).toBe("opening");
    const { tick } = s.game;
    play(s, 2);
    expect(s.game.tick).toBe(tick);
    s.turnPage();
    expect(s.page).toBeNull();
    play(s, 1);
    expect(s.game.tick).toBeGreaterThanOrEqual(tick + TICKS_PER_SECOND - 1);
    expect(s.page).toBeNull();
  });

  it("at the usual speed afterwards, whatever it was", () => {
    const s = about();
    s.setSpeed(4);
    play(s, 1);
    expect([s.page, s.speed]).toEqual(["opening", 1]);
  });

  it("but not over a fight, a meeting or a card", () => {
    for (const busy of ["meeting", "tale", "fight"] as const) {
      const s = opened();
      const { game } = s;
      const was = s.scene;
      if (busy === "meeting")
        game.meeting = { boat: 1, by: "you", toll: null, talked: false, demanded: false };
      if (busy === "tale") game.tale = { id: "bell" };
      if (busy === "fight") s.scene = {} as Session["scene"];
      expect(s.page, busy).toBeNull();
      Object.assign(game, { meeting: null, tale: null });
      s.scene = was;
      expect(s.page, busy).toBe("opening");
    }
    const s = opened();
    s.told = { id: "bell" } as Session["told"];
    expect(s.page).toBeNull();
    s.closeCard();
    expect(s.page).toBe("opening");
  });

  it("is said again after a reload if nobody read it, and not if somebody did", () => {
    const s = opened();
    expect(again(s).page).toBe("opening");
    s.turnPage();
    play(s, 1);
    expect(again(s).page).toBeNull();
  });

  it("isn't news again when it opens after a failure", () => {
    const s = fought("fled");
    s.leaveFight();
    s.game.tick = s.game.hub.ready;
    expect(again(s).page).toBeNull();
  });
});

describe("a fight at the hub ends", () => {
  it("and says that it has closed, or that they have gone, once the fight is put away", () => {
    for (const [how, text] of [
      ["fled", HUB_WORDS.shut("6 days")],
      ["lost", HUB_WORDS.shut("6 days")],
      ["won", HUB_WORDS.cleared],
    ] as const) {
      const s = fought(how);
      if (s.scene) {
        expect(texts(s), how).not.toContain(text);
        s.leaveFight();
      }
      expect(texts(s), how).toContain(text);
    }
  });

  it("with a question, which waits until the fight has been put away", () => {
    const s = fought("tended", true);
    expect(s.ended).toBe("tended");
    expect(s.page).toBeNull();
    s.leaveFight();
    expect(s.page).toBe("question");
    // There is no getting out of it.
    s.turnPage();
    expect(s.page).toBe("question");
    const { tick } = s.game;
    play(s, 1);
    expect(s.game.tick).toBe(tick);
    // Nothing more is said behind it.
    expect(texts(s).filter((t) => t !== NOTICE.start)).toEqual([]);
    expect(again(s).page).toBe("question");
  });
});

describe("the machine is answered", () => {
  const answered = (answer: (typeof ANSWER_IDS)[number]) => {
    const s = new Session(hubGame(1, { stage: "asking" }));
    s.order({ type: "answer-machine", answer });
    return s;
  };

  it.each(ANSWER_IDS)("%s: the epilogue is up until it is read, and then play goes on", (id) => {
    const s = answered(id);
    expect(s.page).toBe("epilogue");
    const { tick } = s.game;
    play(s, 1);
    expect(s.game.tick).toBe(tick);
    expect(again(s).page).toBe("epilogue");
    s.turnPage();
    expect(s.page).toBeNull();
    play(s, 1);
    expect(s.game.tick).toBeGreaterThan(tick);
    expect(again(s).page).toBeNull();
  });

  it("each has something of its own said about it, of four to six short sentences", () => {
    const all = ANSWER_IDS.map((id) => EPILOGUES[id]);
    expect(new Set(all).size).toBe(ANSWER_IDS.length);
    for (const text of all) {
      const sentences = text.split(/(?<=[.?])\s+/);
      expect(sentences.length).toBeGreaterThanOrEqual(4);
      expect(sentences.length).toBeLessThanOrEqual(6);
      for (const s of sentences) expect(s.length, s).toBeLessThan(150);
    }
  });
});

describe("the account of the campaign", () => {
  const said = (game: Game) =>
    Object.fromEntries(accountOf(game).map(({ label, says }) => [label, says]));

  it("counts what the player has", () => {
    const game = neighbours();
    control(game, WIN.regions);
    Object.assign(game, { losses: 2, coin: 345 });
    Object.assign(game.hub, { stage: "asking", tries: 3 });
    command(game, {}, { called: "Second Kettle" });
    layUp(game, "sloop");
    const held = regionsHeld(game);
    game.tick = ticksIn(83.2);
    obey(game, { type: "answer-machine", answer: "slow" });
    game.tick += ticksIn(20);
    const L = ACCOUNT.labels;
    const account = said(game);
    // The day it was settled, however long ago that is.
    expect(account[L.settled]).toBe(ACCOUNT.day(84));
    expect(account[L.regions]).toBe(ACCOUNT.regions(held, 23));
    expect(account[L.islands]).toBe(ACCOUNT.islands(game.holdings.length + 1));
    expect(account[L.ships]).toBe(ACCOUNT.ships(3));
    expect(account[L.captains]).toBe(game.captains[0]?.name);
    expect(account[L.losses]).toBe(ACCOUNT.losses(2));
    expect(account[L.tries]).toBe(ACCOUNT.tries(3));
    expect(account[L.coin]).toBe(ACCOUNT.coin(345));
    const seen = game.world.islands.filter((i) => i.seen).length;
    expect(account[L.chart]).toBe(ACCOUNT.chart(seen, game.world.islands.length));
    // It is as things stand now, so it moves with them.
    const region = game.world.regions.findIndex((_, i) => islandsIn(game, i).length > 0);
    const free = islandsIn(game, region).find((i) => !game.holdings.some((h) => h.island === i));
    hold(game, free as number);
    expect(said(game)[L.islands]).toBe(ACCOUNT.islands(game.holdings.length + 1));
    expect(said(game)[L.islands]).not.toBe(account[L.islands]);
  });

  it("names the powers that are left, and has something to say when nobody is", () => {
    const game = hubGame(0, { stage: "asking" });
    obey(game, { type: "answer-machine", answer: "keep" });
    const L = ACCOUNT.labels;
    game.domains = game.domains.filter((d) => d.by === "bureau" || d.by === "unmoored");
    expect(said(game)[L.powers]).toBe("The Bureau and the Unmoored");
    game.domains = [];
    expect(said(game)[L.powers]).toBe(ACCOUNT.nobody);
    expect(said(game)[L.captains]).toBe(ACCOUNT.noCaptains);
  });
});
