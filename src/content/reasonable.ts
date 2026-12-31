import type { Good } from "./goods";

export const INDUSTRIES = {
  provisions: "Farm",
  timber: "Woodlot",
  fibre: "Flax field",
  ore: "Prospector's shaft",
  coal: "Charcoal kiln",
} as const satisfies Partial<Record<Good, string>>;
export type Product = keyof typeof INDUSTRIES;
export const PRODUCTS = Object.keys(INDUSTRIES) as Product[];

/** Reasonable Sea playtest values. Storage is per good, fuel is counted in whole units. */
export const LOCAL = {
  localHabit: "loyal",
  arrival: 42,
  interval: 8,
  skiff: { sail: 60, steam: 120, solar: 150 },
  fuel: 8,
  provisions: 18,
  hailLevel: 3,
  warehouse: 80,
  collector: 40,
  perDay: 4,
  facility: 60,
  daily: 1,
  slots: [1, 4, 7],
  wreckDays: 2,
  salvage: 3,
  wreckLimit: 200,
} as const;

export const LOCAL_WORDS = {
  unload: "Make room in the cargo hold for the fuel before changing engines.",
  sale: "Buy a skiff for coin",
  ready: "Change ships on the Ship page. A steamer needs fuel before it can make way.",
  buy: (drive: string, price: number) => `Buy ${drive.toLowerCase()} skiff · ${price} coin`,
  first: "First drive free at home",
  bunker: "Fuel hold",
  full: "Full",
  fullest: "Fullest shelf · bar across the top when full",
  stores: "Warehouses and collectors",
  warehouse: (room: number) => `Buy warehouse · +${room} each · ${LOCAL.warehouse} coin`,
  build: `Build a collector at a known site to move up to ${LOCAL.perDay} units a day into stores. It stops when that shelf fills.`,
  collector: (good: string) => `Collect ${good} · ${LOCAL.collector} coin`,
  works: (good: string) => `${good} · up to ${LOCAL.perDay} a day`,
  independent: "Island industries",
  anywhere: "These work without a natural site. Each stops when its shelf is full.",
  facility: (product: Product) =>
    `Build ${INDUSTRIES[product].toLowerCase()} · ${LOCAL.facility} coin`,
  output: (product: string) => `${product} · ${LOCAL.daily} a day`,
  working: "In production",
  route: "Choose cargo",
  legs: { out: "Outward", back: "Return" },
  none: "Empty",
  later: `More cargo slots at levels ${LOCAL.slots[1]} and ${LOCAL.slots[2]}.`,
  wreck: "Fresh wreck",
  salvage: (n: number) => `Take salvage (${n})`,
  hours: (n: number) => `${n} h left`,
  slow: "Half ahead near land",
};
