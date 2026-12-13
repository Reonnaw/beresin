export type Chunk = { chunkIndex: number; content: string };

type Section = { path: string[]; lines: string[] };

const DEFAULT_MAX_CHARS = 1000;

function splitSections(body: string): Section[] {
  const sections: Section[] = [{ path: [], lines: [] }];
  const stack: string[] = [];
  let inFence = false;

  for (const line of body.replace(/\r\n?/g, "\n").replace(/<!--[\s\S]*?-->/g, "").split("\n")) {
    if (/^```/.test(line.trim())) inFence = !inFence;
    const heading = inFence ? null : /^(#{1,4})\s+(.+?)\s*#*\s*$/.exec(line);
    if (heading) {
      const level = (heading[1] ?? "#").length;
      stack.length = level - 1;
      stack[level - 1] = heading[2] ?? "";
      sections.push({ path: stack.filter(Boolean), lines: [] });
    } else {
      sections[sections.length - 1]?.lines.push(line);
    }
  }
  return sections;
}

function splitLong(text: string, maxChars: number): string[] {
  if (text.length <= maxChars) return [text];
  const pieces: string[] = [];
  let current = "";
  for (const sentence of text.split(/(?<=[.!?])\s+/)) {
    if ((current + " " + sentence).trim().length > maxChars && current) {
      pieces.push(current.trim());
      current = "";
    }
    let rest = sentence;
    while (rest.length > maxChars) {
      const cut = rest.lastIndexOf(" ", maxChars);
      const at = cut > maxChars / 2 ? cut : maxChars;
      pieces.push(rest.slice(0, at).trim());
      rest = rest.slice(at).trim();
    }
    current = `${current} ${rest}`.trim();
  }
  if (current) pieces.push(current.trim());
  return pieces;
}

/**
 * Splits a Markdown body into retrieval chunks. Chunks follow the heading structure, never cross a
 * section, and are packed from whole paragraphs up to ~maxChars. Each chunk starts with
 * "Title › Heading › Subheading" so it still makes sense (and embeds well) on its own.
 * Deterministic: the same input always yields the same chunks, which keeps re-ingestion idempotent.
 */
export function chunkMarkdown(body: string, { title, maxChars = DEFAULT_MAX_CHARS }: { title: string; maxChars?: number }): Chunk[] {
  const chunks: Chunk[] = [];

  for (const section of splitSections(body)) {
    const paragraphs = section.lines
      .join("\n")
      .split(/\n\s*\n/)
      .map((paragraph) => paragraph.trim())
      .filter(Boolean)
      .flatMap((paragraph) => splitLong(paragraph, maxChars));
    if (paragraphs.length === 0) continue;

    const packed: string[] = [];
    let current = "";
    for (const paragraph of paragraphs) {
      if (current && current.length + 2 + paragraph.length > maxChars) {
        packed.push(current);
        current = paragraph;
      } else {
        current = current ? `${current}\n\n${paragraph}` : paragraph;
      }
    }
    if (current) packed.push(current);

    // A tiny tail chunk carries too little context: fold it into the previous one when it fits.
    const last = packed[packed.length - 1];
    const before = packed[packed.length - 2];
    if (last !== undefined && before !== undefined && last.length < 150 && before.length + last.length + 2 <= maxChars + 300) {
      packed.splice(packed.length - 2, 2, `${before}\n\n${last}`);
    }

    const header = [title, ...section.path].join(" › ");
    for (const text of packed) chunks.push({ chunkIndex: chunks.length, content: `${header}\n\n${text}` });
  }
  return chunks;
}
