import { HULLS } from "./hulls";

export const UR_PRICES = {
  lamp: 300,
  bitumen: 15,
  tar: 0,
  steam: 200,
  sloop: 220,
  strakes: 150,
  brig: HULLS.brig.worth,
  frigate: HULLS.frigate.worth,
} as const;
export type UrPurchase = keyof typeof UR_PRICES;
export const TAR = { bitumen: 3 } as const;
const sloop = `Carries ${HULLS.sloop.hold}. Take command here.`;
export const UR_SHOP = {
  sloop,
  names: {
    lamp: "Fit a big lamp",
    strakes: "Fit a strengthened hull",
    brig: "Buy a sailing brig",
    frigate: "Buy a sailing frigate",
    bitumen: "Buy bitumen",
    tar: "Tar this hull",
    steam: "Fit a steam engine",
    sloop: "Buy a sailing sloop",
  },
  about: {
    lamp: "Lights more of the chart in fog and dark.",
    strakes: "Iron strakes. The first set adds one to crossing fitness unless the hull is tarred.",
    brig: "Take command here. Your old ship goes home.",
    frigate:
      "That one's built for the deep sea. I don't know why I made it. Nobody here goes to the deep sea. I had the wood, and it was a long fucking winter.",
    bitumen: "The priests sell it by the slab. Burns as long as coal.",
    tar: "Adds one to crossing fitness. Iron strakes give the same point.",
    steam:
      "“Hear that? That’s my copper. What? I SAID THAT’S MY COPPER.” Burns coal, bitumen or timber.",
    sloop: `${sloop} Temmet makes up the crew and sends your old ship home with anything that won’t fit.`,
  },
  command: (called: string) =>
    `You’re in command of the ${called}. Your old ship is on her way home.`,
  coin: (n: number) => `${n} coin`,
  costs: (price: string) => `Costs ${price}.`,
  tarred: "Tarred hull",
  dug: "Dig bitumen at the pit marked on the chart.",
  aboard: (n: number, coin: number) => `Bitumen aboard ${n} · ${coin} coin`,
};
