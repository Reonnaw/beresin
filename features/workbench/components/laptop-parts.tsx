"use client";

import { Instance, Instances, RoundedBox } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { type ComponentType, createContext, type ReactNode, useContext, useMemo, useRef } from "react";
import { CanvasTexture, CatmullRomCurve3, DoubleSide, type Group, TubeGeometry, Vector3 } from "three";

import { HARDWARE_MATERIALS as HW } from "@/components/three/hardware-materials";
import type { Vec3 } from "@/features/workbench/lib/module-layout";
import { useScenePalette } from "@/hooks/use-scene-palette";
import type { ModuleType } from "@/types/domain";

/*
 * Every part of the workbench laptop, drawn from primitives: no downloaded model.
 * 1 unit = 10 cm, Y up, front edge at +Z. Heights stack from the bottom cover
 * (top at y 0.04) through the mainboard (0.066) to the input deck (0.2 to 0.23).
 */

type Tint = { color: string; intensity: number };

/** Hover, selection or fault glow, applied to every material inside one module. */
export const TintContext = createContext<Tint>({ color: "#000000", intensity: 0 });

type MatProps = { color: string; metal?: number; rough?: number; side?: typeof DoubleSide };

function Mat({ color, metal = 0.15, rough = 0.6, side }: MatProps) {
  const tint = useContext(TintContext);
  return (
    <meshStandardMaterial
      color={color}
      metalness={metal}
      roughness={rough}
      emissive={tint.color}
      emissiveIntensity={tint.intensity}
      side={side}
    />
  );
}

type BoxProps = MatProps & { p: Vec3; s: Vec3; rot?: Vec3; round?: number };

function Box({ p, s, rot, round, ...mat }: BoxProps) {
  if (round) {
    return (
      <RoundedBox args={s} radius={round} position={p} rotation={rot}>
        <Mat {...mat} />
      </RoundedBox>
    );
  }
  return (
    <mesh position={p} rotation={rot}>
      <boxGeometry args={s} />
      <Mat {...mat} />
    </mesh>
  );
}

/** Flat print on a top face: labels, seams, silkscreen. */
function Decal({ p, s, color, unlit }: { p: Vec3; s: [number, number]; color: string; unlit?: boolean }) {
  return (
    <mesh position={p} rotation-x={-Math.PI / 2}>
      <planeGeometry args={s} />
      {unlit ? <meshBasicMaterial color={color} toneMapped={false} /> : <Mat color={color} rough={0.8} />}
    </mesh>
  );
}

function Screw({ p, r = 0.018 }: { p: Vec3; r?: number }) {
  return (
    <mesh position={p}>
      <cylinderGeometry args={[r, r, 0.012, 12]} />
      <Mat color={HW.metal} metal={0.85} rough={0.3} />
    </mesh>
  );
}

/** One draw call for many copies of the same box. */
function BoxSet({ size, items, children }: { size: Vec3; items: Vec3[]; children: ReactNode }) {
  return (
    <Instances limit={items.length}>
      <boxGeometry args={size} />
      {children}
      {items.map((position, index) => (
        <Instance key={index} position={position} />
      ))}
    </Instances>
  );
}

// Chassis ----------------------------------------------------------------------

const WIDTH = 3;
const DEPTH = 2.1;
/** Centers of the two expansion bays on each side. */
const BAY_Z = [-0.7, -0.25];
/** Side wall pieces between and around the bay openings. */
const SIDE_WALL: [number, number][] = [
  [-1.05, -0.85],
  [-0.55, -0.4],
  [-0.1, 1.05],
];
const FEET: [number, number][] = [
  [-1.32, -0.9],
  [1.32, -0.9],
  [-1.32, 0.9],
  [1.32, 0.9],
];
const VENTS: Vec3[] = Array.from({ length: 14 }, (_, i) => [-1.08 + i * 0.052, 0.12, -1.052]);

/** Soft dark blot under the laptop, painted once into a canvas: cheaper than real shadows. */
function GroundShadow() {
  const texture = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 128;
    const context = canvas.getContext("2d")!;
    const gradient = context.createRadialGradient(64, 64, 10, 64, 64, 64);
    gradient.addColorStop(0, "rgba(0,0,0,0.55)");
    gradient.addColorStop(1, "rgba(0,0,0,0)");
    context.fillStyle = gradient;
    context.fillRect(0, 0, 128, 128);
    return new CanvasTexture(canvas);
  }, []);

  return (
    <mesh position-y={0.001} rotation-x={-Math.PI / 2}>
      <planeGeometry args={[4.4, 3.4]} />
      <meshBasicMaterial map={texture} transparent depthWrite={false} />
    </mesh>
  );
}

/** Bottom cover: the tray every module docks into. It never explodes. */
export function Chassis() {
  const palette = useScenePalette();
  const shell = { color: palette.chassis, metal: 0.45, rough: 0.45 };

  return (
    <group>
      <GroundShadow />
      <Box p={[0, 0.02, 0]} s={[WIDTH, 0.04, DEPTH]} round={0.018} {...shell} />
      <Box p={[0, 0.12, -1.035]} s={[WIDTH, 0.16, 0.03]} {...shell} />
      <Box p={[0, 0.12, 1.035]} s={[WIDTH, 0.16, 0.03]} {...shell} />
      {[-1, 1].map((side) => (
        <group key={side}>
          {SIDE_WALL.map(([from, to]) => (
            <Box key={from} p={[side * 1.485, 0.12, (from + to) / 2]} s={[0.03, 0.16, to - from]} {...shell} />
          ))}
          {BAY_Z.map((z) => (
            <group key={z}>
              {/* Lintel over the bay opening and the rails either side of the card. */}
              <Box p={[side * 1.485, 0.18, z]} s={[0.03, 0.04, 0.3]} {...shell} />
              {[-0.157, 0.157].map((dz) => (
                <Box key={dz} p={[side * 1.33, 0.1, z + dz]} s={[0.27, 0.11, 0.012]} color={palette.chassisTrim} />
              ))}
            </group>
          ))}
        </group>
      ))}
      {/* Exhaust slots behind the fan. */}
      <BoxSet size={[0.026, 0.09, 0.004]} items={VENTS}>
        <meshBasicMaterial color={HW.rubber} />
      </BoxSet>
      {FEET.map(([x, z]) => (
        <group key={`${x}${z}`}>
          <mesh position={[x, -0.004, z]}>
            <cylinderGeometry args={[0.07, 0.07, 0.01, 20]} />
            <meshStandardMaterial color={HW.rubber} roughness={0.9} />
          </mesh>
          {/* Screw boss the input deck fastens to. */}
          <mesh position={[x * 1.04, 0.07, z * 1.08]}>
            <cylinderGeometry args={[0.03, 0.03, 0.06, 12]} />
            <meshStandardMaterial color={palette.chassisTrim} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

// Modules ----------------------------------------------------------------------

type PartProps = {
  /** Which side a mirrored module draws; only the expansion cards read it. */
  side: 1 | -1;
  /** False under prefers-reduced-motion. */
  animate: boolean;
};

const CAPACITORS: Vec3[] = [
  [-0.42, 0.075, -0.78],
  [-0.38, 0.075, -0.78],
  [0.12, 0.075, -0.78],
  [0.12, 0.075, -0.72],
  [0.12, 0.075, -0.4],
  [-0.62, 0.075, -0.05],
  [-0.58, 0.075, -0.05],
  [1.06, 0.075, -0.3],
  [1.06, 0.075, -0.36],
  [-1.0, 0.075, -0.8],
  [1.04, 0.075, -0.15],
  [0.1, 0.075, -0.95],
];
const CHOKES: Vec3[] = [-0.4, -0.31, -0.22, -0.13, -0.04].map((x) => [x, 0.086, -0.3]);
const MOUNT_HOLES: Vec3[] = [
  [-1.08, 0.0667, -0.94],
  [1.08, 0.0667, -0.94],
  [-1.08, 0.0667, -0.06],
  [1.08, 0.0667, -0.06],
  [0.2, 0.0667, -0.5],
];

function Mainboard() {
  return (
    <group>
      <Box p={[0, 0.055, -0.5]} s={[2.3, 0.022, 1]} color={HW.pcb} rough={0.7} />
      {/* CPU: dark package with a bare silicon die, under the cold plate. */}
      <Box p={[-0.15, 0.072, -0.55]} s={[0.34, 0.012, 0.34]} color={HW.chip} />
      <Box p={[-0.15, 0.081, -0.55]} s={[0.2, 0.008, 0.14]} color={HW.metal} metal={0.9} rough={0.2} />
      <BoxSet size={[0.07, 0.04, 0.07]} items={CHOKES}>
        <Mat color={HW.choke} metal={0.5} rough={0.5} />
      </BoxSet>
      <Box p={[-0.45, 0.072, -0.2]} s={[0.16, 0.012, 0.16]} color={HW.chip} />
      <Box p={[-0.25, 0.072, -0.12]} s={[0.1, 0.012, 0.1]} color={HW.chip} />
      <Box p={[0.25, 0.072, -0.9]} s={[0.14, 0.012, 0.14]} color={HW.chip} />
      <Box p={[-0.62, 0.072, -0.92]} s={[0.18, 0.012, 0.1]} color={HW.chip} />
      {/* CMOS coin cell */}
      <mesh position={[-0.95, 0.074, -0.12]}>
        <cylinderGeometry args={[0.055, 0.055, 0.016, 24]} />
        <Mat color={HW.metal} metal={0.9} rough={0.25} />
      </mesh>
      {/* SO-DIMM slots with their latch tabs, and the M.2 slot. */}
      {[-0.78, -0.44].map((z) => (
        <group key={z}>
          <Box p={[0.29, 0.081, z]} s={[0.05, 0.03, 0.32]} color={HW.chip} />
          <Box p={[1.0, 0.08, z - 0.165]} s={[0.04, 0.028, 0.02]} color={HW.metal} metal={0.8} />
          <Box p={[1.0, 0.08, z + 0.165]} s={[0.04, 0.028, 0.02]} color={HW.metal} metal={0.8} />
        </group>
      ))}
      <Box p={[0.13, 0.081, -0.12]} s={[0.04, 0.03, 0.24]} color={HW.chip} />
      <mesh position={[0.97, 0.081, -0.12]}>
        <cylinderGeometry args={[0.022, 0.022, 0.03, 12]} />
        <Mat color={HW.gold} metal={0.9} rough={0.3} />
      </mesh>
      {/* Battery, keyboard and display connectors. */}
      <Box p={[0, 0.079, -0.035]} s={[0.3, 0.025, 0.06]} color={HW.connector} />
      <Box p={[0.05, 0.075, -0.2]} s={[0.35, 0.018, 0.05]} color={HW.connector} />
      <Box p={[0.6, 0.076, -0.975]} s={[0.25, 0.02, 0.05]} color={HW.connector} />
      {/* USB-C sockets the expansion cards plug into. */}
      {[-1, 1].flatMap((side) =>
        BAY_Z.map((z) => (
          <Box key={`${side}${z}`} p={[side * 1.13, 0.08, z]} s={[0.06, 0.028, 0.1]} color={HW.metal} metal={0.85} rough={0.3} />
        )),
      )}
      <Instances limit={CAPACITORS.length}>
        <cylinderGeometry args={[0.014, 0.014, 0.022, 10]} />
        <Mat color={HW.metal} metal={0.7} rough={0.35} />
        {CAPACITORS.map((position, index) => (
          <Instance key={index} position={position} />
        ))}
      </Instances>
      {MOUNT_HOLES.map((position, index) => (
        <mesh key={index} position={position} rotation-x={-Math.PI / 2}>
          <ringGeometry args={[0.018, 0.034, 20]} />
          <Mat color={HW.gold} metal={0.9} rough={0.3} />
        </mesh>
      ))}
    </group>
  );
}

const FAN_CENTER: Vec3 = [-0.72, 0.105, -0.6];
const BLADE_COUNT = 24;
const FINS: Vec3[] = Array.from({ length: 16 }, (_, i) => [-0.2 + i * 0.0267, 0, -0.33]);

const BRACKET_SCREWS: [number, number][] = [
  [-0.33, -0.73],
  [0.03, -0.73],
  [-0.33, -0.37],
  [0.03, -0.37],
];

function useHeatPipe(offsetZ: number) {
  return useMemo(() => {
    const curve = new CatmullRomCurve3([
      new Vector3(-0.98, 0.152, -0.93 + offsetZ),
      new Vector3(-0.5, 0.152, -0.93 + offsetZ),
      new Vector3(-0.3, 0.13, -0.8 + offsetZ),
      new Vector3(-0.15, 0.115, -0.58 + offsetZ),
      new Vector3(-0.05, 0.115, -0.45 + offsetZ),
    ]);
    return new TubeGeometry(curve, 48, 0.014, 8);
  }, [offsetZ]);
}

function Cooling({ animate }: PartProps) {
  const rotor = useRef<Group>(null);
  const pipeA = useHeatPipe(-0.035);
  const pipeB = useHeatPipe(0.035);
  useFrame((_, delta) => {
    if (animate && rotor.current) rotor.current.rotation.y += delta * 9;
  });

  return (
    <group>
      <group position={FAN_CENTER}>
        {/* Blower housing: open drum, base, top ring and the duct to the fins. */}
        <mesh>
          <cylinderGeometry args={[0.26, 0.26, 0.07, 48, 1, true]} />
          <Mat color={HW.fanHousing} metal={0.4} side={DoubleSide} />
        </mesh>
        <mesh position-y={-0.035} rotation-x={-Math.PI / 2}>
          <circleGeometry args={[0.26, 48]} />
          <Mat color={HW.fanBase} side={DoubleSide} />
        </mesh>
        <mesh position-y={0.035} rotation-x={-Math.PI / 2}>
          <ringGeometry args={[0.12, 0.26, 48]} />
          <Mat color={HW.chip} side={DoubleSide} />
        </mesh>
        <Box p={[0, 0, -0.24]} s={[0.42, 0.07, 0.1]} color={HW.fanHousing} metal={0.4} />
        <group ref={rotor}>
          <mesh>
            <cylinderGeometry args={[0.075, 0.075, 0.055, 24]} />
            <Mat color={HW.chip} />
          </mesh>
          {Array.from({ length: BLADE_COUNT }, (_, index) => (
            <group key={index} rotation-y={(index / BLADE_COUNT) * Math.PI * 2}>
              <Box p={[0, 0, 0.16]} s={[0.006, 0.05, 0.16]} rot={[0, 0.45, 0]} color={HW.fanBase} />
            </group>
          ))}
        </group>
        <BoxSet size={[0.008, 0.07, 0.1]} items={FINS}>
          <Mat color={HW.copper} metal={0.85} rough={0.3} />
        </BoxSet>
      </group>
      {/* Two heat pipes carry heat from the CPU cold plate to the fin stack. */}
      {[pipeA, pipeB].map((geometry, index) => (
        <mesh key={index} geometry={geometry}>
          <Mat color={HW.copper} metal={0.85} rough={0.3} />
        </mesh>
      ))}
      <Box p={[-0.15, 0.098, -0.55]} s={[0.3, 0.02, 0.3]} color={HW.copper} metal={0.85} rough={0.3} />
      {/* Spring bracket pressing the cold plate onto the CPU. */}
      {[1, -1].map((dir) => (
        <Box key={dir} p={[-0.15, 0.112, -0.55]} s={[0.52, 0.006, 0.045]} rot={[0, (dir * Math.PI) / 4, 0]} color={HW.metal} metal={0.8} rough={0.35} />
      ))}
      {BRACKET_SCREWS.map(([x, z]) => (
        <Screw key={`${x}${z}`} p={[x, 0.118, z]} />
      ))}
    </group>
  );
}

function Battery() {
  const palette = useScenePalette();
  return (
    <group>
      <Box p={[0, 0.0875, 0.5]} s={[2.2, 0.085, 0.72]} round={0.02} color={HW.casing} rough={0.5} />
      {[-0.55, 0, 0.55].map((x) => (
        <Decal key={x} p={[x, 0.1305, 0.5]} s={[0.008, 0.66]} color={HW.seam} unlit />
      ))}
      <Decal p={[0.55, 0.131, 0.5]} s={[0.72, 0.36]} color={HW.label} />
      <Decal p={[0.55, 0.132, 0.355]} s={[0.72, 0.07]} color={palette.ring} unlit />
      {[0.46, 0.52, 0.58].map((z, index) => (
        <Decal key={z} p={[0.45 - index * 0.04, 0.132, z]} s={[0.46 - index * 0.08, 0.016]} color={HW.seam} unlit />
      ))}
      {/* Lead and plug into the mainboard. */}
      <Box p={[0, 0.1, 0.06]} s={[0.06, 0.01, 0.17]} color={HW.rubber} />
      <Box p={[0, 0.1, -0.035]} s={[0.28, 0.02, 0.055]} color={HW.chip} />
      {[-0.8, 0, 0.8].map((x) => (
        <group key={x}>
          <Box p={[x, 0.048, 0.895]} s={[0.1, 0.006, 0.07]} color={HW.metal} metal={0.8} />
          <Screw p={[x, 0.054, 0.9]} />
        </group>
      ))}
    </group>
  );
}

function Ssd() {
  const palette = useScenePalette();
  return (
    <group position={[0.55, 0.084, -0.12]}>
      <Box p={[0, 0, 0]} s={[0.8, 0.012, 0.22]} color={HW.pcb} rough={0.7} />
      <Box p={[-0.2, 0.012, 0]} s={[0.14, 0.012, 0.14]} color={HW.chip} />
      <Box p={[0.05, 0.012, 0]} s={[0.2, 0.012, 0.17]} color={HW.chip} />
      <Box p={[0.28, 0.012, 0]} s={[0.2, 0.012, 0.17]} color={HW.chip} />
      <Decal p={[0.14, 0.0185, 0]} s={[0.48, 0.17]} color={HW.label} />
      <Decal p={[0.14, 0.019, -0.065]} s={[0.48, 0.035]} color={palette.ring} unlit />
      <Box p={[-0.39, 0, 0]} s={[0.035, 0.013, 0.2]} color={HW.gold} metal={0.9} rough={0.3} />
      <Screw p={[0.42, 0.012, 0]} r={0.022} />
    </group>
  );
}

const RAM_CHIPS: Vec3[] = [-0.17, -0.02, 0.13].flatMap((x) => [
  [x, 0.012, -0.075] as Vec3,
  [x, 0.012, 0.075] as Vec3,
]);

function Ram() {
  return (
    <group>
      {[-0.78, -0.44].map((z) => (
        <group key={z} position={[0.65, 0.086, z]}>
          <Box p={[0, 0, 0]} s={[0.68, 0.012, 0.3]} color={HW.pcb} rough={0.7} />
          <BoxSet size={[0.12, 0.012, 0.1]} items={RAM_CHIPS}>
            <Mat color={HW.chip} />
          </BoxSet>
          <Decal p={[0.27, 0.007, 0]} s={[0.1, 0.24]} color={HW.label} />
          <Box p={[-0.345, 0, 0]} s={[0.03, 0.013, 0.28]} color={HW.gold} metal={0.9} rough={0.3} />
        </group>
      ))}
    </group>
  );
}

/** Port each bay holds, looking at the laptop from the front: left pair, then right pair. */
const PORTS = { [-1]: ["hdmi", "usbc"], [1]: ["usbc", "usba"] } as const;

function Port({ kind }: { kind: "usbc" | "usba" | "hdmi" }) {
  const palette = useScenePalette();
  if (kind === "usbc") {
    return (
      <>
        <Box p={[0, 0, 0]} s={[0.09, 0.032, 0.01]} round={0.004} color={HW.chip} />
        <Box p={[0, 0, 0.004]} s={[0.06, 0.008, 0.006]} color={HW.metal} metal={0.8} />
      </>
    );
  }
  if (kind === "usba") {
    return (
      <>
        <Box p={[0, 0, 0]} s={[0.125, 0.048, 0.01]} color={HW.chip} />
        <Box p={[0, 0.008, 0.004]} s={[0.1, 0.012, 0.006]} color={palette.ringSecondary} />
      </>
    );
  }
  return (
    <>
      <Box p={[0, 0, 0]} s={[0.14, 0.042, 0.01]} color={HW.chip} />
      <Box p={[0, 0.006, 0.004]} s={[0.1, 0.01, 0.006]} color={HW.metal} metal={0.8} />
    </>
  );
}

function ExpansionCards({ side }: PartProps) {
  return (
    <group>
      {BAY_Z.map((z, index) => (
        <group key={z} position={[side * 1.33, 0.105, z]}>
          <Box p={[0, 0, 0]} s={[0.3, 0.12, 0.3]} round={0.014} color={HW.aluminum} metal={0.75} rough={0.35} />
          <group position-x={side * 0.151} rotation-y={(side * Math.PI) / 2}>
            <Port kind={PORTS[side][index]!} />
          </group>
          {/* USB-C plug on the inner end. */}
          <Box p={[-side * 0.17, -0.025, 0]} s={[0.05, 0.026, 0.085]} color={HW.metal} metal={0.85} rough={0.3} />
        </group>
      ))}
    </group>
  );
}

const DECK_Y = 0.215;
const KEY_UNIT = 0.168;
const KEY_GAP = 0.026;
/** Key widths per row in key units, function row first; every row spans 15 units. */
const KEY_ROWS: number[][] = [
  Array(15).fill(1),
  [...Array(13).fill(1), 2],
  [1.5, ...Array(12).fill(1), 1.5],
  [1.75, ...Array(11).fill(1), 2.25],
  [2.25, ...Array(10).fill(1), 2.75],
  [1, 1, 1, 1.25, 5.5, 1.25, 1, 1, 1, 1],
];
const FN_ROW_DEPTH = 0.1;

type Key = { position: Vec3; scale: Vec3 };

const KEYS: Key[] = KEY_ROWS.flatMap((row, rowIndex) => {
  const depth = rowIndex === 0 ? FN_ROW_DEPTH : KEY_UNIT;
  const z = rowIndex === 0 ? -0.9 : -0.94 + FN_ROW_DEPTH + KEY_UNIT * (rowIndex - 0.5);
  let x = (-15 * KEY_UNIT) / 2;
  return row.map((units) => {
    const width = units * KEY_UNIT;
    const key: Key = {
      position: [x + width / 2, DECK_Y + 0.026, z],
      scale: [width - KEY_GAP, 0.022, depth - KEY_GAP],
    };
    x += width;
    return key;
  });
});

function InputDeck() {
  const palette = useScenePalette();
  return (
    <group>
      <Box p={[0, DECK_Y, 0]} s={[2.98, 0.03, 2.08]} round={0.012} color={palette.chassis} metal={0.45} rough={0.45} />
      <Decal p={[0, DECK_Y + 0.0155, -0.46]} s={[2.58, 1]} color={palette.chassisTrim} />
      <Instances limit={KEYS.length}>
        <boxGeometry args={[1, 1, 1]} />
        <Mat color={HW.chip} rough={0.75} />
        {KEYS.map((key, index) => (
          <Instance key={index} position={key.position} scale={key.scale} />
        ))}
      </Instances>
      <Box p={[0, DECK_Y + 0.017, 0.6]} s={[1.15, 0.006, 0.68]} color={palette.chassisTrim} metal={0.6} rough={0.25} />
      {/* Power button with fingerprint ring, top right. */}
      <mesh position={[1.37, DECK_Y + 0.017, -0.9]}>
        <cylinderGeometry args={[0.05, 0.05, 0.006, 24]} />
        <Mat color={HW.chip} />
      </mesh>
      <mesh position={[1.37, DECK_Y + 0.021, -0.9]} rotation-x={-Math.PI / 2}>
        <ringGeometry args={[0.05, 0.06, 24]} />
        <meshBasicMaterial color={palette.ring} toneMapped={false} />
      </mesh>
      {/* Thumb notch for lifting the lid. */}
      <Box p={[0, DECK_Y, 1.041]} s={[0.4, 0.012, 0.004]} color={palette.chassisTrim} />
    </group>
  );
}

const HINGE: Vec3 = [0, 0.23, -1.03];
/** Radians the lid leans back past vertical. */
const LID_TILT = 0.26;
const LID_HEIGHT = 1.98;
const PANEL_Y = LID_HEIGHT / 2 + 0.03;

function Display() {
  const palette = useScenePalette();
  const flat = (color: string) => <meshBasicMaterial color={color} toneMapped={false} />;

  return (
    <group position={HINGE} rotation-x={-LID_TILT}>
      <Box p={[0, LID_HEIGHT / 2 + 0.02, -0.0225]} s={[2.98, LID_HEIGHT, 0.045]} round={0.015} color={palette.chassis} metal={0.45} rough={0.45} />
      <mesh position={[0, LID_HEIGHT / 2 + 0.02, 0.0005]}>
        <planeGeometry args={[2.94, LID_HEIGHT - 0.04]} />
        <Mat color={HW.bezel} rough={0.3} />
      </mesh>
      <mesh position={[0, PANEL_Y, 0.001]}>
        <planeGeometry args={[2.76, 1.78]} />
        <meshStandardMaterial color={HW.screen} emissive={palette.ringSecondary} emissiveIntensity={0.2} roughness={0.15} />
      </mesh>
      {/* A desktop on the panel: one window and a taskbar. */}
      <group position-z={0.002}>
        <mesh position={[0, PANEL_Y - 0.855, 0]}>
          <planeGeometry args={[2.76, 0.07]} />
          {flat("#18212D")}
        </mesh>
        <mesh position={[-0.25, PANEL_Y + 0.1, 0]}>
          <planeGeometry args={[1.6, 1.05]} />
          {flat("#1F2B3A")}
        </mesh>
        <mesh position={[-0.25, PANEL_Y + 0.6, 0.0005]}>
          <planeGeometry args={[1.6, 0.06]} />
          {flat(palette.ring)}
        </mesh>
        {[0.4, 0.3, 0.2, 0.1].map((y, index) => (
          <mesh key={y} position={[-0.6 + index * 0.05, PANEL_Y + y, 0.0005]}>
            <planeGeometry args={[0.8 - index * 0.1, 0.035]} />
            {flat(index === 0 ? palette.ringSecondary : "#3A4A5E")}
          </mesh>
        ))}
      </group>
      {/* Webcam and its privacy LED in the top bezel. */}
      <mesh position={[0, LID_HEIGHT - 0.005, 0.002]}>
        <circleGeometry args={[0.018, 16]} />
        {flat("#000000")}
      </mesh>
      <mesh position={[0.06, LID_HEIGHT - 0.005, 0.002]}>
        <circleGeometry args={[0.007, 12]} />
        {flat(palette.ringSecondary)}
      </mesh>
      {[-0.95, 0.95].map((x) => (
        <mesh key={x} position={[x, 0, -0.02]} rotation-z={Math.PI / 2}>
          <cylinderGeometry args={[0.035, 0.035, 0.4, 16]} />
          <Mat color={palette.chassisTrim} metal={0.7} rough={0.35} />
        </mesh>
      ))}
      {/* Brand ring on the lid's back. */}
      <mesh position={[0, LID_HEIGHT / 2, -0.046]} rotation-y={Math.PI}>
        <ringGeometry args={[0.08, 0.11, 32]} />
        {flat(palette.ring)}
      </mesh>
    </group>
  );
}

export const MODULE_MESHES = {
  screen: Display,
  keyboard: InputDeck,
  battery: Battery,
  fan: Cooling,
  ssd: Ssd,
  ram: Ram,
  expansion_card: ExpansionCards,
  motherboard: Mainboard,
} as const satisfies Record<ModuleType, ComponentType<PartProps>>;
