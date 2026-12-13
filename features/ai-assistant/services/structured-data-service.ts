import "server-only";

import { summarizeRatings } from "@/features/reviews/lib/rating";
import { formatIssues, formatSpareParts } from "@/features/ai-assistant/lib/structured-format";
import type { StructuredPlan } from "@/features/ai-assistant/lib/intent";
import type { StructuredBlock } from "@/features/ai-assistant/types";
import { createClient } from "@/lib/supabase/server";

const ROW_LIMIT = 20;

/**
 * Live, structured facts straight from Supabase (never from embeddings): prices, stock and buyer
 * ratings from spare_parts and part_reviews, symptoms and cost ranges from diagnostic_issues.
 * Runs with the visitor's session, so RLS decides what is visible (inactive parts stay hidden).
 * Only star values of reviews are read, never their text or author names. Personal tables
 * (bookings, orders, profiles) are deliberately not queried.
 * Throws on a query error; the pipeline then tells the model not to quote prices.
 */
export async function loadStructuredBlocks(plan: StructuredPlan): Promise<StructuredBlock[]> {
  const supabase = await createClient();
  const { modules } = plan;

  const parts = plan.spareParts
    ? (() => {
        const query = supabase
          .from("spare_parts")
          .select("id, sku, name, description, price, stock, module_type")
          .eq("is_active", true);
        return (modules.length > 0 ? query.in("module_type", modules) : query)
          .order("module_type")
          .order("price")
          .limit(ROW_LIMIT);
      })()
    : null;

  const issues = plan.diagnosis
    ? (() => {
        const query = supabase
          .from("diagnostic_issues")
          .select(
            "title, module_type, severity, symptoms, estimated_cost_min, estimated_cost_max, estimated_duration_minutes",
          );
        return (modules.length > 0 ? query.in("module_type", modules) : query)
          .order("module_type")
          .order("severity", { ascending: false })
          .limit(ROW_LIMIT);
      })()
    : null;

  const [partsResult, issuesResult] = await Promise.all([parts, issues]);
  for (const result of [partsResult, issuesResult]) {
    if (result?.error) throw new Error(`structured query failed: ${result.error.code ?? ""} ${result.error.message}`);
  }

  const partRows = partsResult?.data ?? [];

  // Ratings are an extra, like in the catalog: if they fail, parts are still listed without stars.
  let ratingsByPart: Map<string, number[]> | null = null;
  if (partRows.length > 0) {
    const { data, error } = await supabase
      .from("part_reviews")
      .select("spare_part_id, rating")
      .in("spare_part_id", partRows.map((part) => part.id));
    if (error) console.error(`[ai-assistant] ratings not loaded: ${error.message}`);
    else ratingsByPart = new Map([...Map.groupBy(data, (review) => review.spare_part_id)].map(([id, rows]) => [id, rows.map((row) => row.rating)]));
  }

  const withRating = partRows.map((part) => {
    if (!ratingsByPart) return { ...part, rating: null };
    const { average, count } = summarizeRatings(ratingsByPart.get(part.id) ?? []);
    return { ...part, rating: { average, count } };
  });

  return [formatSpareParts(withRating), issuesResult?.data ? formatIssues(issuesResult.data) : null].filter(
    (block): block is StructuredBlock => block !== null,
  );
}
