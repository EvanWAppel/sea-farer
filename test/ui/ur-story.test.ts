import { type ComponentChildren, isValidElement, toChildArray } from "preact";
import { expect, it, vi } from "vitest";
import { contactOn } from "../../src/app/contact";
import { crewCallsIt, officialRegion } from "../../src/app/places";
import { Session } from "../../src/app/session";
import { HULLS } from "../../src/content/hulls";
import { needsLevel } from "../../src/content/levels";
import { greetingFor } from "../../src/content/reception";
import { AFTER_FIRE } from "../../src/content/ur-gamesh";
import { UR_SHOP } from "../../src/content/ur-goods";
import { COURTESY, LANDING } from "../../src/content/ur-story";
import { claimCards } from "../../src/sim/claiming";
import { xpFor } from "../../src/sim/experience";
import { embark, obey } from "../../src/sim/game";
import { holdingOn, takeIsland } from "../../src/sim/holdings";
import { link } from "../../src/sim/network";
import { parseSave, writeSave } from "../../src/sim/save";
import { burnTemple } from "../../src/sim/temples";
import { Choice } from "../../src/ui/Choice";
import { Claim } from "../../src/ui/empire/Claim";
import { UrShop } from "../../src/ui/port/UrShop";
import { Exchange, Turn, WelcomeAshore } from "../../src/ui/Welcome";
import { anchorBy } from "../helpers/game";

let state: unknown[], slot: number;
vi.mock("preact/hooks", async (original) => ({
  ...(await original<typeof import("preact/hooks")>()),
  useState: (value: unknown) => {
    const i = slot++;
    return [
      state[i] ?? value,
      (next: unknown) => {
        state[i] = next;
      },
    ];
  },
  useRef: (current: unknown) => (state[slot++] ??= { current }),
  useLayoutEffect: vi.fn(),
}));

function landing(name: string, game = embark("reed")) {
  state = [];
  const session = new Session(game);
  const island = game.world.islands.find((i) => i.name === name);
  if (!island) throw Error(name);
  anchorBy(game, island);
  const onClose = vi.fn(),
    onLand = vi.fn();
  function page(expectedFaces = 1) {
    slot = 0;
    const node = Claim({ session, onClose, onLand, order: (c) => session.order(c) });
    const clicks = new Map<string, () => void>();
    const faces: string[] = [];
    const speech: string[] = [],
      plain: string[] = [];
    let mood: string | null = null;
    let portrait = "";
    let previous: string | undefined;
    function visit(tree: ComponentChildren, lines = plain) {
      for (const n of toChildArray(tree)) {
        if (!isValidElement(n)) continue;
        const props = n.props as {
          children: ComponentChildren;
          name: string;
          onClick: () => void;
          onChoose: () => void;
        };
        if (n.type === Choice) clicks.set(props.name, props.onChoose);
        if (n.type === Turn) previous = (n.props as Parameters<typeof Turn>[0]).previous;
        if (n.type === "button") clicks.set(String(props.children), props.onClick);
        if (n.type === WelcomeAshore) {
          const welcome = n.props as Parameters<typeof WelcomeAshore>[0];
          faces.push(welcome.person.name);
          portrait = welcome.person.portrait;
          visit(WelcomeAshore(welcome), speech);
          continue;
        }
        if (n.type === "small") mood = toChildArray(props.children).join("");
        if (n.type === "p") lines.push(String(props.children));
        visit(props.children, lines);
      }
    }
    visit(node.props.children);
    expect(faces).toHaveLength(expectedFaces);
    return {
      locked: node.props.locked,
      face: faces[0],
      portrait,
      previous,
      mood,
      speech,
      plain,
      buttons: [...clicks.keys()],
      press: (name: string) => {
        const click = clicks.get(name);
        if (!click) throw Error(name);
        click();
      },
    };
  }
  return { page, game, island, onClose, onLand };
}

function dakku() {
  const here = landing("Hursan");
  const king = here.game.world.islands.find((i) => i.name === "Gamesh");
  if (!king) throw Error("no Gamesh");
  burnTemple(here.game, king.id);
  expect(obey(here.game, { type: "conversation", scene: "read" })).toEqual([]);
  return here;
}

it("keeps Dakku's first request across a reload, distinct from his greeting", () => {
  const { game, page } = dakku();
  const before = writeSave(game);
  const greeting = page().speech;
  page().press("Go on");
  const request = page().speech;
  expect(request[0]).toMatch(/^I used to run with the deer/);
  const resumed = landing("Hursan", parseSave(writeSave(game)));
  expect(resumed.page().speech).toEqual(request);
  resumed.page().press("Go on");
  expect(resumed.game.memory.read?.turn).toBe(1);
  expect(landing("Hursan", parseSave(before)).page().speech).toEqual(greeting);
});

it("remembers a split greeting only until the following request has been read", () => {
  const { page } = dakku();
  const greeting = page().speech.at(-1);
  page().press("Go on");
  expect(page().previous).toBe(greeting);
  const request = page().speech.at(-1);
  page().press("Go on");
  expect(page().previous).toBe(request);
});

it("keeps the Docent's night scene above the morning question", () => {
  const { game, page } = landing("Monument Island");
  const mine = game.world.islands.find((i) => i.name === "Lignite Mountain");
  if (!mine) throw Error("missing mine");
  takeIsland(game, mine.id, "outpost");
  link(game, mine.id, game.home);
  const choice = claimCards(game)[0]?.card.choices.find((a) => a.says === "Watch until morning");
  if (!choice?.after) throw Error("no night scene");
  page(0).press(choice.says);
  expect(game.claims.reply).toBeTruthy();
  page(0).press("Go on");
  expect(page().previous).toBe(choice.after);
});

it("names Dzuun, its sea and the crew's name even without Saruul's picture", () => {
  const { game, island } = landing("Dzuun");
  obey(game, { type: "conversation", scene: "read" });
  slot = 0;
  const claim = Claim({
    session: new Session(game),
    order: vi.fn(),
    onClose: vi.fn(),
    onLand: vi.fn(),
  });
  function visible(tree: ComponentChildren): string {
    return toChildArray(tree)
      .map((n) => {
        if (!isValidElement(n)) return String(n);
        if (n.type === Exchange)
          return visible(Exchange(n.props as Parameters<typeof Exchange>[0]));
        const props = n.props as { class?: string; children?: ComponentChildren };
        return props.class === "unseen" ? "" : visible(props.children);
      })
      .join(" ");
  }
  const text = visible(claim.props.children);
  for (const words of [
    "Saruul",
    island.name,
    officialRegion(game, island.region),
    crewCallsIt(game, island.id),
  ])
    expect(text).toContain(words);
});

it("keeps the altar, the reed and the reply on the page, with no other way past the altar or reply", () => {
  const { page, game, island, onClose, onLand } = landing("Zamug");
  expect(page()).toMatchObject({
    locked: true,
    face: "Temple priest",
    buttons: ["Kick over a brazier", "Accept your fate"],
  });
  page().press("Accept your fate");
  expect(page()).toMatchObject({ locked: true, buttons: ["Burn the fucker to the ground!"] });
  page().press("Burn the fucker to the ground!");
  expect(onClose).not.toHaveBeenCalled();
  expect(page(0).buttons).toEqual(["Go on"]);
  page(0).press("Go on");
  expect(onClose).toHaveBeenCalledOnce();
  onClose.mockClear();
  page().press("Go on");
  page().press("Blow bubbles through a reed");
  page().press("Ask what the debt is for");
  page().press("Blow two bubbles");
  expect(page()).toMatchObject({ locked: true, face: "Kubbat", buttons: ["Go on"] });
  expect(onClose).not.toHaveBeenCalled();
  expect(onLand).not.toHaveBeenCalled();
  expect(holdingOn(game, island.id)).toBeNull();
  page().press("Go on");
  expect(holdingOn(game, island.id)).toBeTruthy();
  expect(onClose).toHaveBeenCalledOnce();
});

it("puts both lines beside the priest and leaves only the scene in plain type", () => {
  const { page } = landing("Dubbar");
  expect(page()).toMatchObject({
    portrait: "contacts/priest.jpg",
    mood: null,
    plain: [LANDING.welcome.scene],
    speech: [LANDING.welcome.text, LANDING.welcome.more],
  });
});

it("has Ilshu laugh about the fire on the next landing, until there is business to do", () => {
  const { page, game, island } = landing("Dubbar");
  page().press("Kick over a brazier");
  page(0).press("Go on");
  expect(page()).toMatchObject({
    face: "Ilshu",
    mood: "Neutral",
    plain: [
      "Ilshu has a clay tablet in two halves. Ilshu fits them together, turns one of them round, and fits them together again.",
    ],
    speech: [
      AFTER_FIRE,
      "I had already made out the receipt for your sacrifice. Do you know how long clay takes to dry?",
    ],
  });
  page().press("Go on");
  expect(page()).toMatchObject({
    speech: [
      "This tablet has our god's name on it. Somebody dropped it. I have a receipt to say that it wasn't me. The halves fit both ways. One way it is a name. The other way it is a recipe for leek soup. We have sung one of them on feast days for nine generations. Tell me which, and the island is yours.",
    ],
  });
  game.claims.problems.push({ island: island.id, step: 1, since: game.tick, claimed: false });
  expect(contactOn(game, island.id)).toMatchObject({
    line: expect.stringMatching(/^I had already made out the receipt/),
    opening: undefined,
  });
  // Elsewhere the news of it comes after whatever they think of you.
  const ennan = game.world.islands.find((i) => i.name === "Erubat");
  if (!ennan) throw Error("no Erubat");
  const says = () => contactOn(game, ennan.id) as { line: string };
  const polite = says().line;
  game.claims.forced.push(ennan.id);
  expect(polite).toContain(COURTESY.Erubat);
  expect(says().line).toBe(`${greetingFor("Ennan", "wary").line} ${COURTESY.Erubat}`);
});

it("gives Pirrig and the ship's log portraits without a contact's mood", () => {
  const { page } = landing("Abna");
  page().press("Kick over a brazier");
  page(0).press("Go on");
  page().press("Go on");
  for (const words of ["Nobody must know", "SHE MEANS ME!", "He got off the altar"]) {
    expect(page().speech.join(" ")).toContain(words);
    page().press("Go on");
  }
  expect(page().speech.join(" ")).toContain("I've had a great many people");
  page().press("Take Pirrig aboard and sail out past the Gatherers");
  expect(page()).toMatchObject({ face: "Pirrig", portrait: "contacts/pirrig.jpg", mood: null });
  const trousers = landing("Hursan").page;
  trousers().press("Kick over a brazier");
  trousers(0).press("Go on");
  expect(trousers().speech).toEqual([AFTER_FIRE, "You ran like a deer. I used to know some deer."]);
  expect(trousers().speech.join(" ").split(/\s+/).length).toBeLessThanOrEqual(62);
  trousers().press("Go on");
  expect(trousers().speech.at(-1)).toMatch(/^I used to run with the deer.*fucking ironed\.$/);
  expect(trousers().speech.join(" ").split(/\s+/).length).toBeLessThanOrEqual(62);
  expect(trousers().buttons).not.toContain("Take the trousers to sea");
  trousers().press("Go on");
  expect(trousers().speech).toEqual([
    "So I want you to lose them for me. Take them right out of this sea, where nobody's kind enough to bring them back, and you can have the mountain. Deep water. Please.",
  ]);
  trousers().press("Take the trousers to sea");
  expect(trousers()).toMatchObject({
    face: "Ship's log",
    portrait: "contacts/trousers.jpg",
    mood: null,
  });
});

it("keeps Chimeg’s lesson open when the cup is put away", () => {
  const { game, page, island, onClose } = landing("Suun");
  game.claims.problems.push({ island: island.id, step: 1, since: game.tick, claimed: false });
  page().press("Put the cup on its shelf");
  expect(onClose).not.toHaveBeenCalled();
  expect(page().buttons).toContain("Learn throat singing");
});

it("keeps Duke’s skip and continue together until the last verse", () => {
  const { page, onClose } = landing("Encore");
  const verse = page();
  expect(verse.buttons).toContain("Skip the song");
  verse.press("Skip the song");
  expect(onClose).toHaveBeenCalledOnce();
  const again = landing("Encore").page;
  for (let n = 0; n < 4; n++) {
    expect(again().buttons).toContain("Skip the song");
    again().press("Go on");
  }
  expect(again().buttons).not.toContain("Skip the song");
  expect(again().buttons).toContain("Take the mint");
});

it("shows the level once for the sun deck at Checkout", () => {
  const { game, island } = landing("Checkout");
  const shop = UrShop({ game, island: island.id, order: vi.fn() });
  const offer = toChildArray(shop.props.children).find(
    (c) =>
      isValidElement(c) && c.type === Choice && "name" in c.props && c.props.name === "sun deck",
  );
  if (!isValidElement(offer) || !("says" in offer.props) || typeof offer.props.says !== "string")
    throw Error("missing sun deck");
  expect(offer.props.says.split(needsLevel(3))).toHaveLength(2);
});

it("leaves Temmet out of the sloop offer while the heron minds the shop", () => {
  const { game, island } = landing("Qarit");
  const king = game.world.islands.find((i) => i.name === "Gamesh");
  if (!king) throw Error("no Gamesh");
  game.claims.conflicts.push({ island: king.id, result: "kept" });
  game.memory.replied = true;
  game.coin = 500;
  game.xp = xpFor(HULLS.sloop.level);
  const offer = () => {
    const shop = UrShop({ game, island: island.id, order: vi.fn() });
    const choices = shop.props.children.at(-1).props.children;
    return choices.find((c: { props: { name: string } }) => c.props.name === UR_SHOP.names.sloop)
      ?.props;
  };
  expect(contactOn(game, island.id)?.name).toContain("heron");
  expect(offer()).toMatchObject({ can: true, says: expect.not.stringContaining("Temmet") });
  game.memory.guest = 0;
  expect(offer().says).toContain(UR_SHOP.about.sloop);
});

it("gives Clara her own greeting page before the single-turn surrender", () => {
  const { page } = landing("Arcadia");
  expect(page().speech).toEqual(["Oh, good, you’re home! I put your empire out of the rain."]);
  expect(page().buttons).not.toContain("Accept the surrender");
  page().press("Go on");
  expect(page().speech).toEqual([expect.stringContaining("It's the good one")]);
  expect(page().buttons).toContain("Accept the surrender");
});

it("reopens even a single-turn request after the greeting and greets again on a new visit", () => {
  const { game, page } = landing("Arcadia");
  const greeting = page().speech;
  page().press("Go on");
  const request = page().speech;
  const resumed = landing("Arcadia", parseSave(writeSave(game)));
  expect(resumed.page().speech).toEqual(request);
  expect(obey(resumed.game, { type: "conversation", scene: "close" })).toEqual([]);
  expect(landing("Arcadia", resumed.game).page().speech).toEqual(greeting);
});
