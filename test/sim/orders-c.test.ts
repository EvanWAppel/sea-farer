import { describe } from "vitest";
import { daysOfOrders } from "../helpers/orders";

// Seed "c" stopped sending a captain raiding once planets had more sites (save version 10), and which
// days have a raid in them is luck. Seed "h" has everything in it.
describe("twenty days of orders, sensible and not, in company: c", () => daysOfOrders("h"));
