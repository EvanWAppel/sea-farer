import { expect, it } from "vitest";
import { CLARA } from "../../src/content/arcadia";
import { CONTACTS } from "../../src/content/contacts";
import { GREETINGS, greetingFor } from "../../src/content/reception";

it("gives every local contact three different expressions and personal greetings", () => {
  const tiles = new Set<string>();
  for (const contact of [...CONTACTS, CLARA]) {
    const visits = (["wary", "neutral", "warm"] as const).map((m) => greetingFor(contact.name, m));
    expect(new Set(visits.map((v) => v.line)).size).toBe(3);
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
    Bodkin | Duck! No, you needn't, that's the joke. I've a hat in the back that's got weather. | Mind the hats, elf. | Duck! No, you needn't, that's the joke. I've a hat in the back that's got weather. | Come and see the new hats.
    Clara | Oh dear. I think you’d better let me do the talking today. | There you are. How’s the conquering coming along? | Oh, good, you’re home! I put your empire out of the rain.
    Dakku | They gave me trousers. I had a mountain, and they gave me trousers. | If you've brought me shoes you can fuck right off. | They gave me trousers. I had a mountain, and they gave me trousers. | I told a tree about you. Then I had to explain boats. We were up half the night.
    Demeter | You know, we're better than you, right? | I’ve asked the harbourmaster to count the piers when you leave. | Do admire the harbour. You can see all the way to the inferior one. | I’ve put your ship on the cover of our prospectus. It makes the port look busy.
    Doreen | Password! There isn't one! That's how I know you're a fucking liar! | That's how I know you're a fucking liar! | Password! There isn't one! That's how I know you're a fucking liar! | Password! There isn't one!
    Dr. Fennimore and Dr. Fennimore | Welcome to my laboratory. My laboratory. He's a growth. I'm a growth? I had the hat first, you prick. | I'm a growth? I had the hat first, you prick. | Welcome to my laboratory. My laboratory. He's a growth. I'm a growth? I had the hat first, you prick. | Welcome to my laboratory.
    Ennan | Finest copper on the disc. Don't read the wall. | If that's a pan under your coat I was never here. | Finest copper on the disc. Don't read the wall. | For you, two pans for the price of one. Put one under the other.
    George | Have you heard about these machines that are going to steal our weaving jobs? | You haven’t got one of those damned machines under that tarpaulin, have you? | Give me a minute. I’ve got half a sleeve to finish. | I made you a shirt. I guessed at the shoulders and allowed a bit for the empire.
    Gorm | Shh. Wipe your feet. And don't wave at them, they'll only pick it up. | Shh. Wipe your feet. | Shh. Wipe your feet. And don't wave at them, they'll only pick it up. | Come in. Quietly, now.
    Hadda | Mind the well. It minds you. | Take your hand off that rope. I know the weight of everybody I've put down there. | Mind the well. It minds you. | Here, give us a hand. Christ, it's nice to have somebody on this end.
    Herschel | Don't you dare light a match around here. The coal dust will go up, and we'll all be blown to hell. Now, what is it that you want here? | Wipe your boots on the way in. We’ve got quite enough of your muck here already. | Mind that bucket. We’re using it to hold the roof up. | I’ve saved you a seat by the stove. It’s out, obviously.
    Ida | Don't move! It's ticking! It was ticking before you came! It's been ticking since I fucking got it! | Don't move! It's ticking! | Don't move! It's ticking! It was ticking before you came! It's been ticking since I fucking got it! | It was ticking before you came!
    Ilshu | Sign here. It says you were never here. | Keep your hands where I can see them. The minutes are still soft. | Sign here. It says you were never here. | I've put you down as a regular. You need only make the one thumbprint now.
    King Shumeb | Kneel. Or two-thirds kneel, we're not fussy. | We can see both your knees from here. | Kneel. Or two-thirds kneel, we're not fussy. | Leave the kneeling. Come and sit up here. Tell us what the back of our head looks like on the money.
    Kubbat | It says you're short, and that you'll die wet. I only translate. | It would like you to stand farther back. A good deal farther. I'll tell you when. | It says you're short, and that you'll die wet. I only translate. | It made a little noise when your sail came round the point. I may have made one myself.
    Lady Saelind | An orc, and on the good rug. I shall put you under O. I shall put the rug under R. | An orc, and on the good rug. | An orc, and on the good rug. I shall put you under O. I shall put the rug under R. | Come in. Mind the ribbon.
    Lewis | I wonder if the old man is ever going to have a problem with us chopping him down every day. | I heard a noise in the trunk this morning. Sounded a lot like your name. | Same tree. Same number of planks. I’ve stopped counting the rings. | I made you a chair. If it starts sprouting, bring it back.
    Lisa | This stuff looks so pretty, but it'll make you sink like a stone. We just can't seem to get rid of it fast enough. | I’m keeping an eye on you. And a hand on the good necklace. | The beans did well this year. Would you like some gold with them? | Hold out your hand. I made this one light enough to swim in.
    Magda Mostly | Which door did you use? It doesn't matter. Whichever it was, the other three are furious. | Which door did you use? | Which door did you use? It doesn't matter. Whichever it was, the other three are furious. | Come in. Mind the wet step.
    Mr. Quill | Good morning. Please take a number. I'm afraid I'm dead, but I can see you at ten. | Please take a number. | Good morning. Please take a number. I'm afraid I'm dead, but I can see you at ten. | Good morning. I'm afraid I'm dead, but I can see you at ten.
    Nev | Three of these are mine. That one just turned up. Don't lend it money. | Don't lend it money. | Three of these are mine. That one just turned up. Don't lend it money. | Three of these are mine. That one just turned up.
    Nib | You are four minutes early. Please go away and come back. And kindly stop humming. | You are four minutes early. | You are four minutes early. Please go away and come back. And kindly stop humming. | Right on time. Thank you.
    Norman | Oh, God, people. Hello. I'm a bomb. I had that written down, and it still came out wrong. | Oh, God, people. | Oh, God, people. Hello. I'm a bomb. I had that written down, and it still came out wrong. | Hello. I'm a bomb.
    Orla | Elf, are you? Wipe your mouth, you've got spoon all over it. | Wipe your mouth, elf. | Elf, are you? Wipe your mouth, you've got spoon all over it. | Come in. Mind the jam.
    Plongar the Relentless | Who's that? Is it sharp? Are you sharp? Stand over there. Further. There's a second fucking bunker, stand in that. | Are you sharp? Stand over there. | Who's that? Is it sharp? Are you sharp? Stand over there. Further. There's a second fucking bunker, stand in that. | Stand over there. Further.
    Pock | Don't tell me! Dwarf. Pipe smoke, wet boots, and somebody who hums on the toilet. I'm never wrong. | Don't tell me! Dwarf. | Don't tell me! Dwarf. Pipe smoke, wet boots, and somebody who hums on the toilet. I'm never wrong. | I'd know those wet boots anywhere.
    Reg | Have you considered what would become of your crew if you died? Here, nothing. They'd see you at breakfast. Sign at the bottom. | Sign at the bottom. | Have you considered what would become of your crew if you died? Here, nothing. They'd see you at breakfast. Sign at the bottom. | They'd see you at breakfast.
    Sister Belet | Come in. There's nobody here. That's rather the trouble. | How many of you are there? Count again, please. I shall want the same number going out. | Come in. There's nobody here. That's rather the trouble. | Come in through the kitchen. You may leave your boots by the others. Officially, those are all mine.
    Teen Wibble | I can build an engine out of a bucket. I can't find one switch. Don't help. You've got the face of somebody who helps. | Don't help. You've got the face of somebody who helps. | I can build an engine out of a bucket. I can't find one switch. Don't help. You've got the face of somebody who helps. | I can build an engine out of a bucket.
    Temmet | She floats, does she? Give me an hour and some tar and she'll float on purpose. | Get your bloody foot off that. That's a boat. Well, it was going to be. | She floats, does she? Give me an hour and some tar and she'll float on purpose. | I knew it was you. I can hear that loose plank of yours half a mile out. Come on, let's fix the bastard.
    The Docent | I’ll need your name for the register. And if you happen to know his, we’ve left a space. | Your last visit warranted a second page in the register. | Would you sign here? It’s the only way we remember anybody. | I knew it was you. For once I didn’t have to look it up.
    Thistledown | Good morning! Mind your shoes, that bit's still warm. Could I interest you in a sausage? No? It's the leaves, isn't it? You've heard about the fucking leaves. | Oh, not more salad. | Good morning! Mind your shoes, that bit's still warm. Could I interest you in a sausage? No? It's the leaves, isn't it? You've heard about the fucking leaves. | Come in. Try the sage ones.
    Uzgash | You're a goblin. You waved. Who were you waving at? It wasn't me. It's never me. | Who were you waving at? | You're a goblin. You waved. Who were you waving at? It wasn't me. It's never me. | Oh! Was that for me?"
  `);
});
