//! Data models for GnomeViz
//!
//! Core data structures for genomic data representation

use serde::{Deserialize, Serialize};

/// Genomic interval representing a region on a chromosome
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct GenomicInterval {
    pub chromosome: String,
    pub start: u64,
    pub end: u64,
}

impl GenomicInterval {
    pub fn new(chromosome: &str, start: u64, end: u64) -> Self {
        Self {
            chromosome: chromosome.to_string(),
            start,
            end,
        }
    }

    pub fn length(&self) -> u64 {
        self.end - self.start
    }

    pub fn overlaps(&self, other: &GenomicInterval) -> bool {
        self.chromosome == other.chromosome && self.start < other.end && self.end > other.start
    }
}

/// Project containing genomic data and settings
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Project {
    pub id: i64,
    pub name: String,
    pub reference_genome: String,
    pub settings: ProjectSettings,
    pub created_at: String,
    pub updated_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
pub struct ProjectSettings {
    pub health_score_preset: Option<String>,
    pub default_tissue: Option<String>,
    pub visualization_settings: VisualizationSettings,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct VisualizationSettings {
    pub lod_enabled: bool,
    pub instancing_enabled: bool,
    pub max_visible_variants: u32,
    pub contact_wire_opacity: f32,
}

impl Default for VisualizationSettings {
    fn default() -> Self {
        Self {
            lod_enabled: true,
            instancing_enabled: true,
            max_visible_variants: 10000,
            contact_wire_opacity: 0.5,
        }
    }
}

/// Genetic variant (SNP, indel, etc.)
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Variant {
    pub id: i64,
    pub project_id: i64,
    pub chromosome: String,
    pub position: u64,
    pub reference: String,
    pub alternate: String,
    pub rs_id: Option<String>,
    pub quality: Option<f64>,
    pub filter: Option<String>,
    pub info: Option<serde_json::Value>,
    pub health_score: Option<HealthScore>,
}

impl Variant {
    pub fn interval(&self) -> GenomicInterval {
        GenomicInterval::new(
            &self.chromosome,
            self.position,
            self.position + self.reference.len() as u64,
        )
    }

    pub fn variant_type(&self) -> VariantType {
        match (self.reference.len(), self.alternate.len()) {
            (1, 1) => VariantType::SNP,
            (r, a) if r < a => VariantType::Insertion,
            (r, a) if r > a => VariantType::Deletion,
            _ => VariantType::Complex,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub enum VariantType {
    SNP,
    Insertion,
    Deletion,
    Complex,
}

/// Health score for a variant
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct HealthScore {
    pub id: i64,
    pub variant_id: i64,
    pub score: f64,
    pub category: HealthCategory,
    pub deltas: ModalityDeltas,
    pub preset_used: Option<String>,
    pub calculated_at: String,
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq)]
pub enum HealthCategory {
    Low,      // 0-30 (green)
    Moderate, // 31-60 (yellow)
    High,     // 61-100 (red)
}

impl HealthCategory {
    pub fn from_score(score: f64) -> Self {
        match score {
            s if s <= 30.0 => HealthCategory::Low,
            s if s <= 60.0 => HealthCategory::Moderate,
            _ => HealthCategory::High,
        }
    }

    pub fn color(&self) -> &'static str {
        match self {
            HealthCategory::Low => "#22c55e",
            HealthCategory::Moderate => "#eab308",
            HealthCategory::High => "#ef4444",
        }
    }
}

/// Modality-specific delta values for health score calculation
#[derive(Debug, Clone, Serialize, Deserialize, Default)]
pub struct ModalityDeltas {
    pub expression: Option<f64>,
    pub splicing: Option<f64>,
    pub accessibility: Option<f64>,
    pub tf_binding: Option<f64>,
    pub contact_map: Option<f64>,
    pub conservation: Option<f64>,
}

/// Health score weights preset
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct HealthScorePreset {
    pub name: String,
    pub description: String,
    pub weights: ModalityWeights,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ModalityWeights {
    pub expression: f64,
    pub splicing: f64,
    pub accessibility: f64,
    pub tf_binding: f64,
    pub contact_map: f64,
    pub conservation: f64,
}

impl Default for ModalityWeights {
    fn default() -> Self {
        Self {
            expression: 0.25,
            splicing: 0.25,
            accessibility: 0.15,
            tf_binding: 0.15,
            contact_map: 0.10,
            conservation: 0.10,
        }
    }
}

impl ModalityWeights {
    pub fn cancer_focus() -> Self {
        Self {
            expression: 0.35,
            splicing: 0.20,
            accessibility: 0.15,
            tf_binding: 0.15,
            contact_map: 0.10,
            conservation: 0.05,
        }
    }

    pub fn rare_disease_splicing() -> Self {
        Self {
            expression: 0.15,
            splicing: 0.45,
            accessibility: 0.10,
            tf_binding: 0.10,
            contact_map: 0.10,
            conservation: 0.10,
        }
    }

    pub fn regulatory_variant() -> Self {
        Self {
            expression: 0.15,
            splicing: 0.10,
            accessibility: 0.30,
            tf_binding: 0.30,
            contact_map: 0.10,
            conservation: 0.05,
        }
    }

    pub fn structural_impact() -> Self {
        Self {
            expression: 0.15,
            splicing: 0.15,
            accessibility: 0.10,
            tf_binding: 0.10,
            contact_map: 0.35,
            conservation: 0.15,
        }
    }
}

/// Gene model
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Gene {
    pub id: i64,
    pub symbol: String,
    pub name: Option<String>,
    pub chromosome: String,
    pub start: u64,
    pub end: u64,
    pub strand: Strand,
    pub biotype: String,
    pub exons: Vec<Exon>,
}

impl Gene {
    pub fn interval(&self) -> GenomicInterval {
        GenomicInterval::new(&self.chromosome, self.start, self.end)
    }
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq)]
pub enum Strand {
    #[serde(rename = "+")]
    Plus,
    #[serde(rename = "-")]
    Minus,
}

/// Exon within a gene
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Exon {
    pub id: i64,
    pub gene_id: i64,
    pub transcript_id: String,
    pub exon_number: u32,
    pub start: u64,
    pub end: u64,
}

/// Regulatory element (enhancer, promoter, etc.)
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct RegulatoryElement {
    pub id: i64,
    pub element_type: RegulatoryType,
    pub chromosome: String,
    pub start: u64,
    pub end: u64,
    pub tissue: Option<String>,
    pub score: Option<f64>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub enum RegulatoryType {
    Enhancer,
    Promoter,
    Silencer,
    Insulator,
    OpenChromatin,
}

/// AlphaGenome prediction result
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Prediction {
    pub id: i64,
    pub variant_id: i64,
    pub interval: GenomicInterval,
    pub tissue: String,
    pub outputs: PredictionOutputs,
    pub created_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PredictionOutputs {
    pub rna_seq: Option<TrackData>,
    pub splicing: Option<TrackData>,
    pub accessibility: Option<TrackData>,
    pub tf_binding: Option<TrackData>,
    pub contact_map: Option<ContactMapData>,
}

/// Track data for visualization
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TrackData {
    pub values: Vec<f64>,
    pub start: u64,
    pub resolution: u32,
}

/// Hi-C contact map data
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ContactMapData {
    pub interactions: Vec<ContactInteraction>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ContactInteraction {
    pub region1: GenomicInterval,
    pub region2: GenomicInterval,
    pub strength: f64,
    pub delta: f64, // Change from ref to alt
}

/// 3D visualization data for transfer to frontend
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct VisualizationData {
    pub chromosomes: Vec<ChromosomeVisual>,
    pub genes: Vec<GeneVisual>,
    pub variants: Vec<VariantVisual>,
    pub regulatory_elements: Vec<RegulatoryVisual>,
    pub contact_wires: Vec<ContactWireVisual>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ChromosomeVisual {
    pub chromosome: String,
    pub points: Vec<[f64; 3]>, // 3D spine points
    pub color: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct GeneVisual {
    pub gene_id: i64,
    pub symbol: String,
    pub position: [f64; 3],
    pub size: [f64; 3],
    pub strand: Strand,
    pub exon_positions: Vec<ExonVisual>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ExonVisual {
    pub position: [f64; 3],
    pub size: [f64; 3],
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct VariantVisual {
    pub variant_id: i64,
    pub position: [f64; 3],
    pub health_score: Option<f64>,
    pub category: Option<HealthCategory>,
    pub variant_type: VariantType,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct RegulatoryVisual {
    pub element_id: i64,
    pub position: [f64; 3],
    pub element_type: RegulatoryType,
    pub size: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ContactWireVisual {
    pub start: [f64; 3],
    pub end: [f64; 3],
    pub control_point: [f64; 3],
    pub strength: f64,
}
