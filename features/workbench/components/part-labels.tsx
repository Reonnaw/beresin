"use client";

import { useFrame } from "@react-three/fiber";
import { Vector3 } from "three";

import { explodeOffset, MODULE_LAYOUT, OPEN_THRESHOLD } from "@/features/workbench/lib/module-layout";
import { cn } from "@/lib/cn";
import { MODULE_LABELS, MODULE_TYPES } from "@/lib/constants/modules";
import { useDiagnosticStore } from "@/stores/diagnostic-store";
import { useWorkbenchStore } from "@/stores/workbench-store";
import type { ModuleType } from "@/types/domain";

/** Label elements by part, shared by the DOM layer and the in-canvas projector. One workbench per page. */
const labelElements = new Map<ModuleType, HTMLElement>();

const point = new Vector3();

/** Inside the canvas: moves each label onto its part's screen position every frame. */
export function LabelProjector() {
  useFrame(({ camera, size }) => {
    const { explode } = useWorkbenchStore.getState();
    for (const type of MODULE_TYPES) {
      const el = labelElements.get(type);
      if (!el) continue;
      const [dx, dy, dz] = explodeOffset(type, explode);
      const [x, y, z] = MODULE_LAYOUT[type].anchor;
      point.set(x + dx, y + dy, z + dz).project(camera);
      // z > 1 means the point is behind the camera.
      el.style.visibility = point.z > 1 ? "hidden" : "visible";
      el.style.transform = `translate(${((point.x + 1) / 2) * size.width}px, ${((1 - point.y) / 2) * size.height}px) translate(-50%, -50%)`;
    }
  });
  return null;
}

/**
 * Name tags over the canvas. Internal parts are tagged only once the laptop is opened up,
 * so tags never float over a closed deck. Pointer-only: the module list is the keyboard route.
 */
export function PartLabels() {
  const explode = useWorkbenchStore((s) => s.explode);
  const showLabels = useWorkbenchStore((s) => s.showLabels);
  const hiddenModules = useWorkbenchStore((s) => s.hiddenModules);
  const selectedModule = useWorkbenchStore((s) => s.selectedModule);
  const selectModule = useWorkbenchStore((s) => s.selectModule);
  const findings = useDiagnosticStore((s) => s.findings);
  const opened = explode >= OPEN_THRESHOLD || hiddenModules.includes("keyboard");

  const visible = MODULE_TYPES.filter(
    (type) =>
      !hiddenModules.includes(type) &&
      (showLabels || selectedModule === type) &&
      (opened || !MODULE_LAYOUT[type].internal),
  );

  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      {visible.map((type) => (
        <button
          key={type}
          ref={(el) => {
            if (el) labelElements.set(type, el);
            return () => {
              labelElements.delete(type);
            };
          }}
          type="button"
          tabIndex={-1}
          // Hidden until the projector places it, so it never flashes at the corner.
          style={{ visibility: "hidden" }}
          onClick={() => selectModule(type)}
          className={cn(
            "pointer-events-auto absolute top-0 left-0 flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-xs font-semibold shadow-sm",
            selectedModule === type
              ? "border-primary bg-primary text-primary-foreground"
              : "border-border bg-surface/90 text-foreground backdrop-blur-sm hover:border-accent",
          )}
        >
          {findings.some((f) => f.moduleType === type) && <span className="size-2 rounded-full bg-danger" />}
          {MODULE_LABELS[type]}
        </button>
      ))}
    </div>
  );
}
