/** pgvector text form: "[0.1,0.2,...]". PostgREST accepts it for vector columns and function arguments. */
export function toPgVector(values: readonly number[]): string {
  if (values.length === 0 || !values.every(Number.isFinite)) {
    throw new Error("Embedding must be a non-empty array of finite numbers.");
  }
  return `[${values.join(",")}]`;
}
