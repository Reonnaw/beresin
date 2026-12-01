import type { ReactNode } from "react";

import { motionStep } from "@/components/ui/motion";

/** Page title block: h1 and a short description that rise in on load, with room for actions on the right. */
export function PageHeader({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border pt-4 pb-6">
      <div className="flex flex-col gap-3">
        <h1 className="intro text-4xl font-extrabold text-balance sm:text-5xl">{title}</h1>
        {description && (
          <p className="intro max-w-2xl text-muted" style={motionStep(1)}>
            {description}
          </p>
        )}
      </div>
      {children}
    </div>
  );
}
