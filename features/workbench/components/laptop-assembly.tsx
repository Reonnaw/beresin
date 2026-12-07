"use client";

import { useState } from "react";

import { LaptopModule } from "@/features/workbench/components/laptop-module";
import { Chassis } from "@/features/workbench/components/laptop-parts";
import { MODULE_TYPES } from "@/lib/constants/modules";
import { useWorkbenchStore } from "@/stores/workbench-store";

/** Chassis plus every visible module on the workbench canvas. */
export function LaptopAssembly() {
  const hiddenModules = useWorkbenchStore((s) => s.hiddenModules);
  const [animate] = useState(() => !matchMedia("(prefers-reduced-motion: reduce)").matches);

  return (
    <>
      <Chassis />
      {MODULE_TYPES.filter((type) => !hiddenModules.includes(type)).map((type) => (
        <LaptopModule key={type} type={type} animate={animate} />
      ))}
    </>
  );
}
