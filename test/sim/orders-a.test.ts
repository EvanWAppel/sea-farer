import { describe } from "vitest";
import { daysOfOrders } from "../helpers/orders";

describe("twenty days of orders, sensible and not, in company: a", () => daysOfOrders("a"));
