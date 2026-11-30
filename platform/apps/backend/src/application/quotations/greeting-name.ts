/**
 * The only visitor-typed text that goes into the "email me my estimate" message. Anything other
 * than letters, spaces, hyphens and apostrophes becomes a space, so the field can't carry a link,
 * markup or a second line.
 */
export const greetingName = (firstName: string) =>
  firstName
    .replace(/[^\p{L}\p{M}' -]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 40)
    .trim() || 'there';
