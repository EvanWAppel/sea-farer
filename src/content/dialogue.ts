/** A newline starts a line. Only a tab separates an authored name from its words.
 * Ordinary dots (including those in older saves) are always literal. */
export function spoken(name: string, words: string) {
  return `${name}\t${words}`;
}
