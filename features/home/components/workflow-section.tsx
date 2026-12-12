import Link from "next/link";

import { motionStep, scrollMotion } from "@/components/ui/motion";
import { actionLinkStyles } from "@/components/ui/text-link";
import { SectionHeading } from "@/features/home/components/section-heading";
import { WORKFLOW_STEPS } from "@/features/home/data/home-content";
import { cn } from "@/lib/cn";

/**
 * Inspect 3D, diagnose, then part or service. From lg the section is taller than the screen and its
 * content stays pinned while the progress bar draws across and the steps arrive one by one.
 * Phones get the plain stacked list.
 */
export function WorkflowSection() {
  return (
    <section
      {...scrollMotion("pin")}
      aria-labelledby="workflow-title"
      className="border-y border-border bg-surface-muted lg:h-[260vh]"
    >
      <div className="lg:sticky lg:top-14 lg:flex lg:h-[calc(100svh-3.5rem)] lg:items-center">
        <div className="mx-auto flex w-full max-w-7xl flex-col gap-12 px-5 py-20">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between lg:gap-16">
            <SectionHeading id="workflow-title" title="Dari bongkar model sampai laptop kembali normal." />
            <p className="max-w-sm text-muted">
              Lihat letak kerusakannya, hitung biayanya, lalu putuskan mau ganti sendiri atau dibantu teknisi.
            </p>
          </div>
          <div className="relative">
            <span aria-hidden className="absolute inset-x-0 top-0 hidden h-0.5 bg-border lg:block" />
            <span aria-hidden className="draw absolute inset-x-0 top-0 hidden h-0.5 bg-accent lg:block" />
            <ol className="grid gap-10 lg:grid-cols-3 lg:pt-10">
              {WORKFLOW_STEPS.map((step, index) => (
                <li key={step.title} className="flow-step flex flex-col gap-3" style={motionStep(index)}>
                  <ul className="mb-3 flex min-h-44 flex-col gap-2.5 rounded-md border border-border bg-surface p-5 text-sm">
                    {step.preview.map((line) => (
                      <li key={line} className="flex items-center gap-3 tabular-nums">
                        <span aria-hidden className="size-1.5 shrink-0 rounded-full bg-accent" />
                        {line}
                      </li>
                    ))}
                  </ul>
                  <h3 className="text-2xl font-bold sm:text-3xl">{step.title}</h3>
                  <p className="max-w-sm text-muted">{step.description}</p>
                  <Link href={step.link.href} className={cn(actionLinkStyles, "mt-2 self-start")}>
                    {step.link.label} →
                  </Link>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </div>
    </section>
  );
}
