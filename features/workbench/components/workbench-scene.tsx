"use client";

import { OrbitControls } from "@react-three/drei";
import { Canvas, useThree } from "@react-three/fiber";
import { useLayoutEffect } from "react";
import { MathUtils, type PerspectiveCamera, Vector3 } from "three";

import { SceneLights } from "@/components/three/scene-lights";
import { LaptopAssembly } from "@/features/workbench/components/laptop-assembly";
import { LabelProjector, PartLabels } from "@/features/workbench/components/part-labels";
import { useScenePalette } from "@/hooks/use-scene-palette";
import { useWorkbenchStore } from "@/stores/workbench-store";

const TARGET = new Vector3(0, 0.85, -0.25);
/** The default shot looks in from the front right, a little above the deck. */
const VIEW_DIRECTION = new Vector3(4.6, 3.15, 5.85).normalize();
/** Half the width of the fully exploded laptop plus a margin, in world units. */
const HALF_WIDTH = 3.4;
const MIN_DISTANCE = 4;
const MAX_DISTANCE = 16;

/** Cutting-mat grid in the same tokens as the homepage floor. */
function BenchGrid() {
  const palette = useScenePalette();
  return <gridHelper args={[12, 24, palette.gridMajor, palette.grid]} position-y={-0.001} />;
}

/**
 * Backs the camera off until the whole exploded laptop fits the canvas. fov is vertical, so a
 * narrow canvas (a phone) needs the camera much further back than a wide one to keep the sides in frame.
 */
function FitCamera() {
  const camera = useThree((s) => s.camera) as PerspectiveCamera;
  const controls = useThree((s) => s.controls) as unknown as { target: Vector3; update: () => void } | null;
  const aspect = useThree((s) => s.size.width / s.size.height);
  const view = useWorkbenchStore((s) => s.view);

  useLayoutEffect(() => {
    const halfTan = Math.tan(MathUtils.degToRad(camera.fov / 2));
    const distance = MathUtils.clamp(HALF_WIDTH / (halfTan * aspect), 8, 14);
    camera.position.copy(VIEW_DIRECTION).multiplyScalar(distance).add(TARGET);
    camera.lookAt(TARGET);
    if (controls) {
      controls.target.copy(TARGET);
      controls.update();
    }
  }, [aspect, camera, controls, view]);

  return null;
}

export default function WorkbenchScene({ onReady }: { onReady: () => void }) {
  const selectModule = useWorkbenchStore((s) => s.selectModule);

  return (
    <div className="relative h-full">
      <Canvas
        camera={{ fov: 40 }}
        dpr={[1, 2]}
        onCreated={onReady}
        onPointerMissed={() => selectModule(null)}
      >
        <SceneLights />
        <BenchGrid />

        <LaptopAssembly />
        <LabelProjector />

        <OrbitControls
          makeDefault
          enablePan={false}
          minDistance={MIN_DISTANCE}
          maxDistance={MAX_DISTANCE}
          maxPolarAngle={Math.PI / 2 - 0.05}
        />
        <FitCamera />
      </Canvas>
      <PartLabels />
    </div>
  );
}
