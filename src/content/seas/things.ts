export const giver = {
  spare: "The Reasonable Sea",
  bottle: "Mai Tai Town",
  blank: "Kopekiya",
  silence: "The Bleeding Edge",
} as const;
export type Thing = keyof typeof giver;

export const things = {
  open: "Open Marguerite’s bottle",
  opened: "Opened Marguerite’s bottle.",
  norman:
    "Ooh. That's gone all the way to my fins. Do you know, I can see every face in that audience, and I don't mind them. Is this what people have? All the time? Fucking hell. Right. Put me on.",
  quill:
    "Thirty-one people have come to my funeral. I had put out four chairs. I am told that there is a bottle, and I should like it minuted that I do not mind the reason.",
  hang: "Hang the ENGAGED sign",
  round: `The night round stops to read your sign. "'Engaged.' Come along, Sister. We don't interrupt." The lamp goes round you, and somebody leaves a biscuit on the rail.`,
  interchange:
    "One go on Hob's foghorn and the lot of them stood aside. Six currents and forty boats, and every one of them looked at us as if we'd sworn in church.",
  box: "Buy a long box",
  bev: "I've got one long box left over, seven foot, brass corners. The motel sent it back because it was too nice. I've been keeping blankets in it. If you know somebody tall, I'd sooner it got used.",
  delivered: "Gave Countess Ottoline the long box.",
} as const;
