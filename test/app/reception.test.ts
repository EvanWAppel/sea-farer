import { expect, it } from "vitest";
import { CLARA } from "../../src/content/arcadia";
import { CONTACTS } from "../../src/content/contacts";
import { GREETINGS, greetingFor } from "../../src/content/reception";

it("keeps expression sheets for the original contacts and words only for Tena", () => {
  const tiles = new Set<string>();
  for (const contact of [...CONTACTS, CLARA]) {
    const visits = (["wary", "neutral", "warm"] as const).map((m) => greetingFor(contact.name, m));
    if ("greeting" in contact && !contact.portrait)
      expect(visits).toEqual(Array(3).fill({ line: contact.greeting, tile: null }));
    else expect(new Set(visits.map((v) => v.line)).size).toBe(3);
    for (const v of visits) {
      expect(v.line.trim().length).toBeGreaterThan(15);
      if (v.tile) tiles.add(JSON.stringify(v.tile));
    }
    expect(visits[1]?.tile).toBeNull();
  }
  expect(tiles.size).toBe(34);
  expect(Object.keys(GREETINGS)).toHaveLength(17);
});

it("keeps Clara's beach reply and every greeting word for word", () => {
  expect(CLARA.reply).toBe(
    "Oh, hello. That's going to be fine. Nobody ever wanted to conquer us before. Do you want some help?",
  );
  const greetings = [...CONTACTS, CLARA].map((person) =>
    [
      person.name,
      ...("greeting" in person ? [person.greeting] : []),
      ...(["wary", "neutral", "warm"] as const).map((mood) => greetingFor(person.name, mood).line),
    ].join(" | "),
  );
  expect(greetings.sort().join("\n")).toMatchInlineSnapshot(`
    "Amat | Sit down, have a drink. No, a small one. The big one's religious. | That's your cup there. I want to see the bottom of it before you leave. | Sit down, have a drink. No, a small one. The big one's religious. | Oh, thank fuck. Taste this. Everybody here thinks it's lovely and I think I've made soup.
    Beth | Well, we've been doing just fine without you, so what are you bringing to us to try to convince us that you're worth anything? | We counted the logs before you got here. We’ll count them again when you leave. | If you see any logs on the way out, they’re ours. | I kept the straightest timber for you. Don’t make a fuss about it.
    Clara | Oh dear. I think you’d better let me do the talking today. | There you are. How’s the conquering coming along? | Oh, good, you’re home! I put your empire out of the rain.
    Dakku | They gave me trousers. I had a mountain, and they gave me trousers. | If you've brought me shoes you can fuck right off. | They gave me trousers. I had a mountain, and they gave me trousers. | I told a tree about you. Then I had to explain boats. We were up half the night.
    Demeter | You know, we're better than you, right? | I’ve asked the harbourmaster to count the piers when you leave. | Do admire the harbour. You can see all the way to the inferior one. | I’ve put your ship on the cover of our prospectus. It makes the port look busy.
    Ennan | Finest copper on the disc. Don't read the wall. | If that's a pan under your coat I was never here. | Finest copper on the disc. Don't read the wall. | For you, two pans for the price of one. Put one under the other.
    George | Have you heard about these machines that are going to steal our weaving jobs? | You haven’t got one of those damned machines under that tarpaulin, have you? | Give me a minute. I’ve got half a sleeve to finish. | I made you a shirt. I guessed at the shoulders and allowed a bit for the empire.
    Hadda | Mind the well. It minds you. | Take your hand off that rope. I know the weight of everybody I've put down there. | Mind the well. It minds you. | Here, give us a hand. Christ, it's nice to have somebody on this end.
    Herschel | Don't you dare light a match around here. The coal dust will go up, and we'll all be blown to hell. Now, what is it that you want here? | Wipe your boots on the way in. We’ve got quite enough of your muck here already. | Mind that bucket. We’re using it to hold the roof up. | I’ve saved you a seat by the stove. It’s out, obviously.
    Ilshu | Sign here. It says you were never here. | Keep your hands where I can see them. The minutes are still soft. | Sign here. It says you were never here. | I've put you down as a regular. You need only make the one thumbprint now.
    King Shumeb | Kneel. Or two-thirds kneel, we're not fussy. | We can see both your knees from here. | Kneel. Or two-thirds kneel, we're not fussy. | Leave the kneeling. Come and sit up here. Tell us what the back of our head looks like on the money.
    Kubbat | It says you're short, and that you'll die wet. I only translate. | It would like you to stand farther back. A good deal farther. I'll tell you when. | It says you're short, and that you'll die wet. I only translate. | It made a little noise when your sail came round the point. I may have made one myself.
    Lewis | I wonder if the old man is ever going to have a problem with us chopping him down every day. | I heard a noise in the trunk this morning. Sounded a lot like your name. | Same tree. Same number of planks. I’ve stopped counting the rings. | I made you a chair. If it starts sprouting, bring it back.
    Lisa | This stuff looks so pretty, but it'll make you sink like a stone. We just can't seem to get rid of it fast enough. | I’m keeping an eye on you. And a hand on the good necklace. | The beans did well this year. Would you like some gold with them? | Hold out your hand. I made this one light enough to swim in.
    Sister Belet | Come in. There's nobody here. That's rather the trouble. | How many of you are there? Count again, please. I shall want the same number going out. | Come in. There's nobody here. That's rather the trouble. | Come in through the kitchen. You may leave your boots by the others. Officially, those are all mine.
    Temmet | She floats, does she? Give me an hour and some tar and she'll float on purpose. | Get your bloody foot off that. That's a boat. Well, it was going to be. | She floats, does she? Give me an hour and some tar and she'll float on purpose. | I knew it was you. I can hear that loose plank of yours half a mile out. Come on, let's fix the bastard.
    The Docent | I’ll need your name for the register. And if you happen to know his, we’ve left a space. | Your last visit warranted a second page in the register. | Would you sign here? It’s the only way we remember anybody. | I knew it was you. For once I didn’t have to look it up."
  `);
});
