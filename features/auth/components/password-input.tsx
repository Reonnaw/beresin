"use client";

import { type ComponentProps, useState } from "react";

import { focusRing } from "@/components/ui/button";
import { inputStyles } from "@/components/ui/field";
import { cn } from "@/lib/cn";

/** Password box named "password", with a button to show what was typed. */
export function PasswordInput(props: Omit<ComponentProps<"input">, "id" | "name" | "type" | "className">) {
  const [visible, setVisible] = useState(false);

  return (
    <div className="relative">
      <input
        id="password"
        name="password"
        type={visible ? "text" : "password"}
        required
        className={cn(inputStyles, "pe-28")}
        {...props}
      />
      <button
        type="button"
        aria-controls="password"
        aria-pressed={visible}
        onClick={() => setVisible(!visible)}
        className={cn("absolute inset-y-0 end-0 rounded-sm px-3 text-sm font-medium text-muted hover:text-foreground", focusRing)}
      >
        {visible ? "Sembunyikan" : "Lihat"}
      </button>
    </div>
  );
}
