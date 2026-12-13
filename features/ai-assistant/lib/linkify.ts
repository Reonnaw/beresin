export type TextPart = { type: "text"; value: string } | { type: "link"; value: string; href: string };

/** Pages of the app that an answer may point to; anything else stays plain text. */
const ROUTE =
  /(?<![\w/.-])\/(?:workbench|cart|checkout|account|login|register|forgot-password|service\/book|service\/track|spare-parts(?:\/[A-Za-z0-9-]+)?)(?![\w/-])/g;

/** Splits an answer into text and links to known pages, e.g. "/spare-parts" or "/service/book". */
export function splitRoutes(text: string): TextPart[] {
  const parts: TextPart[] = [];
  let last = 0;
  for (const match of text.matchAll(ROUTE)) {
    const index = match.index ?? 0;
    if (index > last) parts.push({ type: "text", value: text.slice(last, index) });
    parts.push({ type: "link", value: match[0], href: match[0] });
    last = index + match[0].length;
  }
  if (last < text.length) parts.push({ type: "text", value: text.slice(last) });
  return parts;
}
