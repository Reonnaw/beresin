import type { ReactNode } from "react";

import { motionStep } from "@/components/ui/motion";

/** What the account is for, so nobody signs up for something that works without one. */
const ACCOUNT_USES = [
  { name: "Pesanan", detail: "Pantau dari dibayar sampai part dikirim." },
  { name: "Tiket servis", detail: "Jadwal teknisi dan progres pengerjaan." },
] as const;

type AuthShellProps = { title: string; headline: string; children: ReactNode };

/** Layout of every account page: the form first on phones, beside the account's uses from lg. */
export function AuthShell({ title, headline, children }: AuthShellProps) {
  return (
    <main className="grid w-full flex-1 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
      <section className="order-last flex flex-col justify-between gap-12 bg-foreground px-5 py-10 text-background sm:px-10 lg:order-none lg:py-16 xl:px-20">
        <p className="intro max-w-xl font-display text-4xl leading-none font-extrabold tracking-tight text-balance sm:text-6xl">
          {headline}
        </p>
        <dl className="intro grid gap-x-6 gap-y-3 sm:grid-cols-[auto_1fr]" style={motionStep(1)}>
          {ACCOUNT_USES.map(({ name, detail }) => (
            <div key={name} className="contents">
              <dt className="font-semibold">{name}</dt>
              <dd className="opacity-80 max-sm:-mt-2">{detail}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="flex flex-col justify-center px-5 py-10 sm:px-10 lg:py-16 xl:px-20">
        <div className="flex w-full max-w-sm flex-col gap-8">
          <h1 className="text-3xl font-bold sm:text-4xl">{title}</h1>
          {children}
        </div>
      </section>
    </main>
  );
}
