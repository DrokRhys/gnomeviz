// Core genomic types

export interface GenomicInterval {
  chromosome: string;
  start: number;
  end: number;
}

export interface Project {
  id: number;
  name: string;
  referenceGenome: string;
  settings: ProjectSettings;
  createdAt: string;
  updatedAt: string;
}

export interface ProjectSettings {
  healthScorePreset?: string;
  defaultTissue?: string;
  visualizationSettings: VisualizationSettings;
}

export interface VisualizationSettings {
  lodEnabled: boolean;
  instancingEnabled: boolean;
  maxVisibleVariants: number;
  contactWireOpacity: number;
}

export type VariantType = 'SNP' | 'Insertion' | 'Deletion' | 'Complex';

export interface Variant {
  id: number;
  projectId: number;
  chromosome: string;
  position: number;
  reference: string;
  alternate: string;
  rsId?: string;
  quality?: number;
  filter?: string;
  info?: Record<string, unknown>;
  healthScore?: HealthScore;
}

export type HealthCategory = 'Low' | 'Moderate' | 'High';

export interface HealthScore {
  id: number;
  variantId: number;
  score: number;
  category: HealthCategory;
  deltas: ModalityDeltas;
  presetUsed?: string;
  calculatedAt: string;
}

export interface ModalityDeltas {
  expression?: number;
  splicing?: number;
  accessibility?: number;
  tfBinding?: number;
  contactMap?: number;
  conservation?: number;
}

export interface ModalityWeights {
  expression: number;
  splicing: number;
  accessibility: number;
  tfBinding: number;
  contactMap: number;
  conservation: number;
}

export interface HealthScorePreset {
  name: string;
  description: string;
  weights: ModalityWeights;
}

export type Strand = '+' | '-';

export interface Gene {
  id: number;
  symbol: string;
  name?: string;
  chromosome: string;
  start: number;
  end: number;
  strand: Strand;
  biotype: string;
  exons: Exon[];
}

export interface Exon {
  id: number;
  geneId: number;
  transcriptId: string;
  exonNumber: number;
  start: number;
  end: number;
}

export type RegulatoryType = 'Enhancer' | 'Promoter' | 'Silencer' | 'Insulator' | 'OpenChromatin';

export interface RegulatoryElement {
  id: number;
  elementType: RegulatoryType;
  chromosome: string;
  start: number;
  end: number;
  tissue?: string;
  score?: number;
}

export interface Prediction {
  id: number;
  variantId: number;
  interval: GenomicInterval;
  tissue: string;
  outputs: PredictionOutputs;
  createdAt: string;
}

export interface PredictionOutputs {
  rnaSeq?: TrackData;
  splicing?: TrackData;
  accessibility?: TrackData;
  tfBinding?: TrackData;
  contactMap?: ContactMapData;
}

export interface TrackData {
  values: number[];
  start: number;
  resolution: number;
}

export interface ContactMapData {
  interactions: ContactInteraction[];
}

export interface ContactInteraction {
  region1: GenomicInterval;
  region2: GenomicInterval;
  strength: number;
  delta: number;
}

// 3D Visualization types

export interface VisualizationData {
  chromosomes: ChromosomeVisual[];
  genes: GeneVisual[];
  variants: VariantVisual[];
  regulatoryElements: RegulatoryVisual[];
  contactWires: ContactWireVisual[];
}

export interface ChromosomeVisual {
  chromosome: string;
  points: [number, number, number][];
  color: string;
}

export interface GeneVisual {
  geneId: number;
  symbol: string;
  position: [number, number, number];
  size: [number, number, number];
  strand: Strand;
  exonPositions: ExonVisual[];
}

export interface ExonVisual {
  position: [number, number, number];
  size: [number, number, number];
}

export interface VariantVisual {
  variantId: number;
  position: [number, number, number];
  healthScore?: number;
  category?: HealthCategory;
  variantType: VariantType;
}

export interface RegulatoryVisual {
  elementId: number;
  position: [number, number, number];
  elementType: RegulatoryType;
  size: number;
}

export interface ContactWireVisual {
  start: [number, number, number];
  end: [number, number, number];
  controlPoint: [number, number, number];
  strength: number;
}

// Camera/navigation types

export interface CameraState {
  position: [number, number, number];
  target: [number, number, number];
  zoom: number;
}

export interface ViewportRegion {
  chromosome: string;
  start: number;
  end: number;
  scale: number;
}
