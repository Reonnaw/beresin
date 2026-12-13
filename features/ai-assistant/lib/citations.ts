const REF = /^[SD]\d{1,2}$/;

function tokens(group: string): string[] {
  return group.split(/[,;\s]+/).filter(Boolean);
}

/** Refs such as S1 or D2 that the answer cites, written as [S1] or [S1, D2]. */
export function extractCitedRefs(answer: string): Set<string> {
  const cited = new Set<string>();
  for (const match of answer.matchAll(/\[([^\]\n]{1,40})\]/g)) {
    const parts = tokens(match[1] ?? "");
    if (parts.length > 0 && parts.every((part) => REF.test(part))) {
      for (const part of parts) cited.add(part);
    }
  }
  return cited;
}

/** Removes citations the model invented (for example [S9] when only S1..S3 exist). */
export function stripUnknownRefs(answer: string, known: ReadonlySet<string>): string {
  return answer
    .replace(/[ \t]*\[([^\]\n]{1,40})\]/g, (whole, group: string) => {
      const parts = tokens(group);
      if (parts.length === 0 || !parts.every((part) => REF.test(part))) return whole;
      const kept = parts.filter((part) => known.has(part));
      if (kept.length === parts.length) return whole;
      return kept.length === 0 ? "" : ` [${kept.join(", ")}]`;
    })
    .replace(/[ \t]+([.,;:!?])/g, "$1");
}
