"use client";

import dynamic from "next/dynamic";

import { SceneStage } from "@/components/three/scene-stage";
import { SceneStill } from "@/components/three/scene-still";
import { Button } from "@/components/ui/button";
import benchDark from "@/features/workbench/stills/bench-dark.webp";
import benchLight from "@/features/workbench/stills/bench-light.webp";
import { useWorkbenchStore } from "@/stores/workbench-store";

// WebGL needs the browser, so the scene is never prerendered.
const WorkbenchScene = dynamic(() => import("./workbench-scene"), { ssr: false });

const overlayStyles = "border-border bg-surface/90 shadow-sm backdrop-blur-sm";

export function WorkbenchCanvas() {
  const resetView = useWorkbenchStore((s) => s.resetView);

  return (
    <div className="relative h-full">
      <SceneStage
        scene={WorkbenchScene}
        // The still fills the height and crops its sides, so it is drawn wider than the canvas.
        still={<SceneStill light={benchLight} dark={benchDark} sizes="(min-width: 1024px) 100vw, 800px" />}
      />
      <Button variant="secondary" size="sm" onClick={resetView} className={`absolute top-3 right-3 ${overlayStyles}`}>
        Pusatkan tampilan
      </Button>
      <p
        className={`pointer-events-none absolute bottom-3 left-3 max-w-[calc(100%-1.5rem)] rounded-full border px-3 py-1.5 text-xs text-muted ${overlayStyles}`}
      >
        Seret untuk memutar, scroll atau cubit untuk zoom, klik bagian untuk detailnya.
      </p>
    </div>
  );
}
