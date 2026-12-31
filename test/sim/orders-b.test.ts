import { describe } from "vitest";
import { daysOfOrders } from "../helpers/orders";

// Leave two possible escorts when the first captain sets off raiding.
describe("twenty days of orders, sensible and not, in company: b", () => daysOfOrders("b", 3));
