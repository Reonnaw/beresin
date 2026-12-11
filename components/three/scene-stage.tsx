"use client";

import { type ComponentType, type ReactNode, useCallback, useState } from "react";

import { useInteracted } from "@/hooks/use-interacted";

type SceneStageProps = {
  /** What to show until the scene has drawn itself. */
  still: ReactNode;
  scene: ComponentType<{ onReady: () => void }>;
};

/**
 * Starts a 3D scene on the visitor's first move instead of on page load. Starting it blocks a phone
 * for seconds, so until then the page shows a still of the same view.
 */
export function SceneStage({ still, scene: Scene }: SceneStageProps) {
  const interacted = useInteracted();
  const [ready, setReady] = useState(false);
  const markReady = useCallback(() => setReady(true), []);

  return (
    <div className="relative h-full">
      {!ready && <div className="absolute inset-0">{still}</div>}
      {interacted && <Scene onReady={markReady} />}
    </div>
  );
}
