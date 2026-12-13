/** Removes control characters (keeps \n and \t), normalises line endings and trims. */
export function cleanUserText(value: string): string {
  return value
    .replace(/\r\n?/g, "\n")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .trim();
}

/**
 * Text that comes from the knowledge base or the database is placed inside XML-like prompt blocks.
 * Neutralising angle brackets stops it from closing a block early or faking a new one.
 */
export function escapeForPrompt(value: string): string {
  return value.replaceAll("<", "‹").replaceAll(">", "›");
}

/** Lower-case, accent-free, letters and digits only, padded with spaces for whole-word matching. */
export function normalizeForMatch(value: string): string {
  const flat = value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
  return ` ${flat} `;
}
