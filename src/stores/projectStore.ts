import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Project, ProjectSettings, VisualizationSettings } from '../types';

interface ProjectState {
  projects: Project[];
  currentProject: Project | null;
  isLoading: boolean;
  error: string | null;

  // Actions
  setProjects: (projects: Project[]) => void;
  setCurrentProject: (project: Project | null) => void;
  addProject: (project: Project) => void;
  removeProject: (id: number) => void;
  updateProjectSettings: (id: number, settings: Partial<ProjectSettings>) => void;
  setLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
}

const defaultVisualizationSettings: VisualizationSettings = {
  lodEnabled: true,
  instancingEnabled: true,
  maxVisibleVariants: 10000,
  contactWireOpacity: 0.5,
};

export const useProjectStore = create<ProjectState>()(
  persist(
    (set, get) => ({
      projects: [],
      currentProject: null,
      isLoading: false,
      error: null,

      setProjects: (projects) => set({ projects }),

      setCurrentProject: (project) => set({ currentProject: project }),

      addProject: (project) =>
        set((state) => ({
          projects: [...state.projects, project],
        })),

      removeProject: (id) =>
        set((state) => ({
          projects: state.projects.filter((p) => p.id !== id),
          currentProject:
            state.currentProject?.id === id ? null : state.currentProject,
        })),

      updateProjectSettings: (id, settings) =>
        set((state) => ({
          projects: state.projects.map((p) =>
            p.id === id
              ? {
                  ...p,
                  settings: {
                    ...p.settings,
                    ...settings,
                    visualizationSettings: {
                      ...p.settings.visualizationSettings,
                      ...(settings.visualizationSettings || {}),
                    },
                  },
                }
              : p
          ),
          currentProject:
            state.currentProject?.id === id
              ? {
                  ...state.currentProject,
                  settings: {
                    ...state.currentProject.settings,
                    ...settings,
                    visualizationSettings: {
                      ...state.currentProject.settings.visualizationSettings,
                      ...(settings.visualizationSettings || {}),
                    },
                  },
                }
              : state.currentProject,
        })),

      setLoading: (isLoading) => set({ isLoading }),

      setError: (error) => set({ error }),
    }),
    {
      name: 'gnomeviz-project-storage',
      partialize: (state) => ({
        projects: state.projects,
        currentProject: state.currentProject,
      }),
    }
  )
);
