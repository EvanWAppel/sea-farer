import { SEA_CLAIMS } from "../content/claiming";
import { reasonable } from "../content/seas/reasonable";

export function plateFor(name: string) {
  const colours = SEA_CLAIMS.find((s) => s.sea === name)?.colours ?? reasonable.colours;
  if (!colours) throw Error("Missing Reasonable Sea plate");
  return { "--plate": colours.plate, "--plate-words": colours.words };
}
