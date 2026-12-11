"use client";

import dynamic from "next/dynamic";

import { SceneStage } from "@/components/three/scene-stage";
import { SceneStill } from "@/components/three/scene-still";
import { LoadErrorBoundary } from "@/features/home/components/load-error-boundary";
import stageTallDark from "@/features/home/stills/stage-tall-dark.webp";
import stageTallLight from "@/features/home/stills/stage-tall-light.webp";
import stageWideDark from "@/features/home/stills/stage-wide-dark.webp";
import stageWideLight from "@/features/home/stills/stage-wide-light.webp";

// WebGL needs the browser, so the scene is never prerendered.
const HeroLaptopScene = dynamic(() => import("./hero-laptop-scene"), { ssr: false });

/** The camera steps back on narrow screens, so phones get their own picture. */
const STAGE_STILL = (
  <>
    <SceneStill light={stageTallLight} dark={stageTallDark} sizes="100vw" className="sm:hidden" />
    <SceneStill light={stageWideLight} dark={stageWideDark} sizes="100vw" className="max-sm:hidden" />
  </>
);

/** Pedestal stage with the laptop and its floating parts; the hero's backdrop. */
export function HeroLaptopShowcase() {
  return (
    <LoadErrorBoundary message="Kanvas 3D tidak bisa ditampilkan di perangkat ini. Diagnostik, katalog, dan booking tetap bisa dibuka dari halaman ini.">
      <SceneStage scene={HeroLaptopScene} still={STAGE_STILL} />
    </LoadErrorBoundary>
  );
}
