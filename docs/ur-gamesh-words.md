# Ur-Gamesh

Drafts for Evan. The ordinary greetings and later lines are in [the entry](backlog/ur-gamesh.md).

| Island | Crew name | Contact | Wary | Warm |
|---|---|---|---|---|
| Gamesh | His Nibs | King Shumeb | We can see both your knees from here. | Leave the kneeling. Come and sit up here. Tell us what the back of our head looks like on the money. |
| Tell Ushmu | Nine High | Hadda | Take your hand off that rope. I know the weight of everybody I've put down there. | Here, give us a hand. Christ, it's nice to have somebody on this end. |
| Qarit | The Raft | Temmet | Get your bloody foot off that. That's a boat. Well, it was going to be. | I knew it was you. I can hear that loose plank of yours half a mile out. Come on, let's fix the bastard. |
| Zamug | Black Pudding | Kubbat | It would like you to stand farther back. A good deal farther. I'll tell you when. | It made a little noise when your sail came round the point. I may have made one myself. |
| Shikkar | Second Helpings | Amat | That's your cup there. I want to see the bottom of it before you leave. | Oh, thank fuck. Taste this. Everybody here thinks it's lovely and I think I've made soup. |
| Dubbar | The In Tray | Ilshu | Keep your hands where I can see them. The minutes are still soft. | I've put you down as a regular. You need only make the one thumbprint now. |
| Erubat | The Green Pan | Ennan | If that's a pan under your coat I was never here. | For you, two pans for the price of one. Put one under the other. |
| Hursan | The Big Stick | Dakku | If you've brought me shoes you can fuck right off. | I told a tree about you. Then I had to explain boats. We were up half the night. |
| Abna | Hush | Sister Belet | How many of you are there? Count again, please. I shall want the same number going out. | Come in through the kitchen. You may leave your boots by the others. Officially, those are all mine. |

The dialogue is in [ur-story.ts](../src/content/ur-story.ts). The greetings and endings are in [ur-gamesh.ts](../src/content/ur-gamesh.ts). The four errands are listed where the player collects them.

## First landing · any island

- **Portrait** · A priest in a blue fringed robe holding a brazier
- **Scene** · Two priests take an elbow apiece. Up the temple steps you go.
- **Temple priest** · Welcome, traveller. You have been chosen from everybody on the beach. You were the only one on the beach.
- **Temple priest** · For the sacrifice. If you would be so good as to step over the brazier.
- **Button** · Kick over a brazier
- **Button** · Accept your fate
- **Scene** · They carry you up onto the altar. Your heel touches the rim of the brazier.
- **Temple priest** · Kindly lie down. Not there, that is where the last one was.
- **Button** · Burn the fucker to the ground!
- **Log** · Kicked the brazier over. By the time we got down the steps the whole bloody temple was alight.
- **First contact** · You should have seen your face when they started to drag you to the altar!
- **Continue** · Go on
- **Another question** · About [island]

## Gamesh · King Shumeb

- **Greeting** · Kneel. Or two-thirds kneel, we're not fussy.
- **First fire here** · You burned my temple down. It took nine hundred years to build and you did it with your fucking foot.
- **Scene** · King Shumeb sends for you. He stands up and turns slowly round.
- **King Shumeb** · Two-thirds of me is god. The insurers want to know which third isn't. You've got eyes. Pick.
- **Button** · The legs
- **King Shumeb** · I fucking knew it.
- **Button** · The middle
- **King Shumeb** · That's my favourite third.
- **Button** · The head
- **King Shumeb** · Get out. No, come back, the priests want a word.
- **Temple priest** · You hold eight islands. The gods, should they be listening, would like you to have the ninth. There remains the matter of the sacrifices. Shall they go on?
- **Temple priest** · Travellers have stopped coming. We have been taking one another's people. The Gatherers have had to put to sea.
- **Button** · Keep the sacrifices
- **Button** · Burn every temple
- **Temple priest** · The doors are open. Would you please stand to one side? There are rather a lot of people coming out.
- **Temple priest** · Whom shall we take from now on?
- **Button** · Travellers
- **Temple priest** · Very good. We shall put the welcome party back on the beach.
- **Button** · My prisoners from fights
- **Temple priest** · We shall collect them after each engagement. There is no need to wash them.
- **Iconoclast** · The Unmoored trust you more. The Bureau of Levels and the Attendants trust you less.
- **Devout** · The Bureau of Levels and the Attendants trust you more. The Unmoored trust you less.
- **Log · travellers** · A woman at the quay wanted to know if we'd seen her husband. He'd gone ashore in Ur-Gamesh to buy a comb.
- **Log · travellers** · Letter from Ur-Gamesh. Somebody's come to collect a traveller's trunk. They'd rather have the traveller.
- **Log · prisoners** · The priests sent back a prisoner's boots. Our cook knew the feet.
- **Log · prisoners** · A woman asked what we'd done with the men we took in the last fight. Gave her the address of the temple.
- **Burned** · Two-thirds god, and not one temple to be it in. My legs are cold. That's how you know it's the fucking legs.
- **Kept** · The gods are pleased. The priests told me so, and I pay the priests. Well. You do, now.

## Tell Ushmu · Hadda

- **Greeting** · Mind the well. It minds you.
- **First fire here** · I'd already cleaned the bucket for you, you ungrateful shit.
- **Scene** · Hadda hauls the bucket up through nine cities. In the bottom, in a very small hand, is a shopping list.
- **Hadda** · Pickles, a comb, a lamp and something to read. Well, I'm not going down there to ask. You've got a boat.
- **Button** · Take the list
- **Hadda** · Amat pickles everything. Temmet cuts combs out of horn. Ennan for a lamp. Ilshu for the reading. Nothing sad, I think.
- **Hadda** · Shikkar for pickles, Qarit for a comb, Erubat for a lamp and Dubbar for something to read. Got the lot?
- **Button** · Send the shopping down the well
- **Hadda** · Empty. Polished. You can see my face in it. Christ, I look like my mother.
- **Burned** · Nobody goes down any more. I still send the bucket. It still comes back clean, the smug thing.
- **Kept** · There was a tinker on Tuesday. Nice hands. The bucket's lovely, anyway.

## Qarit · Temmet

- **Greeting** · She floats, does she? Give me an hour and some tar and she'll float on purpose.
- **First fire here** · You screamed just like the heron. We all remarked on it.
- **First fire elsewhere** · Heard about the fire. Would you mind standing on the bit that isn't reeds?
- **Scene** · A heron stands on one leg on the last plank of Temmet's unfinished boat. Somebody whispers, “Lal-Lal.”
- **Temmet** · Do you want to be the one who shoos a god? Because I fucking don't.
- **Button** · Tempt it off with a fish
- **Temmet** · There. Fish in the bird, bird on the bank. Quick, give us that hammer.
- **Button** · Finish the boat around it
- **Temmet** · Mind that hole when you get in. That's for the other leg, if it ever puts it down.
- **Temmet · Hadda’s list** · Wide teeth at one end, fine at the other. Can't say fairer, not knowing what it's got for hair.
- **Button** · Take a comb
- **Burned** · The heron came to look at the ashes. Didn't say a word. Judgemental fucking bird.
- **Kept** · Have you seen my cousin? He took a boat up to the temple. It's only a small boat. It's been a while.

## Zamug · Kubbat

- **Greeting** · It says you're short, and that you'll die wet. I only translate.
- **First fire here** · It bubbled for an hour after you left. Mostly swearing.
- **Scene** · A bubble breaks the skin of the bitumen. Kubbat inclines an ear.
- **Kubbat** · It says you owe it forty coins. It says it's been very patient.
- **Button** · Blow bubbles through a reed
- **Button · 40 coin** · Pay the lake
- **Kubbat** · I'll see it gets the money. Takes a while for a coin to sink. You can go.
- **Kubbat** · One little bubble for a question. Two for an insult. Take your thumb off the end.
- **Button** · Ask what the debt is for
- **Button** · Blow one long raspberry
- **Kubbat** · You've asked it to marry you. I'm going to pretend I didn't hear that.
- **Kubbat** · Interest, it says. On the reed.
- **Button** · Blow two bubbles
- **Kubbat** · It says you've got a filthy mouth, and we'll call it even.
- **Button** · Ask again
- **Burned** · I asked it how it felt about the fire. It said that'll be forty coins.
- **Kept** · It says thank you. It also asks if you've seen my assistant. No, sorry, that one's me asking.

## Shikkar · Amat

- **Greeting** · Sit down, have a drink. No, a small one. The big one's religious.
- **First fire here** · Best beer of the year, that vat, and you wouldn't even get in.
- **Scene** · They're drowning a man in beer. He's drinking it. The tide in the vat has gone out a good six inches.
- **Amat** · He's been in there since Thursday. He's asked for salted nuts.
- **Button** · Send the crew in to help him drink
- **Button** · Fish him out
- **Amat** · Your lot are up to their ankles now. He's down on all fours. God, he's competitive.
- **Button** · Pass round cups for the last of it
- **Amat** · Dry as a bone. He wants to know what time we open.
- **Button** · Pass the nuts
- **Amat** · Oh, well done. Now they all want another drink.
- **Amat** · He's got both arms round the tap. You'll have to give him something else to hold.
- **Button** · Offer him a pint and haul him up
- **Amat** · Got him. He's sitting on the steps with his pint, wringing his shirt out into it.
- **Button** · Send in the crew instead
- **Amat · Hadda’s list** · For the well? Here. Tell Hadda I want the jar. I don't care how far down it is.
- **Button** · Take pickles
- **Burned** · It's just beer now. People drink it and then they go home. I don't know what to fucking do with myself.
- **Kept** · Lovely body, this batch. Don't ask me that. Drink up.

## Dubbar · Ilshu

- **Greeting** · Sign here. It says you were never here.
- **First fire here** · I'd made out your receipt and everything. Do you know how long clay takes to dry?
- **First fire elsewhere** · In view of the fire, we would be grateful if you would leave the firing of the tablets to us.
- **Scene** · Ilshu turns half a broken tablet round. It fits this way too.
- **Ilshu** · It is either the name of our god or it needs more leeks.
- **Button** · File it as a name
- **Ilshu** · Under Names. A copy to the kitchen, as a courtesy.
- **Button** · File it as a soup recipe
- **Ilshu** · Under Soups. I shall inform the choir of the change.
- **Ilshu · Hadda’s list** · The first volume of a murder trial. If they want the verdict, send up a bigger bucket.
- **Button** · Take something to read
- **Burned** · I have four thousand receipts, and now the bastards are coming in to collect in person.
- **Kept** · Sign here for Tuesday's. It says they were never here. It is getting to be a long list.

## Erubat · Ennan

- **Greeting** · Finest copper on the disc. Don't read the wall.
- **First fire here** · One bad sacrifice, and now that's on the fucking wall as well.
- **First fire elsewhere** · After that business with the brazier, we've put yours in a bucket of sand. No offence.
- **Scene** · One complaint runs the length of the wall. It continues round the corner in smaller letters.
- **Ennan** · That one's from my mother. She's in the back. She wants her fucking money back.
- **Button · 30 coin** · Refund her
- **Ennan** · She's counted it twice and kissed you. I've had one of those in thirty years. The counting, I mean.
- **Button** · Tell Ennan to apologise
- **Ennan** · In front of everybody? Can't I just put my hand in the furnace?
- **Button** · Wait for him to say it
- **Ennan** · Mum. I'm sorry I sold you a pan with a hole in it. Oh, fuck me. She's crying. I'm crying.
- **Ennan · Hadda’s list** · Fill it when it gets down there. It'll be bloody empty by then if you fill it here.
- **Button** · Take a lamp
- **Burned** · Eleven people walked off that altar alive, and every one of them had bought a pan off me. Look at the wall. Look at the fucking wall!
- **Kept** · See that one? Bloke went off to the temple halfway through writing it. Best review I've got.

## Hursan · Dakku

- **Greeting** · They gave me trousers. I had a mountain, and they gave me trousers.
- **First fire here** · You ran like a deer. I used to know some deer.
- **Dakku** · I threw them in the sea. A fisherman brought them back, washed. I threw them down a hole. A child brought them back, fucking ironed.
- **Dakku** · Get them out past the shallows. Deep water. Please.
- **Button** · Take the trousers to sea
- **Ship's log** · Still in the shallows of Ur-Gamesh. Try here, or sail out into the deep water between seas.
- **Button** · Put the trousers over the side
- **Ship's log** · A fisherman rows alongside. He's washed them. He'd have dried them too but he didn't want to miss us.
- **Log · return 2** · A laundry boat brings them back clean, folded and warm. There's a little bag of cedar shavings in the crotch.
- **Log · return 3** · Back they come on a silver tray, freshly laundered. Two men in white gloves wait for us to try the fucking things on.
- **Portrait** · Dakku's trousers drying on a line over the sea
- **Ship's log** · Deep water. There's nobody out here to do the washing.
- **Button** · Put the trousers over the side
- **Log** · Put Dakku's trousers over the side. They struck out turnwise, at a very fair breaststroke.
- **Burned** · They let everybody go, and everybody ran for my mountain. I said, whatever they offer you, don't take the trousers.
- **Kept** · There were two lads up here, cutting cedar. Good lads. Where've they gone? You'd say, wouldn't you?

## Abna · Sister Belet

- **Greeting** · Come in. There's nobody here. That's rather the trouble.
- **First fire here** · I did pray for you. Then I moved the brazier a little closer to your foot.
- **Scene** · The swept floor lifts an inch. Somebody underneath takes a very deep breath.
- **Sister Belet** · Nobody must know there's a runaway here. I'd be obliged if you'd take the runaway somewhere you can't hear the runaway.
- **Button** · Take Pirrig aboard and sail out past the Gatherers
- **Pirrig** · I'M ESCAPING! I'M FUCKING ESCAPING! Sorry. Is this your boat?
- **Portrait** · Pirrig shouting through cupped hands
- **Log · aboard** · Pirrig, from inside a barrel. “ARE WE PAST THE GATHERERS?”
- **Log · aboard** · “I CAN STILL SEE ABNA!” Abna can still hear you.
- **Log · aboard** · “I'M BEING QUIET!” We've put the lid back on.
- **Log · clear of Ur-Gamesh** · Clear of Ur-Gamesh. Pirrig said thank you. Had to lean in and ask twice.
- **Burned** · Forty people in my temple, all of them hungry. It's never been so full. I've had to learn to fucking cook.
- **Kept** · There's another one under the floor. I'm not asking you to help. I'm asking you not to look down.
