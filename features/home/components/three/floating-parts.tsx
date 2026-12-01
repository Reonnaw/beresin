"use client";

import { Float, Html, useCursor } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { type RefObject, useRef, useState } from "react";
import { type Group, MathUtils } from "three";

import { type FloatingModule, HARDWARE_PARTS } from "@/features/home/components/three/hardware-parts";
import { HOME_MODULES } from "@/features/home/data/home-content";
import type { Vec3 } from "@/features/workbench/lib/module-layout";

/** Where each part hangs around the pedestal, tilted so its most telling face shows. */
const FLOATING_PARTS: { type: FloatingModule; position: Vec3; rotation: Vec3 }[] = [
  { type: "ram", position: [-3.4, 2.6, 0.2], rotation: [0.9, 0.5, -0.4] },
  { type: "expansion_card", position: [-2.4, 3.2, -1.2], rotation: [0.5, 0.7, 0.4] },
  { type: "motherboard", position: [2.1, 3.3, -1.8], rotation: [0.9, -0.4, 0.15] },
  { type: "ssd", position: [3.4, 2.5, -0.2], rotation: [0.8, -0.6, 0.5] },
  { type: "fan", position: [4.0, 0.6, 0.6], rotation: [0.7, -0.4, -0.2] },
  { type: "battery", position: [-3.9, 1.7, 1.2], rotation: [0.6, 0.5, 0.15] },
  { type: "keyboard", position: [2.6, 1.9, 2.4], rotation: [0.25, 0.4, -0.2] },
];

/** Pixels of pointer travel past which a release is an orbit drag, not a click. */
const CLICK_SLOP = 6;

/** At full scroll spread each part sits this much farther from the center, and this much higher. */
const SPREAD_OUT = 0.6;
const SPREAD_LIFT = 1.2;

type FloatingPartProps = {
  type: FloatingModule;
  position: Vec3;
  rotation: Vec3;
  animate: boolean;
  /** Scroll progress from 0 to 1, written by ScrollRig. */
  spreadRef: RefObject<number>;
  selected: boolean;
  onSelect: (type: FloatingModule) => void;
};

function FloatingPart({ type, position, rotation, animate, spreadRef, selected, onSelect }: FloatingPartProps) {
  const [hovered, setHovered] = useState(false);
  useCursor(hovered);
  const anchor = useRef<Group>(null);
  const scaler = useRef<Group>(null);
  const Part = HARDWARE_PARTS[type];
  const active = hovered || selected;
  const content = HOME_MODULES[type];

  useFrame((_, delta) => {
    if (!anchor.current || !scaler.current) return;
    const [x, y, z] = position;
    const out = 1 + spreadRef.current * SPREAD_OUT;
    anchor.current.position.set(x * out, y + spreadRef.current * SPREAD_LIFT, z * out);
    scaler.current.scale.setScalar(MathUtils.damp(scaler.current.scale.x, active ? 1.15 : 1, 8, delta));
  });

  return (
    <group ref={anchor} position={position}>
      <Float
        enabled={animate}
        speed={1.4}
        rotationIntensity={0.5}
        floatIntensity={0.9}
        floatingRange={[-0.12, 0.12]}
      >
        <group
          ref={scaler}
          rotation={rotation}
          onPointerOver={(event) => {
            event.stopPropagation();
            setHovered(true);
          }}
          onPointerOut={() => setHovered(false)}
          onClick={(event) => {
            event.stopPropagation();
            if (event.delta <= CLICK_SLOP) onSelect(type);
          }}
        >
          <Part active={active} animate={animate} />
        </group>
        {active && (
          <Html center position={[0, 0.6, 0]} className="pointer-events-none">
            <span className="block whitespace-nowrap rounded-sm border border-border bg-surface px-2 py-1 text-xs text-foreground tabular-nums">
              {content.name} <span className="text-accent-secondary">{content.skuPrefix}</span>
            </span>
          </Html>
        )}
      </Float>
    </group>
  );
}

type FloatingPartsProps = {
  animate: boolean;
  spreadRef: RefObject<number>;
  selected: FloatingModule | null;
  onSelect: (type: FloatingModule) => void;
};

/** RAM, SSD, battery, fan, expansion card, mainboard and keycaps hovering around the pedestal. */
export function FloatingParts({ animate, spreadRef, selected, onSelect }: FloatingPartsProps) {
  return FLOATING_PARTS.map((part) => (
    <FloatingPart
      key={part.type}
      {...part}
      animate={animate}
      spreadRef={spreadRef}
      selected={selected === part.type}
      onSelect={onSelect}
    />
  ));
}
