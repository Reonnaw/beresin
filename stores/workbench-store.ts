import { create } from "zustand";

import type { ModuleType } from "@/types/domain";

type WorkbenchState = {
  /** 0 = assembled, 1 = fully exploded. */
  explode: number;
  hiddenModules: ModuleType[];
  selectedModule: ModuleType | null;
  /** Name tags floating over each part on the canvas. */
  showLabels: boolean;
  /** Bumped to put the camera back on the default shot. */
  view: number;
  setExplode: (value: number) => void;
  toggleModule: (module: ModuleType) => void;
  selectModule: (module: ModuleType | null) => void;
  toggleLabels: () => void;
  resetView: () => void;
  reset: () => void;
};

const initialState = {
  explode: 0,
  hiddenModules: [] as ModuleType[],
  selectedModule: null,
  showLabels: true,
};

export const useWorkbenchStore = create<WorkbenchState>()((set) => ({
  ...initialState,
  view: 0,
  setExplode: (value) => set({ explode: Math.min(1, Math.max(0, value)) }),
  toggleModule: (module) =>
    set((state) => {
      const hiding = !state.hiddenModules.includes(module);
      return {
        hiddenModules: hiding
          ? [...state.hiddenModules, module]
          : state.hiddenModules.filter((m) => m !== module),
        // A hidden module cannot stay selected: it is no longer on the canvas.
        selectedModule:
          hiding && state.selectedModule === module
            ? null
            : state.selectedModule,
      };
    }),
  selectModule: (module) => set({ selectedModule: module }),
  toggleLabels: () => set((state) => ({ showLabels: !state.showLabels })),
  resetView: () => set((state) => ({ view: state.view + 1 })),
  reset: () => set((state) => ({ ...initialState, view: state.view + 1 })),
}));
