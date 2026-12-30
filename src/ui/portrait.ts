/** The shared library runs dev modules from a different origin. Stable editions each have their own base. */
export function portraitUrl(
  contact: { portrait: string },
  base = import.meta.env.BASE_URL,
  from = import.meta.url,
): string {
  return new URL(base + contact.portrait, from).href;
}
