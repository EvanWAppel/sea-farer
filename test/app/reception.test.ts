import { expect, it } from "vitest";
import { CLARA } from "../../src/content/arcadia";
import { CONTACTS } from "../../src/content/contacts";
import { GREETINGS, greetingFor } from "../../src/content/reception";
import { smallHours } from "../../src/content/seas";

it("gives three personal greetings except for the single welcome in The Small Hours", () => {
  const tiles = new Set<string>();
  expect(smallHours.contacts).toHaveLength(9);
  for (const contact of [...CONTACTS, CLARA]) {
    const visits = (["wary", "neutral", "warm"] as const).map((m) => greetingFor(contact.name, m));
    if ("greeting" in contact && smallHours.contacts?.includes(contact)) {
      for (const visit of visits) expect(visit).toEqual({ line: contact.greeting, tile: null });
    } else expect(new Set(visits.map((v) => v.line)).size).toBe(3);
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
    Ash | Don't talk to me, I'm looking at the goat. Have you got matches? Don't tell me. Have you, though? | Don't talk to me, I'm looking at the goat. Have you got matches? Don't tell me. Have you, though? | Don't talk to me, I'm looking at the goat. Have you got matches? Don't tell me. Have you, though? | Don't talk to me, I'm looking at the goat. Have you got matches? Don't tell me. Have you, though?
    Bertram | Hello. I'm a log. Don't worry about the stick just yet. | Hello. I'm a log. Don't worry about the stick just yet. | Hello. I'm a log. Don't worry about the stick just yet. | Hello. I'm a log. Don't worry about the stick just yet.
    Beth | Well, we've been doing just fine without you, so what are you bringing to us to try to convince us that you're worth anything? | We counted the logs before you got here. We’ll count them again when you leave. | If you see any logs on the way out, they’re ours. | I kept the straightest timber for you. Don’t make a fuss about it.
    Bettany | Hold still. How many Ts? I like to get ahead. | (A long look.) Hold still. How many Ts? I like to get ahead. | Hold still. How many Ts? I like to get ahead. | (A wave.) Hold still. How many Ts? I like to get ahead.
    Clara | Oh dear. I think you’d better let me do the talking today. | There you are. How’s the conquering coming along? | Oh, good, you’re home! I put your empire out of the rain.
    Dakku | They gave me trousers. I had a mountain, and they gave me trousers. | If you've brought me shoes you can fuck right off. | They gave me trousers. I had a mountain, and they gave me trousers. | I told a tree about you. Then I had to explain boats. We were up half the night.
    Demeter | You know, we're better than you, right? | I’ve asked the harbourmaster to count the piers when you leave. | Do admire the harbour. You can see all the way to the inferior one. | I’ve put your ship on the cover of our prospectus. It makes the port look busy.
    Dunmore | Keels on the left, soup on the right. Don't mix them up. One bastard did, and he floats beautifully. | Keels on the left, soup on the right. | Keels on the left, soup on the right. Don't mix them up. One bastard did, and he floats beautifully. | (A wave.) Keels on the left, soup on the right. Don't mix them up. One bastard did, and he floats beautifully.
    Ennan | Finest copper on the disc. Don't read the wall. | If that's a pan under your coat I was never here. | Finest copper on the disc. Don't read the wall. | For you, two pans for the price of one. Put one under the other.
    Fizz | It's meant to say RIDER. The R went. Has she seen it? Don't tell me if she's seen it. Oh, fuck, has she seen it? | (A long look.) It's meant to say RIDER. The R went. Has she seen it? Don't tell me if she's seen it. Oh, fuck, has she seen it? | It's meant to say RIDER. The R went. Has she seen it? Don't tell me if she's seen it. Oh, fuck, has she seen it? | (A wave.) It's meant to say RIDER. The R went. Has she seen it? Don't tell me if she's seen it. Oh, fuck, has she seen it?
    George | Have you heard about these machines that are going to steal our weaving jobs? | You haven’t got one of those damned machines under that tarpaulin, have you? | Give me a minute. I’ve got half a sleeve to finish. | I made you a shirt. I guessed at the shoulders and allowed a bit for the empire.
    Hadda | Mind the well. It minds you. | Take your hand off that rope. I know the weight of everybody I've put down there. | Mind the well. It minds you. | Here, give us a hand. Christ, it's nice to have somebody on this end.
    Herschel | Don't you dare light a match around here. The coal dust will go up, and we'll all be blown to hell. Now, what is it that you want here? | Wipe your boots on the way in. We’ve got quite enough of your muck here already. | Mind that bucket. We’re using it to hold the roof up. | I’ve saved you a seat by the stove. It’s out, obviously.
    Ilshu | Sign here. It says you were never here. | Keep your hands where I can see them. The minutes are still soft. | Sign here. It says you were never here. | I've put you down as a regular. You need only make the one thumbprint now.
    King Shumeb | Kneel. Or two-thirds kneel, we're not fussy. | We can see both your knees from here. | Kneel. Or two-thirds kneel, we're not fussy. | Leave the kneeling. Come and sit up here. Tell us what the back of our head looks like on the money.
    Kubbat | It says you're short, and that you'll die wet. I only translate. | It would like you to stand farther back. A good deal farther. I'll tell you when. | It says you're short, and that you'll die wet. I only translate. | It made a little noise when your sail came round the point. I may have made one myself.
    Lewis | I wonder if the old man is ever going to have a problem with us chopping him down every day. | I heard a noise in the trunk this morning. Sounded a lot like your name. | Same tree. Same number of planks. I’ve stopped counting the rings. | I made you a chair. If it starts sprouting, bring it back.
    Lisa | This stuff looks so pretty, but it'll make you sink like a stone. We just can't seem to get rid of it fast enough. | I’m keeping an eye on you. And a hand on the good necklace. | The beans did well this year. Would you like some gold with them? | Hold out your hand. I made this one light enough to swim in.
    Loosi Fatwad | Somebody's dropped a coin in my noodles! Every fucking night! Sit, sit. Not there, that one's about to collapse. Is it? I just had a feeling. | (A long look.) Somebody's dropped a coin in my noodles! Every fucking night! Sit, sit. Not there, that one's about to collapse. Is it? I just had a feeling. | Somebody's dropped a coin in my noodles! Every fucking night! Sit, sit. Not there, that one's about to collapse. Is it? I just had a feeling. | (A wave.) Somebody's dropped a coin in my noodles! Every fucking night! Sit, sit. Not there, that one's about to collapse. Is it? I just had a feeling.
    Ma Grumble | Eleven sons, and not one of them married. The youngest is forty. He licks the windows. | Eleven sons, and not one of them married. The youngest is forty. He licks the windows. | Eleven sons, and not one of them married. The youngest is forty. He licks the windows. | Eleven sons, and not one of them married. The youngest is forty. He licks the windows.
    Mittens | You smell new. They all smell new. Have you got anything with a hole in it? | You smell new. They all smell new. Have you got anything with a hole in it? | You smell new. They all smell new. Have you got anything with a hole in it? | You smell new. They all smell new. Have you got anything with a hole in it?
    Mr. Switch | I had to birch a *cushion* last year. To keep my hand in. It said nothing. It was a cushion. | I had to birch a *cushion* last year. To keep my hand in. It said nothing. It was a cushion. | I had to birch a *cushion* last year. To keep my hand in. It said nothing. It was a cushion. | I had to birch a *cushion* last year. To keep my hand in. It said nothing. It was a cushion.
    Mrs. Ottershaw | Welcome to Hush. That's four coins. You breathed. | (A long look.) Welcome to Hush. That's four coins. You breathed. | Welcome to Hush. That's four coins. You breathed. | (A wave.) Welcome to Hush. That's four coins. You breathed.
    Mrs. Tidy | Wipe your feet. Now wipe the mat. | Wipe your feet. Now wipe the mat. | Wipe your feet. Now wipe the mat. | Wipe your feet. Now wipe the mat.
    Old Marrow | She doesn't usually take to people. She hasn't, either. It's your anchor she's after. | (A long look.) She doesn't usually take to people. She hasn't, either. It's your anchor she's after. | She doesn't usually take to people. She hasn't, either. It's your anchor she's after. | (A wave.) She doesn't usually take to people. She hasn't, either. It's your anchor she's after.
    Peg | I had a verse ready. I had *nine* verses ready. They said 'come in, love' and took my fucking sheet. | I had a verse ready. I had *nine* verses ready. They said 'come in, love' and took my fucking sheet. | I had a verse ready. I had *nine* verses ready. They said 'come in, love' and took my fucking sheet. | I had a verse ready. I had *nine* verses ready. They said 'come in, love' and took my fucking sheet.
    Pim | Don't breathe in. That's the sauce. We boil it outdoors, and the outdoors has started to complain. | (A long look.) Don't breathe in. That's the sauce. We boil it outdoors, and the outdoors has started to complain. | Don't breathe in. That's the sauce. We boil it outdoors, and the outdoors has started to complain. | (A wave.) Don't breathe in. That's the sauce. We boil it outdoors, and the outdoors has started to complain.
    Sister Belet | Come in. There's nobody here. That's rather the trouble. | How many of you are there? Count again, please. I shall want the same number going out. | Come in. There's nobody here. That's rather the trouble. | Come in through the kitchen. You may leave your boots by the others. Officially, those are all mine.
    Skrit | Nearly through! Nearly through! Been nearly through for nine hundred years, and nobody's said well done. | Nearly through! Nearly through! Been nearly through for nine hundred years, and nobody's said well done. | Nearly through! Nearly through! Been nearly through for nine hundred years, and nobody's said well done. | Nearly through! Nearly through! Been nearly through for nine hundred years, and nobody's said well done.
    Temmet | She floats, does she? Give me an hour and some tar and she'll float on purpose. | Get your bloody foot off that. That's a boat. Well, it was going to be. | She floats, does she? Give me an hour and some tar and she'll float on purpose. | I knew it was you. I can hear that loose plank of yours half a mile out. Come on, let's fix the bastard.
    The Docent | I’ll need your name for the register. And if you happen to know his, we’ve left a space. | Your last visit warranted a second page in the register. | Would you sign here? It’s the only way we remember anybody. | I knew it was you. For once I didn’t have to look it up.
    Tully | I'll give you nine to one you're lying. About what? That's eleven to one. | (A long look.) I'll give you nine to one you're lying. About what? That's eleven to one. | I'll give you nine to one you're lying. About what? That's eleven to one. | (A wave.) I'll give you nine to one you're lying. About what? That's eleven to one.
    Warlord Grug | Who there? Grug not home. Grug up chimney. Chimney not home. | Who there? Grug not home. Grug up chimney. Chimney not home. | Who there? Grug not home. Grug up chimney. Chimney not home. | Who there? Grug not home. Grug up chimney. Chimney not home.
    Wick | (He is shouting. You can see right down his throat. You can't hear a word.) | (He is shouting. You can't hear a word.) | (He is shouting. You can see right down his throat. You can't hear a word.) | (He is shouting. You can see right down his throat.)"
  `);
});
