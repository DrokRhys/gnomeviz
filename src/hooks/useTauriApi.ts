/**
 * Tauri API hooks for communicating with the Rust backend
 */

import { invoke } from '@tauri-apps/api/core';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import type {
  Project,
  Variant,
  HealthScore,
  HealthScorePreset,
  ModalityDeltas,
  Prediction,
} from '../types';

const API_KEY_CHECK_TIMEOUT_MS = 4000;

function hasTauriRuntime(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
}

async function invokeWithTimeout<T>(
  command: string,
  args: Record<string, unknown> = {},
  timeoutMs = API_KEY_CHECK_TIMEOUT_MS
): Promise<T> {
  const timeout = new Promise<never>((_, reject) => {
    const id = setTimeout(() => {
      clearTimeout(id);
      reject(new Error(`Tauri invoke timeout for command "${command}"`));
    }, timeoutMs);
  });

  return Promise.race([invoke<T>(command, args), timeout]);
}

// Type conversion helpers (snake_case from Rust to camelCase for TS)
function convertProject(data: any): Project {
  return {
    id: data.id,
    name: data.name,
    referenceGenome: data.reference_genome,
    settings: {
      healthScorePreset: data.settings?.health_score_preset,
      defaultTissue: data.settings?.default_tissue,
      visualizationSettings: {
        lodEnabled: data.settings?.visualization_settings?.lod_enabled ?? true,
        instancingEnabled: data.settings?.visualization_settings?.instancing_enabled ?? true,
        maxVisibleVariants: data.settings?.visualization_settings?.max_visible_variants ?? 10000,
        contactWireOpacity: data.settings?.visualization_settings?.contact_wire_opacity ?? 0.5,
      },
    },
    createdAt: data.created_at,
    updatedAt: data.updated_at,
  };
}

function convertVariant(data: any): Variant {
  return {
    id: data.id,
    projectId: data.project_id,
    chromosome: data.chromosome,
    position: data.position,
    reference: data.reference,
    alternate: data.alternate,
    rsId: data.rs_id,
    quality: data.quality,
    filter: data.filter,
    info: data.info,
    healthScore: data.health_score ? convertHealthScore(data.health_score) : undefined,
  };
}

function convertHealthScore(data: any): HealthScore {
  return {
    id: data.id,
    variantId: data.variant_id,
    score: data.score,
    category: data.category,
    deltas: {
      expression: data.deltas?.expression,
      splicing: data.deltas?.splicing,
      accessibility: data.deltas?.accessibility,
      tfBinding: data.deltas?.tf_binding,
      contactMap: data.deltas?.contact_map,
      conservation: data.deltas?.conservation,
    },
    presetUsed: data.preset_used,
    calculatedAt: data.calculated_at,
  };
}

// Project hooks

export function useProjects() {
  return useQuery({
    queryKey: ['projects'],
    queryFn: async () => {
      const data = await invoke<any[]>('get_projects');
      return data.map(convertProject);
    },
  });
}

export function useProject(id: number) {
  return useQuery({
    queryKey: ['project', id],
    queryFn: async () => {
      const data = await invoke<any>('get_project', { id });
      return convertProject(data);
    },
    enabled: id > 0,
  });
}

export function useCreateProject() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ name, referenceGenome }: { name: string; referenceGenome?: string }) => {
      const data = await invoke<any>('create_project', { name, referenceGenome });
      return convertProject(data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['projects'] });
    },
  });
}

export function useDeleteProject() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: number) => {
      return invoke<boolean>('delete_project', { id });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['projects'] });
    },
  });
}

// Variant hooks

export function useVariants(projectId: number, limit?: number, offset?: number) {
  return useQuery({
    queryKey: ['variants', projectId, limit, offset],
    queryFn: async () => {
      const data = await invoke<any[]>('get_variants', { projectId, limit, offset });
      return data.map(convertVariant);
    },
    enabled: projectId > 0,
  });
}

export function useVariantDetail(variantId: number) {
  return useQuery({
    queryKey: ['variant', variantId],
    queryFn: async () => {
      const data = await invoke<any>('get_variant_detail', { variantId });
      return convertVariant(data);
    },
    enabled: variantId > 0,
  });
}

export function useVariantsInRegion(
  projectId: number,
  chromosome: string,
  start: number,
  end: number
) {
  return useQuery({
    queryKey: ['variants', 'region', projectId, chromosome, start, end],
    queryFn: async () => {
      const data = await invoke<any[]>('get_variants_in_region', {
        projectId,
        chromosome,
        start,
        end,
      });
      return data.map(convertVariant);
    },
    enabled: projectId > 0 && !!chromosome && start < end,
  });
}

export function useImportVcf() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ projectId, filePath }: { projectId: number; filePath: string }) => {
      return invoke<{ imported_count: number; file_path: string }>('import_vcf', {
        projectId,
        filePath,
      });
    },
    onSuccess: (_, { projectId }) => {
      queryClient.invalidateQueries({ queryKey: ['variants', projectId] });
    },
  });
}

// Health score hooks

export function useHealthScores(variantIds: number[]) {
  return useQuery({
    queryKey: ['health_scores', variantIds],
    queryFn: async () => {
      const data = await invoke<any[]>('get_health_scores', { variantIds });
      return data.map(convertHealthScore);
    },
    enabled: variantIds.length > 0,
  });
}

export function useCalculateHealthScore() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      variantId,
      deltas,
      preset,
    }: {
      variantId: number;
      deltas: ModalityDeltas;
      preset?: string;
    }) => {
      // Convert camelCase to snake_case for Rust
      const deltasSnake = {
        expression: deltas.expression,
        splicing: deltas.splicing,
        accessibility: deltas.accessibility,
        tf_binding: deltas.tfBinding,
        contact_map: deltas.contactMap,
        conservation: deltas.conservation,
      };

      const data = await invoke<any>('calculate_health_score', {
        variantId,
        deltas: deltasSnake,
        preset,
      });
      return convertHealthScore(data);
    },
    onSuccess: (_, { variantId }) => {
      queryClient.invalidateQueries({ queryKey: ['variant', variantId] });
      queryClient.invalidateQueries({ queryKey: ['health_scores'] });
    },
  });
}

export function useHealthScorePresets() {
  return useQuery({
    queryKey: ['health_score_presets'],
    queryFn: async () => {
      return invoke<HealthScorePreset[]>('get_score_presets');
    },
  });
}

// Prediction hooks

export function usePredictions(variantId: number) {
  return useQuery({
    queryKey: ['predictions', variantId],
    queryFn: async () => {
      return invoke<Prediction[]>('get_predictions', { variantId });
    },
    enabled: variantId > 0,
  });
}

export function useRequestPrediction() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      variantId,
      chromosome,
      position,
      reference,
      alternate,
      intervalStart,
      intervalEnd,
      tissue,
    }: {
      variantId: number;
      chromosome: string;
      position: number;
      reference: string;
      alternate: string;
      intervalStart: number;
      intervalEnd: number;
      tissue: string;
    }) => {
      return invoke<Prediction>('request_prediction', {
        variantId,
        chromosome,
        position,
        reference,
        alternate,
        intervalStart,
        intervalEnd,
        tissue,
      });
    },
    onSuccess: (_, { variantId }) => {
      queryClient.invalidateQueries({ queryKey: ['predictions', variantId] });
    },
  });
}

// Sidecar hooks

export function useStartSidecar() {
  return useMutation({
    mutationFn: async (apiKey?: string) => {
      return invoke<boolean>('start_sidecar', { apiKey });
    },
  });
}

export function useStopSidecar() {
  return useMutation({
    mutationFn: async () => {
      return invoke<boolean>('stop_sidecar');
    },
  });
}

// API key hooks

export function useApiKeyPresent() {
  return useQuery({
    queryKey: ['api-key', 'present'],
    queryFn: async () => {
      if (!hasTauriRuntime()) {
        return false;
      }

      try {
        return await invokeWithTimeout<boolean>('get_api_key_present');
      } catch (error) {
        console.warn('Unable to read API key presence, continuing as missing key.', error);
        return false;
      }
    },
    retry: false,
  });
}

export function useSetApiKey() {
  return useMutation({
    mutationFn: async (key: string) => {
      return invoke<boolean>('set_api_key', { key });
    },
  });
}

export function useClearApiKey() {
  return useMutation({
    mutationFn: async () => {
      return invoke<boolean>('clear_api_key');
    },
  });
}

export function useVerifyApiKey() {
  return useMutation({
    mutationFn: async () => {
      return invoke<boolean>('verify_api_key');
    },
  });
}
