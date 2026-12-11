import type { DailyRevenue } from "@/features/admin/lib/revenue";
import { cn } from "@/lib/cn";
import { formatRupiah } from "@/lib/format";

const dayLabel = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", timeZone: "UTC" });

/** Paid orders per day: hover a column for its amount, or open the table, which carries the same data as text. */
export function RevenueChart({ days }: { days: DailyRevenue[] }) {
  const total = days.reduce((sum, day) => sum + day.total, 0);
  const max = Math.max(...days.map((day) => day.total));

  return (
    <section aria-labelledby="revenue-title" className="flex flex-col gap-5">
      <div className="flex flex-col gap-1">
        <h2 id="revenue-title" className="text-xl font-bold">
          Pemasukan {days.length} hari terakhir
        </h2>
        <p className="text-sm text-muted">
          {total > 0 ? (
            <>
              Total <span className="font-semibold text-foreground tabular-nums">{formatRupiah(total)}</span> dari
              pesanan yang sudah dibayar.
            </>
          ) : (
            "Belum ada pesanan yang dibayar dalam periode ini."
          )}
        </p>
      </div>

      {total > 0 && (
        <>
          <div aria-hidden className="flex flex-col gap-2">
            <div className="flex h-44 border-b border-border">
              {days.map(({ day, total }, index) => (
                <div key={day} className="group relative flex flex-1 items-end justify-center px-px">
                  <div
                    className="w-full max-w-6 rounded-t-sm bg-accent-secondary group-hover:opacity-80"
                    style={{ height: `${(total / max) * 85}%` }}
                  />
                  <p
                    className={cn(
                      "pointer-events-none absolute top-0 z-10 hidden rounded-sm border border-border bg-surface px-2 py-1 text-xs whitespace-nowrap group-hover:block",
                      index < days.length / 2 ? "left-0" : "right-0",
                    )}
                  >
                    <span className="text-muted">{dayLabel.format(new Date(day))}</span>{" "}
                    <span className="font-semibold tabular-nums">{formatRupiah(total)}</span>
                  </p>
                </div>
              ))}
            </div>
            <div className="flex text-center text-xs text-muted tabular-nums">
              {days.map(({ day }, index) => (
                // Every third label on phones, counted from today so the last one always shows.
                <span key={day} className={cn("flex min-w-0 flex-1 justify-center", (days.length - 1 - index) % 3 !== 0 && "max-md:invisible")}>
                  <span className="whitespace-nowrap">{dayLabel.format(new Date(day))}</span>
                </span>
              ))}
            </div>
          </div>
          <details className="text-sm">
            <summary className="cursor-pointer text-muted hover:text-foreground">Lihat sebagai tabel</summary>
            <table className="mt-3 w-full max-w-sm">
              <thead className="sr-only">
                <tr>
                  <th>Tanggal</th>
                  <th>Pemasukan</th>
                </tr>
              </thead>
              <tbody>
                {days.map(({ day, total }) => (
                  <tr key={day} className="border-b border-border">
                    <td className="py-1.5">{dayLabel.format(new Date(day))}</td>
                    <td className="py-1.5 text-right tabular-nums">{formatRupiah(total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </details>
        </>
      )}
    </section>
  );
}
