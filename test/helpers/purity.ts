import { dirname, resolve } from "node:path";
import { parseSync } from "vite";

/** Names that reach the page, the clock, the machine or hidden randomness. */
const BANNED = new Set([
  "Date",
  "Function",
  "Intl",
  "Temporal",
  "crypto",
  "document",
  "eval",
  "fetch",
  "globalThis",
  "indexedDB",
  "localStorage",
  "navigator",
  "performance",
  "process",
  "requestAnimationFrame",
  "self",
  "sessionStorage",
  "setInterval",
  "setTimeout",
  "window",
]);

const PURE = ["src/sim", "src/content"].map((d) => resolve(d));
/** The bot plays the game from outside: it may use its own files, and nothing pure may use them. */
const BOT = resolve("src/bot");

interface Node {
  type: string;
  [key: string]: unknown;
}

const isNode = (v: unknown): v is Node =>
  typeof v === "object" && v !== null && typeof (v as Node).type === "string";

/** What makes this file impure (D-002). Reads the syntax tree, so strings and comments don't count. */
export function violations(file: string, source: string): string[] {
  if (!file.endsWith(".ts") || file.endsWith(".d.ts")) return ["only plain .ts files belong here"];
  const parsed = parseSync(file, source);
  if (parsed.errors.length > 0) throw new Error(`${file}: ${parsed.errors[0]?.message}`);
  const found: string[] = [];
  const allowed = resolve(file).startsWith(`${BOT}/`) ? [...PURE, BOT] : PURE;

  const checkImport = (from: Node) => {
    const target = String(from.value);
    const path = resolve(dirname(file), target);
    if (!target.startsWith(".") || !allowed.some((d) => path.startsWith(`${d}/`)))
      found.push(`import of ${target}`);
  };

  const visit = (node: Node) => {
    if (node.type === "ImportExpression") found.push("dynamic import");
    if (node.type === "MetaProperty") found.push("import.meta");
    if (/^(Import|ExportNamed|ExportAll)Declaration$/.test(node.type) && isNode(node.source))
      checkImport(node.source);
    if (node.type === "Identifier" && BANNED.has(String(node.name))) found.push(String(node.name));
    if (node.type === "Identifier" && node.name === "Math") found.push("Math used as a value");
    if (node.type === "MemberExpression" && isNode(node.object) && isNode(node.property)) {
      if (node.object.type === "Identifier" && node.object.name === "Math") {
        if (node.computed || node.property.name === "random") found.push("Math.random");
        if (node.computed) visit(node.property);
        return; // plain Math.sin and friends are fine
      }
    }
    for (const value of Object.values(node))
      for (const child of Array.isArray(value) ? value : [value]) if (isNode(child)) visit(child);
  };
  visit(parsed.program as unknown as Node);
  return found;
}
