# Saying more at sea

**Status: Done,** built on the night of 2026-12-31 (fa22ac9, D-147). Evan still has it to play. Asked for by Evan, 2027-01-01. Words only, so it can be built at any point, before or after
[Saying more](saying-more.md).

## What the player sees

The boats, captains, envoys and cards they meet between islands have more to say, and it is about something. The cousin who bought
a jetty has been watering it. The keeper of the lighthouse going the other way had a suitcase.

## Why

Evan, 2027-01-01, asked for a pass on "the dialogue for everything", because it is "a little too short in general and sometimes
unspecific". Asked whether passing boats, captains and event cards should be longer too, Evan said yes.

## Canon

No rule changes. The lines follow the writing guide in [People remember](people-remember.md).

## Decided

- **The 97 lines below change.** Anything not listed stays as it is.
- **What is heard over and over stays short:** most of the greetings, every parting, the crew's notices, and everything said in a fight.
- **The Bureau, the Company, the Attendants and patrols** stay deadpan and don't swear. The Unmoored do.
- **The cards were mostly long enough.** What changes is chiefly the choice that does nothing, which now gets a better ending. It still
  does nothing.

## The lines that change

`{island}` is the island's name, as in the code.

### Passing boats

In `MEETING_WORDS`, in `src/content/boats.ts`.

| Who, and when | Now | New |
|---|---|---|
| A passing trader, hailed | They wave. It's a professional wave, and commits them to jack shit. | They wave. It's a professional wave, and commits them to jack shit. The one with the ledger is already looking past you, to see how low you sit in the water. |
| A passing trader, hailed | They've been out here a long time and are sick of each other's faces. Yours will do. | They've been out here a long time and are sick of each other's faces. Two of them haven't spoken since a thing about an egg. Yours will do. |
| A pirate, hailed | They say it's their day off. They don't say from what, and you don't ask. | They say it's their day off. They don't say from what, and you don't ask. One of them has started a jigsaw on the powder keg, and would like you not to rock anything. |
| A pirate, hailed | They look over your boat like one of you is about to sign for it. | They look over your boat like one of you is about to sign for it. Somebody at the back is pacing out your deck from over there, and writing it down. |
| A patrol, hailed | They are on patrol. They have been past here twice, and it was fine both times. | They are on patrol. They have been past here twice, and it was fine both times. They had allowed for it not being fine, and have brought sandwiches for that as well. |
| A patrol, hailed | They have a list of ships to look out for. They look for yours on it, slowly. | They have a list of ships to look out for. They look for yours on it, slowly, with a finger. Then they turn it over, and look on the back. |
| A pirate who wants paying | They explain that this is a toll road. You point at the sea. They say it's a wide fucking road. | They explain that this is a toll road. You point at the sea. They say it's a wide fucking road, and have you any idea what it costs to keep it this flat? |
| A pirate who wants paying | They're collecting for a good cause. They're the cause. | They're collecting for a good cause. They're the cause. One of them has had a bad chest since Tuesday, and he's pushed forward to cough for you. |
| A pirate who wants paying | They've worked out what you'd pay to be anywhere else, and rounded up. | They've worked out what you'd pay to be anywhere else, and rounded up. They show you the sum. It's good arithmetic, and it has your hat in it. |
| A pirate who wants paying | They regret the inconvenience, and have a form for it. The form has a fee. | They regret the inconvenience, and have a form for it. The form has a fee. The fee is for the man who wrote the form, and he's the big one, with the hook. |
| Anybody, telling the player about an island | They mark {island} on your chart. They'd rather not say how they know, and you'd rather not hear. | They mark {island} on your chart, and go over it twice. They'd rather not say how they know, and you'd rather not hear. They ask you to say it was already on there. |
| Anybody, telling the player about an island | They've been to {island}. It was there at the time. | They've been to {island}. It was there at the time. They had a good look at it, from the boat, and somebody's hat blew ashore, and they decided he'd been meaning to get a new one. |
| Anybody, telling the player about an island | They say to try {island}. Try what, they don't say. | They say to try {island}. Try what, they don't say. They look at each other first, and one of them says you'll know it when it's got hold of your leg. |
| Anybody, telling the player about an island | {island} comes up twice in conversation, so you write it down. | {island} comes up twice in conversation, and both times somebody changes the subject to soup. So you write it down. |
| Anybody, telling the player about an island | Somebody they owe money to lives on {island}. Go say hi. Don't mention them. | Somebody they owe money to lives on {island}. Go say hi. Don't mention them. If she asks, they drowned, and it was very sad, and it was before the fourteenth. |
| Gossip, in easy waters | Timber is up. Their opinion of timber is down. | Timber is up. Their opinion of timber is down. They bought forty planks on Monday, and when they got them home it was thirty planks and a very confident drawing. |
| Gossip, in easy waters | The tide went out on Tuesday and has asked for an extension. | The tide went out on Tuesday and has asked for an extension. There's a man sitting on the beach with his boots in his hand, telling everybody that it'll be back. He's been saying it in a nicer and nicer voice. |
| Gossip, in easy waters | Their dumbass cousin bought a jetty. It's two feet higher than it was when he bought it. | Their dumbass cousin bought a jetty. It's two feet higher than it was when he bought it. He thinks it's growing. He's been watering it, and nobody's got the heart. |
| Gossip, in easy waters | A man in the last port sells maps of where the water used to be. He has had to reprint. | A man in the last port sells maps of where the water used to be. He has had to reprint. He does a nice one of a beach you can still see from his window, if you stand on the other maps. |
| Gossip, in easy waters | Someone has been numbering the gulls. The gulls have started answering to it. | Someone has been numbering the gulls. They got up to three hundred and six. The gulls have started answering to it, and there are two Forty-Ones, and they won't be in the same harbour. |
| Gossip, in middling waters | They passed a lighthouse going the other way. | They passed a lighthouse going the other way. The keeper was out on the step with a suitcase. He asked them if this was the right way to the sea, and they didn't know what to fucking tell him. |
| Gossip, in middling waters | They dropped a coin overboard last month. It came back, with change. Nobody's spending it. | They dropped a coin overboard last month. It came back, with change. It was wrapped in a bit of weed, and it was the right change. They keep it in a cup by itself. Nobody's spending it. |
| Gossip, in middling waters | Their compass has been right all week, and it's scaring the shit out of everybody. | Their compass has been right all week, and it's scaring the shit out of everybody. Six years it's pointed at the cook. Now it points north, and the cook's stopped eating. |
| Gossip, in middling waters | An island they trade with has stopped receiving visitors. It has asked to be written to. | An island they trade with has stopped receiving visitors. It has asked to be written to. They sent a postcard, and the answer was four pages long, and it remembered all their birthdays. |
| Gossip, in middling waters | They hired a new hand in the fog. In better light he's a very good drawing of one. Works hard, though. | They hired a new hand in the fog. In better light he's a very good drawing of one. Works hard, though. He's asked for Sundays off and a place to lie flat, and they've had worse men want more. |
| Gossip, in hard waters | They've met you before. It went well. They ask you not to fuck it up this time. | They've met you before. It went well. You sang, and you gave one of them your coat, and she's wearing it. You've still got yours on. They ask you not to fuck it up this time. |
| Gossip, in hard waters | They were here first, and then they were here again, and they'd like to stop now. | They were here first, and then they were here again, and they'd like to stop now. They've started leaving a plank floating so they can tell. There are nine planks. They only brought the one. |
| Gossip, in hard waters | The sea has asked them how much they weigh. They gave a false name. | The sea has asked them how much they weigh. It asked quite casually, on a flat night, about three. They gave a false name. They don't know why, it hadn't asked for that, and now it uses it. |
| Gossip, in hard waters | They used to have a larger ship. It is still out there, they say, being larger. | They used to have a larger ship. It is still out there, they say, being larger. They see a light some nights and don't wave. They say that you can grow out of a ship, and that it can go the other way. |
| Gossip, in hard waters | At night you can hear the water land. They will not say on what, only that it says thank you. | At night you can hear the water land. They will not say on what, only that it says thank you. One of them has started saying you're welcome. The others have moved his bunk. |
| Made to hand over their coin | They hand it over without counting it, so now you get to, like a clerk. | They hand it over without counting it, so now you get to, like a clerk. They stand and watch your lips move. One of them says the next number, to help, and it's the wrong one. |
| Made to hand over their coin | They pay, and ask for a receipt. You find that you have written one. | They pay, and ask for a receipt. You find that you have written one. You've dated it. You've put “with thanks”, for fuck's sake. |
| Made to hand over their coin | They say they were going to throw it away anyway, and by the end they believe it. | They say they were going to throw it away anyway, and by the end they believe it. Somebody even looks sorry for you, having to carry it. |
| Asked for their coin, and keeping it | They think about it for as long as is polite. Fuck no. | They think about it for as long as is polite. They go below, and there's a show of hands. Fuck no. |
| Asked for their coin, and keeping it | They ask: or what? You were hoping nobody would ask that. | They ask: or what? You were hoping nobody would ask that. You look round at your crew. Your crew would also like to know. |
| Asked for their coin, and keeping it | They laugh, then see you're serious, then laugh harder. | They laugh, then see you're serious, then laugh harder. They fetch a man up from below who was asleep, so he won't have missed it. |
| A toll refused | They are disappointed. They begin loading the disappointment. | They are disappointed. They thought that you had a kind face. They begin loading the disappointment. |

### Captains

In `AT_SEA`, in `src/content/captain-words.ts`.

| Who, and when | Now | New |
|---|---|---|
| A captain of the player's, met at sea | They ask if this is an inspection. You say no. They stop standing in front of something. | They ask if this is an inspection. You say no. They stop standing in front of something. It was a goat, and it's wearing your flag, and you've said that it's not an inspection. |
| A captain of the player's, met at sea | They have a list of shit that isn't their fault. It's been kept up to date. | They have a list of shit that isn't their fault. It's been kept up to date. Number nine is “the other ship”, and they'd rather you got to that by yourself. |
| The same captain, content, asked how it is going | It's going well. They'd like that in writing, so you write it down. | It's going well. The bosun's had a baby, and they've missed every rock but one. They'd like that in writing, so you write it down, and they have you spell “but one”. |
| The same captain, content, asked how it is going | The ship's sound, the crew's fed, and nobody has asked what the hell they're for. | The ship's sound, the crew's fed, and nobody has asked what the hell they're for. They did ask themselves, one night in the spring, but there was a sail to see to, and it passed. |
| The same captain, content, asked how it is going | They have no complaints. They have looked. | They have no complaints. They have looked. They turned out a whole drawer for you, and all they found was a letter to their sister that they'd forgotten to post. Would you? |
| The same captain, unhappy | They say they're fine, twice, with a fuck-you folded into the pause. | They say they're fine, twice, with a fuck-you folded into the pause. Then they tell you how the gulls are, at some length. The gulls feel taken for granted. |
| The same captain, unhappy | They ask whether you've been getting their letters. You both know that you have. | They ask whether you've been getting their letters. You both know that you have. They say there was one in particular, with a pressed flower in it, and they watch your face. |
| The same captain, open to offers | They mention, not to you in particular, what other people pay. | They mention, not to you in particular, what other people pay. They mention it to the mast. They say some people even remember to ask about a person's knee. |
| The same captain, open to offers | There's a letter on the table, turned over. It has some other bastard's crest on the back. | There's a letter on the table, turned over. It has some other bastard's crest on the back. It's been read so often that it's gone soft, and they put a cup down on it, slowly, so you'll see. |
| The same captain, open to offers | They ask what you'd do without them. They seem to want a number. | They ask what you'd do without them. They seem to want a number. You say you'd manage, and you hear it come out, and they nod, and write that down instead. |

### The four powers' envoys

In `VOICES`, in `src/content/power-words.ts`. Only the Unmoored swear.

| Who, and when | Now | New |
|---|---|---|
| The Bureau, wanting tribute | Your islands have been found to be on the sea, which is ours to measure. There is a fee. | Your islands have been found to be on the sea, which is ours to measure. We measured around them, and it took an additional afternoon. There is a fee for the afternoon. It recurs. |
| The Bureau, asking for a truce | The war is over its allotted time. Please initial here. | The war is over its allotted time. It was entered as nine days, and the man who booked the boats has asked for them back. Nobody need have won. Please initial here, and here, where it says “weather”. |
| The Bureau, offering a pact | You have been assessed, and come out level. We propose to stay that way together. | You have been assessed, and come out level. This is uncommon. It was checked by a second man, who was sent for. We propose to stay that way together. There would be a plaque, of modest size. |
| The Bureau, declaring war | Form enclosed. You needn't fill in anything. | Form enclosed. You needn't fill in anything. We have taken the liberty of putting down that you were surprised. |
| The Company, wanting tribute | We noticed your islands, and nobody was noticing them back. We could go on not taking them. | We noticed your islands, and nobody was noticing them back. We stood on one for most of a morning, and were offered nothing but tea. We could go on not taking them. It is a service, and it is billed by the day. |
| The Company, asking for a truce | This war is costing more than it fetches. We would like to write it off. | This war is costing more than it fetches. We have put it up for sale twice, and had one offer, from a man who wanted the drums. We would like to write it off. If you signed beneath, we could both call it stock. |
| The Company, offering a pact | You have become a going concern. We prefer those with a contract. | You have become a going concern. We had you down as wreckage, and had set aside a shelf. We prefer those with a contract. Kindly keep somebody standing next to your things, and we shall keep our hands in our pockets. |
| The Company, declaring war | You have been declared abandoned. | You have been declared abandoned. We did knock. Please leave everything where it is. |
| The Unmoored, wanting tribute | You keep going on about islands. We don't know what the fuck those are, but we could quit landing on them. | You keep going on about islands. We don't know what the fuck those are. Every time we come over to say hello there's a bump, and everybody's shouting. We could quit landing on them. It'd take a lot of steering, and steering's thirsty work. |
| The Unmoored, asking for a truce | We're fresh out of people to hit. Give us a few days. | We're fresh out of people to hit. We've had to start on the ones we like. Old Brannoch's had the same black eye off both sides. Give us a few days. We'll come back and do it right. |
| The Unmoored, offering a pact | You float. We respect the shit out of that. | You float. We've been watching, and you went to sleep, and you were still floating in the morning. We respect the shit out of that. Come alongside some time. Bring your mum, if she floats. |
| The Attendants, wanting tribute | The machine has mentioned you. We could mention, in reply, that you are generous. | The machine has mentioned you. It was between two other noises, but eleven of us heard it, and one has had to lie down. We could mention, in reply, that you are generous. It does like to have something to go on. |
| The Attendants, asking for a truce | It was resolved to stop. One abstention, from under the floor. | It was resolved to stop. The motion was put on Monday, and read back, and somebody asked what we had been fighting about, and the minutes do not say. There was one abstention, from under the floor. |
| The Attendants, offering a pact | The machine hums when you go by. We are told this is good. | The machine hums when you go by. It is a fourth higher than the usual hum, and it goes on for a little after you have gone. We are told this is good. We should like you to go by more often, and we should like not to sink you while you do. |

### Event cards

In `src/content/events.ts`. Each row is what the card says after a choice.

| Who, and when | Now | New |
|---|---|---|
| A bottle, written back to as the sea | You write that the sea got their letter and is looking into it. You throw in two coin for the trouble. It's the nicest the sea has ever been to anybody. | You write that the sea got their letter and is looking into it. You say it's had a lot on. You throw in two coin for the trouble, and you sign it with a wavy line. It's the nicest the sea has ever been to anybody. |
| A bottle, thrown back | You put it back. Off it goes, bobbing along like a man who's been told to try the next window. | You put it back. Off it goes, bobbing along like a man who's been told to try the next window. Somebody had drawn a little fist on the cork, and it's still shaking it at you. |
| A second bottle, let go by | You let it go by. Somebody's going to sit on a beach waiting to hear from the sea. Join the club. | You let it go by. There were forty-one things on that list, and number six was a dog. Somebody's going to sit on a beach waiting to hear from the sea. Join the club. |
| Rain, sailed out of | The cloud takes a while to notice you're gone. Then it comes hustling after you, acting like it was headed that way anyhow. | The cloud takes a while to notice you're gone. It goes on raining on the place where you were, good and hard, really making its point. Then it comes hustling after you, acting like it was headed that way anyhow. |
| A vote, gone along with | You say you'll go along with it, whatever it is. There's a cheer. Part of that cheer sounds scared shitless. | You say you'll go along with it, whatever it is. There's a cheer. Part of that cheer sounds scared shitless. Later on you find a spoon on your pillow, with a ribbon on it, and nobody will say if that's good. |
| One fish, put back | The fish hangs around next to the boat for a while, waiting on a receipt. | The fish hangs around next to the boat for a while, waiting on a receipt. In the end one of the crew writes it one. It reads it, both sides, and off it goes to work. |
| A form, used as scrap | You do the ship's accounts on the back. It's the better side. | You do the ship's accounts on the back. It's the better side. Under “reason for sailing” somebody has already put “because of Dennis”, in pencil, and you've got no Dennis. |
| Mr. Pellet, sent the other way | They thank you and head for the horizon. You've sent a lot of people to the horizon over the years, and not one of them ever came back to bitch about it. | They thank you and head for the horizon. They'd brought him a cake. You've sent a lot of people to the horizon over the years, and not one of them ever came back to bitch about it. |
| The night watch, with the lamp put out | You put your lamp out. A second later the light on the horizon goes out too. Well, shit. | You put your lamp out. A second later the light on the horizon goes out too. You stand there in the dark, and you've got a strong feeling that somebody out there is standing just like you are, with one hand on the lamp. Well, shit. |
| The rowboat, hidden from | You all lie flat on the deck like kids hiding from the landlord. After a while the rowboat says good night, to each of you, by name. | You all lie flat on the deck like kids hiding from the landlord. Somebody's stomach goes. After a while the rowboat says good night, to each of you, by name, and it does the cook twice, because it knows he was pretending to be a barrel. |
| The last biscuit, taken off the hook | Something takes the biscuit off the hook, salutes, and fucks off. | Something takes the biscuit off the hook, salutes, and fucks off. You didn't see much of it. It had a hand, and it was the right hand, so somebody's taught it. |
| Patches, left with a good question | You say that's a hell of a question. Then you go below, and stay there. | You say that's a hell of a question. Then you go below, and stay there. You can hear them up there past midnight, going round and round it. One of them used to be a shirt, and he's taking it the hardest. |
| The stew, left alone | You eat something cold. The knocking goes on till about ten, and by the end it just sounds hurt. | You eat something cold. The knocking goes on till about ten. It tries a tune at one point, and it's a good tune, and nobody joins in. By the end it just sounds hurt. |
| Interest, left alone | You close the lid, nice and quiet. Good for them. | You close the lid, nice and quiet. You put a cloth over it. You tell the crew to keep it down on that side of the boat, and they want to know why, and you go red. Good for them. |
| The bank, waved at | Your money sees you, and holds up one finger. It's with a customer, the little shit. | Your money sees you, and holds up one finger. It's with a customer, the little shit. It's got a desk. It's got a plant. You wait ten minutes, and then you find that you're sort of proud. |
| A chair, gone around | You go around. Nobody ever wants to be the first one to sit down. | You go around. Nobody ever wants to be the first one to sit down. The cook takes his hat off to it as you go past, and he couldn't tell you who for. |
| This way, kept to the right | Something huge goes by on your left, and takes a long time doing it. It thanks you, with a horn you can feel in your ass. | Something huge goes by on your left, and takes a long time doing it. There are little windows, and in one of them somebody's brushing their teeth. It thanks you, with a horn you can feel in your ass. |
| A bucket, left alone | Off it goes, back to the edge, bumping along the top of the water like a dog that's been told. | Off it goes, back to the edge, bumping along the top of the water like a dog that's been told. Just before it goes over somebody down there gives the rope a little shake, to see if it's really empty. |
| Views of the edge, turned down | She looks at you, then at the picture, and says she can wait. | She looks at you, then at the picture, and says she can wait. She says everybody comes round to it in the end. She's left the eyes till last, and she starts mixing a tired sort of blue. |
| The other one, and nobody can read | So do they. It's a hell of a nice afternoon. | So do they. It's a hell of a nice afternoon. You swap a ham for some onions, and everybody's very careful to call everybody “you there”. When they go they pat your rail, just the once, on the spot where the paint's worn. |
| Two receipts, waved at | They wave back. They stick around a while, talking about where in your boat the beds would go. | They wave back. They stick around a while, talking about where in your boat the beds would go. He thinks along the wall. She thinks under the window. She's right, goddamn it, and you move your bunk that night. |
| The hermit, told it was somebody else | He's relieved. Then he's a little hurt. | He's relieved. He shakes your hand, and he goes back up the beach. Then he stops, and turns round, and he's a little hurt. Eleven years, he says, and nobody's even come to look. |
| A flag, saluted | It hangs there, dead still. The second you turn your back, it doesn't. | It hangs there, dead still. The second you turn your back, it doesn't. You turn round quick and it's hanging there again, and it looks pleased with itself. You do this for longer than you'd want written down. |
| The bearer, told you only sail here | He writes down that the sea is occupied, and rows on. Nobody says a damn word till he's gone. | He writes down that the sea is occupied, and rows on. He has very small oars. Nobody says a damn word till he's gone, and then everybody says how well he's doing, for his age. |
| A collection, wished luck | They say people have given them a shitload of luck already, and there's nowhere to put it. | They say people have given them a shitload of luck already, and there's nowhere to put it. They show you the shed. It's mostly horseshoes, and a man asleep who won a raffle. |
| The insurance, not your claim | He goes back over the policy, and finds that it wasn't anybody's. He takes the money home with him. | He goes back over the policy, and finds that it wasn't anybody's. It was taken out on a Wednesday, by a hat. He takes the money home with him, and will be writing to the hat. |
| A claim, with nothing to claim for | You say nothing happened. They put down that you are in shock. | You say nothing happened. They put down that you are in shock. They send a blanket, and a leaflet called “Afterwards”, and you read it twice, and some of it's a little close to home. |
| The something, still being engraved | They nod. They ask how many letters. You say it's a surprise, because you're a coward. | They nod. They ask how many letters. You say it's a surprise, because you're a coward. An old woman tells you she had eleven, in the sweepstake, and she squeezes your arm, and waits to see if your face moves. |
| A letter from a captain, filed | You file it under N, for nothing. There's a hell of a lot in there already. | You file it under N, for nothing. There's a hell of a lot in there already. On your way out you see that page nine has “are you eating?” at the bottom, very small, and you take that page with you. |
| An inch, with a bucket | They measure it again, and say that every bit helps. They mean it, too. | They measure it again, and say that every bit helps. They mean it, too. One of them asks if he might hold the bucket. He has worked there for thirty years, and it is the first time he has put any back. |
| The minutes, approved | He asks if there is any other business. Everybody looks at the sea until there isn't. | He asks if there is any other business. Everybody looks at the sea until there isn't. He writes that down, and how long it took, and that the one at the end had been crying. |
| A white tablecloth, and they buy some | They pay you in enemy money. It's the same goddamn money. | They pay you in enemy money. It's the same goddamn money. It's got the same man on it, and you'd been told that theirs had horns. |
| A white tablecloth, out of them too | Everybody agrees to carry on the war without paperwork. It feels a little naked. | Everybody agrees to carry on the war without paperwork. It feels a little naked. They shake hands all round before they go, and one of them says good luck, and then he remembers, and says he takes it back. |
| A piano, looked into | There's a lot of notes in there, and some other stuff people lost. | There's a lot of notes in there, and some other stuff people lost. Nine spoons, a set of teeth, and a wedding ring that's been tied to middle C so it'd ring. |
| Your vote, cast | Your ballot is returned within the week, asking whether that is your final handwriting. | Your ballot is returned within the week, asking whether that is your final handwriting. Somebody has put a small tick next to your answer, and then, in a different ink, a question mark. |
| An application, kept on file | You look in the file. That's a whole lot of people who think they could do your job. Good luck, assholes. | You look in the file. That's a whole lot of people who think they could do your job. One of them's your own cook, from the spring, and his reasons are good. Good luck, assholes. |

## Settled while drafting

Small gaps Claude filled. Evan can overrule any of them.

- No line is over 60 words, so none needs to come in turns.
- A line with the fact the player needs in it, such as a price, a distance or an island's name, keeps it at the front.
- The envoys' replies to gifts and letters stay short: they come back every time the player sends something.

## Out of scope

- New lines, cards or choices, and what any choice costs or gives.
- The stories about places in `src/content/tales.ts`, the lessons, and anything shouted or logged in a fight.
- The words of people who aren't built yet. Those are in their seas' entries.

## Done when

- Every line in the tables is in the game, and none of the old ones are left.
- The tests for the cards' words still pass as they are.
- Each line fits its panel at 200% text and on a phone's width, with the answers in reach.
- Evan has read them in the game.
