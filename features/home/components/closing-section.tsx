import Link from "next/link";

import { buttonStyles } from "@/components/ui/button";
import { scrollMotion } from "@/components/ui/motion";
import { CLOSING_CONTENT, HERO_CONTENT } from "@/features/home/data/home-content";

/** Inverted closing panel that comes forward as it scrolls in, with the hero's two actions again. */
export function ClosingSection() {
  return (
    <section aria-labelledby="closing-title" className="px-5 pb-20 sm:pb-28">
      <div
        {...scrollMotion("enter", 0.7)}
        className="approach mx-auto flex w-full max-w-7xl flex-col gap-8 rounded-2xl bg-foreground p-8 text-background sm:p-16"
      >
        <h2 id="closing-title" className="max-w-4xl text-4xl font-extrabold text-balance sm:text-6xl">
          {CLOSING_CONTENT.headline}
        </h2>
        <p className="max-w-xl opacity-80">{CLOSING_CONTENT.description}</p>
        <div className="flex flex-wrap gap-3">
          {HERO_CONTENT.actions.map((action) => (
            <Link
              key={action.href}
              href={action.href}
              className={buttonStyles({ variant: action.tone === "accent" ? "accent" : "secondary", size: "lg" })}
            >
              {action.label}
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
