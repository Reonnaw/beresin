import type { ModuleType } from "@/types/domain";

export type Vec3 = [number, number, number];

type ModuleLayout = {
  /** Offset per unit of explode, scaled by EXPLODE_DISTANCE. */
  direction: Vec3;
  /** Where the module's label sits when assembled. */
  anchor: Vec3;
  /** Inside the chassis: hidden under the input deck until the laptop is opened up. */
  internal: boolean;
};

/** Seeded laptop series the procedural model represents. */
export const WORKBENCH_MODEL_SLUG = "modular-13";

/** World units a module travels at explode = 1 along a direction of length 1. */
export const EXPLODE_DISTANCE = 1.2;

/** Explode level from which internal modules count as visible. */
export const OPEN_THRESHOLD = 0.3;

/*
 * A 13.5" modular laptop drawn in code, 1 unit = 10 cm, Y up, front edge at +Z.
 * Mainboard fills the back half, battery the front, expansion bays sit in both sides.
 */
export const MODULE_LAYOUT: Record<ModuleType, ModuleLayout> = {
  screen: { direction: [0, 0.6, -0.9], anchor: [1.05, 1.45, -1.4], internal: false },
  keyboard: { direction: [0, 2.1, 0], anchor: [-1.05, 0.26, 0.55], internal: false },
  battery: { direction: [0, 0.5, 1], anchor: [0.75, 0.15, 0.5], internal: true },
  fan: { direction: [-0.5, 1, -0.2], anchor: [-0.72, 0.18, -0.6], internal: true },
  ssd: { direction: [0.3, 0.9, 0.5], anchor: [0.55, 0.12, -0.12], internal: true },
  ram: { direction: [0.6, 1.1, -0.2], anchor: [0.65, 0.12, -0.6], internal: true },
  // Cards leave through their own side, so X flips for the left-hand pair.
  expansion_card: { direction: [1, 0.15, 0], anchor: [1.6, 0.12, -0.25], internal: false },
  motherboard: { direction: [0, 0.45, 0], anchor: [-0.55, 0.09, -0.2], internal: true },
};

export function explodeOffset(type: ModuleType, explode: number, side: 1 | -1 = 1): Vec3 {
  const [x, y, z] = MODULE_LAYOUT[type].direction;
  const scale = explode * EXPLODE_DISTANCE;
  return [x * side * scale, y * scale, z * scale];
}
