"use client";

import dynamic from "next/dynamic";

import { SceneStage } from "@/components/three/scene-stage";
import { SceneStill } from "@/components/three/scene-still";
import benchDark from "@/features/workbench/stills/bench-dark.webp";
import benchLight from "@/features/workbench/stills/bench-light.webp";

// WebGL needs the browser, so the scene is never prerendered.
const WorkbenchScene = dynamic(() => import("./workbench-scene"), { ssr: false });

export function WorkbenchCanvas() {
  return (
    <SceneStage
      scene={WorkbenchScene}
      // The still fills the height and crops its sides, so it is drawn wider than the canvas.
      still={<SceneStill light={benchLight} dark={benchDark} sizes="(min-width: 1024px) 100vw, 800px" />}
    />
  );
}
