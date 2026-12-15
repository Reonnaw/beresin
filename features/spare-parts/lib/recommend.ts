/**
 * Stars weighed against how many people gave them: every part starts with PRIOR_WEIGHT imaginary
 * reviews of PRIOR_RATING, so one 5-star review does not outrank twenty 4.8s. Parts nobody reviewed
 * all sit on the prior and are ordered by how many sold.
 */
const PRIOR_RATING = 3.5;
const PRIOR_WEIGHT = 3;

export function recommendationScore(ratings: readonly number[]): number {
  const total = ratings.reduce((sum, rating) => sum + rating, 0);
  return (total + PRIOR_RATING * PRIOR_WEIGHT) / (ratings.length + PRIOR_WEIGHT);
}

/** The best parts that can be bought today: in stock, best score first, then most sold. */
export function rankRecommended<T extends { id: string; stock: number; part_reviews: { rating: number }[] }>(
  parts: readonly T[],
  sold: ReadonlyMap<string, number>,
  limit: number,
): T[] {
  return parts
    .filter((part) => part.stock > 0)
    .map((part) => ({
      part,
      score: recommendationScore(part.part_reviews.map((review) => review.rating)),
      sold: sold.get(part.id) ?? 0,
    }))
    .toSorted((a, b) => b.score - a.score || b.sold - a.sold)
    .slice(0, limit)
    .map(({ part }) => part);
}
