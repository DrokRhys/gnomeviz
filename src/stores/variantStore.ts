import { create } from 'zustand';
import type { Variant, HealthCategory, ViewportRegion } from '../types';

interface VariantFilters {
  healthCategories: HealthCategory[];
  minHealthScore?: number;
  maxHealthScore?: number;
  chromosomes: string[];
  variantTypes: string[];
  hasRsId: boolean | null;
  passingOnly: boolean;
}

interface VariantState {
  variants: Variant[];
  selectedVariant: Variant | null;
  hoveredVariant: Variant | null;
  filters: VariantFilters;
  viewportRegion: ViewportRegion | null;
  isLoading: boolean;

  // Actions
  setVariants: (variants: Variant[]) => void;
  addVariants: (variants: Variant[]) => void;
  selectVariant: (variant: Variant | null) => void;
  setHoveredVariant: (variant: Variant | null) => void;
  setFilters: (filters: Partial<VariantFilters>) => void;
  resetFilters: () => void;
  setViewportRegion: (region: ViewportRegion | null) => void;
  setLoading: (loading: boolean) => void;

  // Computed
  filteredVariants: () => Variant[];
  visibleVariants: () => Variant[];
}

const defaultFilters: VariantFilters = {
  healthCategories: ['Low', 'Moderate', 'High'],
  chromosomes: [],
  variantTypes: [],
  hasRsId: null,
  passingOnly: false,
};

export const useVariantStore = create<VariantState>((set, get) => ({
  variants: [],
  selectedVariant: null,
  hoveredVariant: null,
  filters: defaultFilters,
  viewportRegion: null,
  isLoading: false,

  setVariants: (variants) => set({ variants }),

  addVariants: (newVariants) =>
    set((state) => ({
      variants: [...state.variants, ...newVariants],
    })),

  selectVariant: (variant) => set({ selectedVariant: variant }),

  setHoveredVariant: (variant) => set({ hoveredVariant: variant }),

  setFilters: (newFilters) =>
    set((state) => ({
      filters: { ...state.filters, ...newFilters },
    })),

  resetFilters: () => set({ filters: defaultFilters }),

  setViewportRegion: (region) => set({ viewportRegion: region }),

  setLoading: (isLoading) => set({ isLoading }),

  filteredVariants: () => {
    const { variants, filters } = get();

    return variants.filter((v) => {
      // Health category filter
      if (v.healthScore) {
        if (!filters.healthCategories.includes(v.healthScore.category)) {
          return false;
        }

        if (
          filters.minHealthScore !== undefined &&
          v.healthScore.score < filters.minHealthScore
        ) {
          return false;
        }

        if (
          filters.maxHealthScore !== undefined &&
          v.healthScore.score > filters.maxHealthScore
        ) {
          return false;
        }
      }

      // Chromosome filter
      if (
        filters.chromosomes.length > 0 &&
        !filters.chromosomes.includes(v.chromosome)
      ) {
        return false;
      }

      // rsID filter
      if (filters.hasRsId === true && !v.rsId) {
        return false;
      }
      if (filters.hasRsId === false && v.rsId) {
        return false;
      }

      // Passing filter
      if (filters.passingOnly && v.filter !== 'PASS' && v.filter !== null) {
        return false;
      }

      return true;
    });
  },

  visibleVariants: () => {
    const { filteredVariants, viewportRegion } = get();
    const filtered = filteredVariants();

    if (!viewportRegion) {
      return filtered;
    }

    return filtered.filter(
      (v) =>
        v.chromosome === viewportRegion.chromosome &&
        v.position >= viewportRegion.start &&
        v.position <= viewportRegion.end
    );
  },
}));
