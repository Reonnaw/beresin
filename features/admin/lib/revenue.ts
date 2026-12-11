export type DailyRevenue = { day: string; total: number };

const DAY_MS = 24 * 60 * 60 * 1000;
// en-CA formats as YYYY-MM-DD, which sorts and compares as text.
const jakartaDay = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" });

/** Start of the window `dailyRevenue` covers. */
export function revenueSince(now: Date, days: number): Date {
  return new Date(`${jakartaDay.format(new Date(now.getTime() - (days - 1) * DAY_MS))}T00:00:00+07:00`);
}

/** Paid totals per Jakarta calendar day, oldest first, with a zero for days without sales. */
export function dailyRevenue(
  payments: readonly { paid_at: string | null; total_amount: number }[],
  now: Date,
  days: number,
): DailyRevenue[] {
  const totals = new Map<string, number>();
  for (let ago = days - 1; ago >= 0; ago--) totals.set(jakartaDay.format(new Date(now.getTime() - ago * DAY_MS)), 0);
  for (const { paid_at, total_amount } of payments) {
    if (!paid_at) continue;
    const day = jakartaDay.format(new Date(paid_at));
    const total = totals.get(day);
    if (total !== undefined) totals.set(day, total + total_amount);
  }
  return Array.from(totals, ([day, total]) => ({ day, total }));
}
