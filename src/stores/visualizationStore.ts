import { create } from 'zustand';
import type { CameraState } from '../types';

interface VisualizationState {
  // Camera
  cameraState: CameraState;

  // Display options
  showChromosomes: boolean;
  showGenes: boolean;
  showVariants: boolean;
  showRegulatoryElements: boolean;
  showContactWires: boolean;
  showLabels: boolean;

  // LOD settings
  lodEnabled: boolean;
  currentLodLevel: number;

  // Selection
  selectionMode: 'single' | 'box' | 'none';

  // Performance
  fps: number;
  renderQuality: 'low' | 'medium' | 'high' | 'auto';

  // Actions
  setCameraState: (state: Partial<CameraState>) => void;
  setShowChromosomes: (show: boolean) => void;
  setShowGenes: (show: boolean) => void;
  setShowVariants: (show: boolean) => void;
  setShowRegulatoryElements: (show: boolean) => void;
  setShowContactWires: (show: boolean) => void;
  setShowLabels: (show: boolean) => void;
  setLodEnabled: (enabled: boolean) => void;
  setCurrentLodLevel: (level: number) => void;
  setSelectionMode: (mode: 'single' | 'box' | 'none') => void;
  setFps: (fps: number) => void;
  setRenderQuality: (quality: 'low' | 'medium' | 'high' | 'auto') => void;
  resetView: () => void;
}

const defaultCameraState: CameraState = {
  position: [0, 50, 100],
  target: [0, 0, 0],
  zoom: 1,
};

export const useVisualizationStore = create<VisualizationState>((set) => ({
  cameraState: defaultCameraState,

  showChromosomes: true,
  showGenes: true,
  showVariants: true,
  showRegulatoryElements: true,
  showContactWires: true,
  showLabels: true,

  lodEnabled: true,
  currentLodLevel: 0,

  selectionMode: 'single',

  fps: 60,
  renderQuality: 'auto',

  setCameraState: (state) =>
    set((prev) => ({
      cameraState: { ...prev.cameraState, ...state },
    })),

  setShowChromosomes: (show) => set({ showChromosomes: show }),
  setShowGenes: (show) => set({ showGenes: show }),
  setShowVariants: (show) => set({ showVariants: show }),
  setShowRegulatoryElements: (show) => set({ showRegulatoryElements: show }),
  setShowContactWires: (show) => set({ showContactWires: show }),
  setShowLabels: (show) => set({ showLabels: show }),

  setLodEnabled: (enabled) => set({ lodEnabled: enabled }),
  setCurrentLodLevel: (level) => set({ currentLodLevel: level }),

  setSelectionMode: (mode) => set({ selectionMode: mode }),

  setFps: (fps) => set({ fps }),
  setRenderQuality: (quality) => set({ renderQuality: quality }),

  resetView: () => set({ cameraState: defaultCameraState }),
}));
