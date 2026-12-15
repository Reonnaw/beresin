import Image from "next/image";

import type { MediaLink } from "@/features/warranty/services/claim-service";

/** Photos and videos behind short-lived signed links. Photos open full size in a new tab. */
export function MediaGrid({ media, label, noun }: { media: MediaLink[]; label: string; noun: string }) {
  if (media.length === 0) return null;
  return (
    <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3" aria-label={label}>
      {media.map((item, index) => (
        <li key={item.path} className="overflow-hidden rounded-sm border border-border bg-surface-muted">
          {item.video ? (
            <video src={item.url} controls preload="metadata" className="aspect-4/3 w-full object-cover" aria-label={`Video ${noun} ${index + 1}`} />
          ) : (
            <a href={item.url} target="_blank" rel="noopener noreferrer" aria-label={`Buka foto ${noun} ${index + 1}`}>
              {/* Signed Storage URLs change every request, so there is nothing for the image optimiser to cache. */}
              <Image src={item.url} alt={`Foto ${noun} ${index + 1}`} width={400} height={300} unoptimized className="aspect-4/3 w-full object-cover" />
            </a>
          )}
        </li>
      ))}
    </ul>
  );
}
