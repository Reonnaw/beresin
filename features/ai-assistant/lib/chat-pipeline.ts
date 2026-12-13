import { stripUnknownRefs, extractCitedRefs } from "./citations.ts";
import { analyzeQuery, buildRetrievalQuery, type StructuredPlan } from "./intent.ts";
import { buildInstructions } from "./prompt.ts";
import { selectChunks } from "./select-chunks.ts";
import { AssistantError } from "./errors.ts";
import type {
  ChatSuccessBody,
  ChatTurn,
  KnowledgeMatch,
  RetrievalStatus,
  SourceRef,
  StructuredBlock,
  StructuredStatus,
} from "../types/index.ts";

/** Everything the pipeline needs from the outside world, so it can be tested without network access. */
export type PipelineDeps = {
  embedQuery: (text: string) => Promise<number[]>;
  searchKnowledge: (embedding: number[]) => Promise<KnowledgeMatch[]>;
  loadStructured: (plan: StructuredPlan) => Promise<StructuredBlock[]>;
  generate: (input: { instructions: string; turns: ChatTurn[] }) => Promise<string>;
  now: () => Date;
  /** Technical diagnostics for server logs; never receives user message text. */
  log: (message: string, detail?: unknown) => void;
};

export type PipelineOptions = { matchLimit: number; maxContextChars: number };

const MAX_ANSWER_CHARS = 6_000;

async function retrieve(
  query: string,
  deps: PipelineDeps,
): Promise<{ status: RetrievalStatus; matches: KnowledgeMatch[] }> {
  try {
    const embedding = await deps.embedQuery(query);
    const matches = await deps.searchKnowledge(embedding);
    return { status: matches.length > 0 ? "ok" : "empty", matches };
  } catch (error) {
    // The assistant degrades instead of failing: the prompt tells the model the knowledge base is unreachable.
    deps.log("retrieval failed", error);
    return { status: "unavailable", matches: [] };
  }
}

async function loadStructured(
  plan: StructuredPlan | null,
  deps: PipelineDeps,
): Promise<{ status: StructuredStatus; blocks: StructuredBlock[] }> {
  if (!plan) return { status: "none", blocks: [] };
  try {
    const blocks = await deps.loadStructured(plan);
    return { status: blocks.length > 0 ? "used" : "none", blocks };
  } catch (error) {
    deps.log("structured data failed", error);
    return { status: "unavailable", blocks: [] };
  }
}

export async function runChat(
  turns: ChatTurn[],
  deps: PipelineDeps,
  options: PipelineOptions,
): Promise<ChatSuccessBody> {
  const lastUserIndex = turns.findLastIndex((turn) => turn.role === "user");
  const current = turns[lastUserIndex]?.content;
  if (!current) throw new AssistantError("invalid_request", 400, "Pesan tidak valid.");
  const previousUser = turns.slice(0, lastUserIndex).findLast((turn) => turn.role === "user")?.content;

  const analysis = analyzeQuery(current, previousUser);

  const [retrieval, structured] = await Promise.all([
    retrieve(buildRetrievalQuery(current, previousUser), deps),
    loadStructured(analysis.plan, deps),
  ]);

  const chosen = selectChunks(retrieval.matches, {
    focus: analysis.focus,
    limit: options.matchLimit,
    maxChars: options.maxContextChars,
  });
  const knowledge = chosen.map((match, index) => ({ ref: `S${index + 1}`, match }));
  const structuredRefs = structured.blocks.map((block, index) => ({ ref: `D${index + 1}`, block }));

  const instructions = buildInstructions({
    knowledge,
    structured: structuredRefs,
    retrieval: retrieval.status,
    structuredStatus: structured.status,
    structuredRequested: analysis.plan !== null,
    safety: analysis.safety,
    now: deps.now(),
  });

  const raw = await deps.generate({ instructions, turns });

  const known = new Set([...knowledge.map((item) => item.ref), ...structuredRefs.map((item) => item.ref)]);
  const answer = stripUnknownRefs(raw.trim(), known).slice(0, MAX_ANSWER_CHARS).trim();
  const cited = extractCitedRefs(answer);

  const all: SourceRef[] = [
    ...knowledge.map(({ ref, match }) => ({
      ref,
      kind: "knowledge" as const,
      title: match.title,
      sourceType: match.sourceType,
      category: match.category,
      similarity: Math.round(match.similarity * 1000) / 1000,
      cited: cited.has(ref),
    })),
    ...structuredRefs.map(({ ref, block }) => ({
      ref,
      kind: "database" as const,
      title: block.title,
      href: block.href,
      cited: cited.has(ref),
    })),
  ];
  // Show only what the answer cites; when it cites nothing, show what was retrieved so the user can still verify.
  const sources = all.some((source) => source.cited) ? all.filter((source) => source.cited) : all;

  return {
    message: { role: "assistant", content: answer },
    sources,
    meta: { retrieval: retrieval.status, structured: structured.status },
  };
}
