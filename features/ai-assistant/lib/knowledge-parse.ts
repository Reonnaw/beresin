import { KNOWLEDGE_LANGUAGES, KNOWLEDGE_SOURCE_TYPES } from "./constants.ts";
import type { KnowledgeSourceType } from "../types/index.ts";

export type KnowledgeDoc = {
  sourceId: string;
  title: string;
  sourceType: KnowledgeSourceType;
  category: string;
  language: (typeof KNOWLEDGE_LANGUAGES)[number];
  body: string;
};

const ALLOWED_KEYS = ["source_id", "title", "source_type", "category", "language"] as const;
const SOURCE_ID = /^[a-z0-9][a-z0-9-]{0,78}[a-z0-9]$/;

/** Folder names are the source of truth for the source type, so a doc cannot be filed under the wrong one. */
export function sourceTypeFromPath(filePath: string): KnowledgeSourceType | null {
  const normalized = filePath.replaceAll("\\", "/");
  if (normalized.includes("/general-hardware/")) return "general_hardware";
  if (normalized.includes("/beresin-docs/")) return "beresin_docs";
  return null;
}

/** Parses "---\nkey: value\n---\nbody" and validates every field. Throws Error with the file path on problems. */
export function parseKnowledgeFile(raw: string, filePath: string): KnowledgeDoc {
  const fail = (message: string): never => {
    throw new Error(`${filePath}: ${message}`);
  };

  const match = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/.exec(raw);
  if (!match) return fail("missing front matter (--- ... ---) at the top of the file");

  const fields = new Map<string, string>();
  for (const line of (match[1] ?? "").split(/\r?\n/)) {
    if (!line.trim() || line.trim().startsWith("#")) continue;
    const pair = /^([a-z_]+):\s*(.*)$/.exec(line);
    if (!pair) return fail(`cannot read front matter line: "${line}"`);
    const key = pair[1] ?? "";
    if (!(ALLOWED_KEYS as readonly string[]).includes(key)) return fail(`unknown front matter key "${key}"`);
    fields.set(key, (pair[2] ?? "").trim().replace(/^(["'])(.*)\1$/, "$2"));
  }

  const get = (key: (typeof ALLOWED_KEYS)[number]) => fields.get(key) || fail(`front matter "${key}" is required`);

  const sourceId = get("source_id");
  if (!SOURCE_ID.test(sourceId)) return fail(`source_id "${sourceId}" must be a lowercase slug (a-z, 0-9, hyphen)`);
  const sourceType = get("source_type");
  if (!(KNOWLEDGE_SOURCE_TYPES as readonly string[]).includes(sourceType)) {
    return fail(`source_type must be one of ${KNOWLEDGE_SOURCE_TYPES.join(", ")}`);
  }
  const language = fields.get("language") ?? "id";
  if (!(KNOWLEDGE_LANGUAGES as readonly string[]).includes(language)) {
    return fail(`language must be one of ${KNOWLEDGE_LANGUAGES.join(", ")}`);
  }

  const expected = sourceTypeFromPath(filePath);
  if (expected && expected !== sourceType) {
    return fail(`source_type "${sourceType}" does not match its folder (expected "${expected}")`);
  }

  const body = (match[2] ?? "").trim();
  if (!body) return fail("document body is empty");

  return {
    sourceId,
    title: get("title"),
    sourceType: sourceType as KnowledgeSourceType,
    category: get("category"),
    language: language as KnowledgeDoc["language"],
    body,
  };
}
