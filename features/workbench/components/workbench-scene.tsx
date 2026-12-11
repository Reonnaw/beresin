"use client";

import { OrbitControls } from "@react-three/drei";
import { Canvas } from "@react-three/fiber";

import { SceneLights } from "@/components/three/scene-lights";
import { LaptopAssembly } from "@/features/workbench/components/laptop-assembly";
import { LabelProjector, PartLabels } from "@/features/workbench/components/part-labels";
import { useScenePalette } from "@/hooks/use-scene-palette";
import { useWorkbenchStore } from "@/stores/workbench-store";

/** Cutting-mat grid in the same tokens as the homepage floor. */
function BenchGrid() {
  const palette = useScenePalette();
  return <gridHelper args={[12, 24, palette.gridMajor, palette.grid]} position-y={-0.001} />;
}

export default function WorkbenchScene({ onReady }: { onReady: () => void }) {
  const selectModule = useWorkbenchStore((s) => s.selectModule);

  return (
    <div className="relative h-full">
      <Canvas
        camera={{ position: [4.6, 4, 5.6], fov: 40 }}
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
          target={[0, 0.85, -0.25]}
          enablePan={false}
          minDistance={2.5}
          maxDistance={11}
          maxPolarAngle={Math.PI / 2 - 0.05}
        />
      </Canvas>
      <PartLabels />
    </div>
  );
}
