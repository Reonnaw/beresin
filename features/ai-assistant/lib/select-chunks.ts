import type { KnowledgeFocus } from "./intent.ts";
import type { KnowledgeMatch } from "../types/index.ts";

const FOCUS_BOOST = 0.03;
const MAX_CHUNKS_PER_SOURCE = 3;

/**
 * Picks the chunks that go into the prompt. Matches already passed the similarity threshold in SQL;
 * here the question's focus nudges the ranking toward Beresin docs or general hardware knowledge,
 * duplicates are dropped, one document cannot crowd out the others, and a character budget is enforced.
 */
export function selectChunks(
  matches: readonly KnowledgeMatch[],
  { focus, limit, maxChars }: { focus: KnowledgeFocus; limit: number; maxChars: number },
): KnowledgeMatch[] {
  const preferred = focus === "app" ? "beresin_docs" : focus === "hardware" ? "general_hardware" : null;
  const scored = matches
    .map((match, order) => ({
      match,
      order,
      score: match.similarity + (preferred && match.sourceType === preferred ? FOCUS_BOOST : 0),
    }))
    .sort((a, b) => b.score - a.score || a.order - b.order);

  const seen = new Set<string>();
  const perSource = new Map<string, number>();
  const picked: KnowledgeMatch[] = [];
  let used = 0;

  for (const { match } of scored) {
    if (picked.length >= limit) break;
    const key = `${match.sourceId}:${match.chunkIndex}`;
    if (seen.has(key)) continue;
    if ((perSource.get(match.sourceId) ?? 0) >= MAX_CHUNKS_PER_SOURCE) continue;
    if (picked.length > 0 && used + match.content.length > maxChars) continue;

    seen.add(key);
    perSource.set(match.sourceId, (perSource.get(match.sourceId) ?? 0) + 1);
    picked.push(match);
    used += match.content.length;
  }
  return picked;
}
