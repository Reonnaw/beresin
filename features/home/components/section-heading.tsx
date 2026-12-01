import { scrollMotion } from "@/components/ui/motion";

/** h2 of the sections under the hero; it unmasks upward as it scrolls into view. */
export function SectionHeading({ id, title }: { id: string; title: string }) {
  return (
    <h2 id={id} {...scrollMotion()} className="wipe max-w-2xl text-4xl font-extrabold text-balance sm:text-5xl">
      {title}
    </h2>
  );
}
