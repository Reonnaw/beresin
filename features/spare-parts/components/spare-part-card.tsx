import Image from "next/image";
import Link from "next/link";

import { focusRing } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { AddToCartButton } from "@/features/cart/components/add-to-cart-button";
import { toCartProduct } from "@/features/cart/lib/cart";
import { RatingLine } from "@/features/reviews/components/rating-line";
import { StockBadge } from "@/features/spare-parts/components/stock-badge";
import { PART_PHOTOS } from "@/features/spare-parts/data/part-photos";
import { MODULE_LABELS } from "@/lib/constants/modules";
import { cn } from "@/lib/cn";
import { formatRupiah } from "@/lib/format";
import type { SparePartWithRatings } from "@/types/domain";

type SparePartCardProps = {
  part: SparePartWithRatings;
  /** True for the first card, whose photo is the largest thing on the opening screen. */
  first?: boolean;
  /** h3 where the cards sit under a section's h2, as on the homepage. */
  headingLevel?: "h2" | "h3";
};

export function SparePartCard({ part, first = false, headingLevel: Heading = "h2" }: SparePartCardProps) {
  const photo = PART_PHOTOS[part.sku];
  return (
    <Card className="relative flex w-full flex-col gap-3 overflow-hidden p-4 transition-colors hover:border-accent-secondary">
      <div className="-mx-4 -mt-4 aspect-4/3 border-b border-border bg-surface-muted">
        {photo && (
          <Image
            src={photo.image}
            // The card's heading already names the part.
            alt=""
            sizes="(min-width: 1280px) 290px, (min-width: 1024px) 33vw, (min-width: 640px) 50vw, calc(100vw - 42px)"
            loading={first ? "eager" : "lazy"}
            fetchPriority={first ? "high" : undefined}
            className="size-full object-cover"
          />
        )}
      </div>
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-muted">
          {MODULE_LABELS[part.module_type]}
        </span>
        <StockBadge stock={part.stock} />
      </div>
      <div className="flex flex-1 flex-col gap-1">
        <Heading className="font-semibold leading-snug">
          {/* Stretched link: the whole card is clickable, one tab stop. */}
          <Link
            href={`/spare-parts/${encodeURIComponent(part.sku)}`}
            className={cn("after:absolute after:inset-0", focusRing)}
          >
            {part.name}
          </Link>
        </Heading>
        <p className="text-xs text-muted tabular-nums">{part.sku}</p>
      </div>
      <RatingLine reviews={part.part_reviews} />
      <p className="border-t border-border pt-3 text-lg font-semibold tabular-nums">
        {formatRupiah(part.price)}
      </p>
      {/* z-10 lifts the button above the card's stretched link. */}
      <AddToCartButton product={toCartProduct(part)} className="relative z-10" />
    </Card>
  );
}
