"use client";

import { useCursor } from "@react-three/drei";
import { useState } from "react";

import { MODULE_MESHES, TintContext } from "@/features/workbench/components/laptop-parts";
import { explodeOffset } from "@/features/workbench/lib/module-layout";
import { useScenePalette } from "@/hooks/use-scene-palette";
import { useDiagnosticStore } from "@/stores/diagnostic-store";
import { useWorkbenchStore } from "@/stores/workbench-store";
import type { ModuleType } from "@/types/domain";

export function LaptopModule({ type, animate }: { type: ModuleType; animate: boolean }) {
  const palette = useScenePalette();
  const explode = useWorkbenchStore((s) => s.explode);
  const selected = useWorkbenchStore((s) => s.selectedModule === type);
  const selectModule = useWorkbenchStore((s) => s.selectModule);
  const damaged = useDiagnosticStore((s) => s.findings.some((f) => f.moduleType === type));
  const [hovered, setHovered] = useState(false);
  useCursor(hovered);

  // A damaged part stays red; selecting it only deepens the glow.
  const tint = damaged
    ? { color: palette.fault, intensity: selected ? 0.7 : 0.45 }
    : { color: palette.select, intensity: selected ? 0.45 : hovered ? 0.2 : 0 };
  const Mesh = MODULE_MESHES[type];
  const sides = type === "expansion_card" ? ([1, -1] as const) : ([1] as const);

  return (
    <group
      name={type}
      onClick={(event) => {
        event.stopPropagation();
        selectModule(type);
      }}
      onPointerOver={(event) => {
        event.stopPropagation();
        setHovered(true);
      }}
      onPointerOut={() => setHovered(false)}
    >
      <TintContext value={tint}>
        {sides.map((side) => (
          <group key={side} position={explodeOffset(type, explode, side)}>
            <Mesh side={side} animate={animate} />
          </group>
        ))}
      </TintContext>
    </group>
  );
}
