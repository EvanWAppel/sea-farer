import { expect, it } from "vitest";
import { Session } from "../../src/app/session";
import { NOTICE } from "../../src/content/text";
import { newGame } from "../../src/sim/game";
import { goAbroad } from "../helpers/deeps";
import { clearTheSky } from "../helpers/game";
import { addWeather } from "../helpers/weather";

it("dismisses just the clicked notice, even while paused, without pointing or silencing future news", () => {
  const session = new Session(newGame("Charts"));
  session.notices = [];
  session.paused = true;
  session.notify("Raiders approaching", 9000, { urgent: true, show: [1] });
  session.notify("Carpenter paid");
  const notice = session.shown[0];
  if (!notice) throw Error("Expected a notice");
  session.dismissNotice(notice);
  expect(session.shown.map((n) => n.text)).toEqual(["Carpenter paid"]);
  expect(session.point).toBeNull();
  session.notify(notice.text);
  session.dismissNotice(notice);
  expect(session.shown.map((n) => n.text)).toEqual([notice.text, "Carpenter paid"]);
});

it("acknowledges both copies of a rim warning but still shows a worsening danger", () => {
  const session = new Session(newGame("Charts"));
  session.notices = [];
  session.adrift = NOTICE.rim.stuck;
  session.notify(session.adrift, 9000, { urgent: true, ship: true });
  const notice = session.shown[0];
  if (!notice) throw Error("Expected a warning");
  session.dismissNotice(notice);
  expect(session.shown).toEqual([]);
  expect(session.alarm).toBeNull();
  expect(session.adrift).toBe(NOTICE.rim.stuck);
  session.adrift = NOTICE.rim.lost;
  expect(session.alarm).toBe(NOTICE.rim.lost);
  session.dismissAlarm();
  expect(session.alarm).toBeNull();
});

it("dismisses a weather tag until the warning changes or another storm arrives", () => {
  const game = clearTheSky(newGame("Charts"));
  game.region = goAbroad(game, "deep").region;
  addWeather(game);
  const session = new Session(game);
  const warning = session.sky;
  expect(warning).not.toBeNull();
  session.dismissSky();
  expect(session.sky).toBeNull();
  game.sky.systems = [];
  addWeather(game);
  expect(session.sky).toEqual(warning);
  session.dismissSky();
  game.ship.anchored = false;
  expect(session.sky?.urgent).toBe(true);
});
