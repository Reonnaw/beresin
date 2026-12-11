import Image from "next/image";
import { notFound } from "next/navigation";

import { focusRing } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { inlineLinkStyles } from "@/components/ui/text-link";
import { AddToCartButton } from "@/features/cart/components/add-to-cart-button";
import { toCartProduct } from "@/features/cart/lib/cart";
import { getDiagnosticIssues } from "@/features/diagnostic/services/diagnostic-service";
import { RatingLine } from "@/features/reviews/components/rating-line";
import { ReviewSection } from "@/features/reviews/components/review-section";
import { StockBadge } from "@/features/spare-parts/components/stock-badge";
import { PART_PHOTOS } from "@/features/spare-parts/data/part-photos";
import { getSparePartBySku } from "@/features/spare-parts/services/spare-part-service";
import { cn } from "@/lib/cn";
import { MODULE_LABELS } from "@/lib/constants/modules";
import { formatRupiah } from "@/lib/format";

export async function SparePartDetail({ params }: { params: Promise<{ sku: string }> }) {
  const { sku } = await params;
  const [part, issues] = await Promise.all([getSparePartBySku(sku), getDiagnosticIssues()]);
  if (!part) notFound();

  const photo = PART_PHOTOS[part.sku];
  const fixes = issues.filter((issue) => issue.module_type === part.module_type);

  return (
    <>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="flex flex-col gap-6">
          <div className="flex flex-col gap-2">
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{part.name}</h1>
            <p className="text-sm text-muted">
              {MODULE_LABELS[part.module_type]} · SKU {part.sku}
            </p>
            <a href="#ulasan" className={cn("self-start", focusRing)}>
              <RatingLine reviews={part.part_reviews} />
            </a>
            {part.description && <p className="max-w-2xl text-muted">{part.description}</p>}
          </div>

          {photo && (
            <figure className="flex max-w-xl flex-col gap-2">
              <Image
                src={photo.image}
                alt={photo.alt}
                sizes="(min-width: 640px) 576px, 100vw"
                loading="eager"
                fetchPriority="high"
                className="aspect-4/3 w-full rounded-md border border-border object-cover"
              />
              <figcaption className="text-xs text-muted">
                Foto ilustrasi, barang yang dikirim bisa berbeda tampilan. Foto:{" "}
                <a href={photo.source} className={inlineLinkStyles}>
                  {photo.author}
                </a>
                , {photo.license}, dipotong.
              </figcaption>
            </figure>
          )}

          <dl className="grid max-w-lg grid-cols-[auto_1fr] gap-x-6 gap-y-2 border-t border-border pt-4 text-sm">
            <dt className="text-muted">Modul</dt>
            <dd>{MODULE_LABELS[part.module_type]}</dd>
            <dt className="text-muted">Stok</dt>
            <dd className="tabular-nums">{part.stock} unit</dd>
          </dl>

          {fixes.length > 0 && (
            <section className="flex flex-col gap-2">
              <h2 className="text-sm font-semibold">Mengatasi kerusakan</h2>
              <ul className="flex flex-col gap-1 text-sm text-muted">
                {fixes.map((issue) => (
                  <li key={issue.id}>· {issue.title}</li>
                ))}
              </ul>
            </section>
          )}
        </div>

        <Card className="flex h-fit flex-col gap-4 p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted">Harga</span>
            <StockBadge stock={part.stock} />
          </div>
          <p className="text-2xl font-semibold tabular-nums">{formatRupiah(part.price)}</p>
          <AddToCartButton product={toCartProduct(part)} />
        </Card>
      </div>
      <ReviewSection part={part} />
    </>
  );
}
