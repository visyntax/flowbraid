/**
 * The name the app shows for a document: its own, or `untitled` when it has none, or one that is
 * empty or only spaces. The format allows those, and an imported file may carry one, but the
 * document modal never saves them. The file name follows the same rule (`documentFileName`).
 */
export function documentTitle(name: string | undefined, untitled: string): string {
  return name?.trim() ? name : untitled;
}

/**
 * `text` cut to `length` characters with an ellipsis when it is longer. Characters are counted as
 * code points, so an emoji is never split.
 */
export function clipped(text: string, length: number): string {
  const characters = Array.from(text);
  return characters.length > length ? `${characters.slice(0, length).join("")}…` : text;
}
