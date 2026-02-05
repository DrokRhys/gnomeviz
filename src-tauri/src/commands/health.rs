//! Health score commands

use tauri::State;

use crate::db::{self, DbState};
use crate::models::{HealthScore, HealthScorePreset, ModalityDeltas, ModalityWeights};

use super::CommandError;

/// Get health scores for variants
#[tauri::command]
pub fn get_health_scores(
    db: State<DbState>,
    variant_ids: Vec<i64>,
) -> Result<Vec<HealthScore>, CommandError> {
    let conn = db.0.lock().unwrap();

    let placeholders: Vec<String> = variant_ids.iter().map(|_| "?".to_string()).collect();
    let query = format!(
        "SELECT id, variant_id, score, category, deltas_json, preset_used, calculated_at
         FROM health_scores
         WHERE variant_id IN ({})",
        placeholders.join(", ")
    );

    let mut stmt = conn.prepare(&query).map_err(|e| CommandError::Database(e))?;

    let params: Vec<&dyn rusqlite::ToSql> = variant_ids
        .iter()
        .map(|id| id as &dyn rusqlite::ToSql)
        .collect();

    let scores = stmt
        .query_map(params.as_slice(), |row| {
            use crate::models::HealthCategory;

            let deltas_json: String = row.get(4)?;
            let deltas: ModalityDeltas = serde_json::from_str(&deltas_json).unwrap_or_default();
            let category_str: String = row.get(3)?;
            let category = match category_str.as_str() {
                "Low" => HealthCategory::Low,
                "Moderate" => HealthCategory::Moderate,
                _ => HealthCategory::High,
            };

            Ok(HealthScore {
                id: row.get(0)?,
                variant_id: row.get(1)?,
                score: row.get(2)?,
                category,
                deltas,
                preset_used: row.get(5)?,
                calculated_at: row.get(6)?,
            })
        })
        .map_err(|e| CommandError::Database(e))?;

    scores.collect::<Result<Vec<_>, _>>().map_err(|e| CommandError::Database(e))
}

/// Calculate health score for a variant using deltas and weights
#[tauri::command]
pub fn calculate_health_score(
    db: State<DbState>,
    variant_id: i64,
    deltas: ModalityDeltas,
    preset: Option<String>,
) -> Result<HealthScore, CommandError> {
    let weights = match preset.as_deref() {
        Some("cancer_focus") => ModalityWeights::cancer_focus(),
        Some("rare_disease_splicing") => ModalityWeights::rare_disease_splicing(),
        Some("regulatory_variant") => ModalityWeights::regulatory_variant(),
        Some("structural_impact") => ModalityWeights::structural_impact(),
        _ => ModalityWeights::default(),
    };

    // Calculate weighted sum
    // HealthScore(v) = 100 * sigmoid(Σ wᵢ * Δᵢ(v) / σᵢ)
    // Using standard deviations of 1.0 for simplicity (should be calibrated on real data)
    let weighted_sum = weights.expression * deltas.expression.unwrap_or(0.0)
        + weights.splicing * deltas.splicing.unwrap_or(0.0)
        + weights.accessibility * deltas.accessibility.unwrap_or(0.0)
        + weights.tf_binding * deltas.tf_binding.unwrap_or(0.0)
        + weights.contact_map * deltas.contact_map.unwrap_or(0.0)
        + weights.conservation * deltas.conservation.unwrap_or(0.0);

    // Sigmoid transformation
    let score = 100.0 * sigmoid(weighted_sum);

    // Save to database
    let conn = db.0.lock().unwrap();
    let id = db::health_score::upsert(&conn, variant_id, score, &deltas, preset.as_deref())?;

    use crate::models::HealthCategory;
    let category = HealthCategory::from_score(score);

    Ok(HealthScore {
        id,
        variant_id,
        score,
        category,
        deltas,
        preset_used: preset,
        calculated_at: chrono_now(),
    })
}

/// Get available health score presets
#[tauri::command]
pub fn get_score_presets() -> Vec<HealthScorePreset> {
    vec![
        HealthScorePreset {
            name: "default".to_string(),
            description: "Balanced weights across all modalities".to_string(),
            weights: ModalityWeights::default(),
        },
        HealthScorePreset {
            name: "cancer_focus".to_string(),
            description: "Increased weight on expression changes for cancer-related variants".to_string(),
            weights: ModalityWeights::cancer_focus(),
        },
        HealthScorePreset {
            name: "rare_disease_splicing".to_string(),
            description: "Increased weight on splice site disruption for rare disease analysis".to_string(),
            weights: ModalityWeights::rare_disease_splicing(),
        },
        HealthScorePreset {
            name: "regulatory_variant".to_string(),
            description: "Increased weights on accessibility and TF binding for regulatory variants".to_string(),
            weights: ModalityWeights::regulatory_variant(),
        },
        HealthScorePreset {
            name: "structural_impact".to_string(),
            description: "Increased weight on contact map changes for structural impact assessment".to_string(),
            weights: ModalityWeights::structural_impact(),
        },
    ]
}

// Sigmoid function
fn sigmoid(x: f64) -> f64 {
    1.0 / (1.0 + (-x).exp())
}

// Simple timestamp generator (without chrono dependency)
fn chrono_now() -> String {
    use std::time::{SystemTime, UNIX_EPOCH};
    let duration = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default();
    format!("{}", duration.as_secs())
}
