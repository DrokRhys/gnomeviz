//! Variant management and VCF import commands

use std::path::PathBuf;
use tauri::State;

use crate::db::{self, DbState};
use crate::models::Variant;
use crate::parsers::vcf;

use super::CommandError;

/// Import variants from a VCF file
#[tauri::command]
pub async fn import_vcf(
    db: State<'_, DbState>,
    project_id: i64,
    file_path: String,
) -> Result<ImportResult, CommandError> {
    let path = PathBuf::from(&file_path);

    if !path.exists() {
        return Err(CommandError::NotFound(format!("File not found: {}", file_path)));
    }

    // Parse VCF file
    let variants = vcf::parse_vcf(&path)?;
    let count = variants.len();

    // Insert into database
    let conn = db.0.lock().unwrap();
    db::variant::insert_batch(&conn, project_id, &variants)?;

    Ok(ImportResult {
        imported_count: count,
        file_path,
    })
}

#[derive(Debug, serde::Serialize)]
pub struct ImportResult {
    pub imported_count: usize,
    pub file_path: String,
}

/// Get variants for a project with pagination
#[tauri::command]
pub fn get_variants(
    db: State<DbState>,
    project_id: i64,
    limit: Option<u32>,
    offset: Option<u32>,
) -> Result<Vec<Variant>, CommandError> {
    let conn = db.0.lock().unwrap();
    let limit = limit.unwrap_or(1000);
    let offset = offset.unwrap_or(0);

    Ok(db::variant::get_by_project(&conn, project_id, limit, offset)?)
}

/// Get a single variant by ID
#[tauri::command]
pub fn get_variant_detail(
    db: State<DbState>,
    variant_id: i64,
) -> Result<Variant, CommandError> {
    let conn = db.0.lock().unwrap();

    let mut stmt = conn
        .prepare(
            "SELECT v.id, v.project_id, v.chromosome, v.position, v.ref, v.alt, v.rs_id, v.quality, v.filter, v.info_json,
                    h.id, h.score, h.category, h.deltas_json, h.preset_used, h.calculated_at
             FROM variants v
             LEFT JOIN health_scores h ON v.id = h.variant_id
             WHERE v.id = ?1",
        )
        .map_err(|e| CommandError::Database(e))?;

    let mut rows = stmt.query(rusqlite::params![variant_id]).map_err(|e| CommandError::Database(e))?;

    if let Some(row) = rows.next().map_err(|e| CommandError::Database(e))? {
        use crate::models::{HealthCategory, HealthScore, ModalityDeltas};

        let health_score = if let Some(hs_id) = row.get::<_, Option<i64>>(10).map_err(|e| CommandError::Database(e))? {
            let deltas_json: String = row.get(13).map_err(|e| CommandError::Database(e))?;
            let deltas: ModalityDeltas = serde_json::from_str(&deltas_json).unwrap_or_default();
            let category_str: String = row.get(12).map_err(|e| CommandError::Database(e))?;
            let category = match category_str.as_str() {
                "Low" => HealthCategory::Low,
                "Moderate" => HealthCategory::Moderate,
                _ => HealthCategory::High,
            };

            Some(HealthScore {
                id: hs_id,
                variant_id: row.get(0).map_err(|e| CommandError::Database(e))?,
                score: row.get(11).map_err(|e| CommandError::Database(e))?,
                category,
                deltas,
                preset_used: row.get(14).map_err(|e| CommandError::Database(e))?,
                calculated_at: row.get(15).map_err(|e| CommandError::Database(e))?,
            })
        } else {
            None
        };

        let info_json: Option<String> = row.get(9).map_err(|e| CommandError::Database(e))?;
        let info = info_json.and_then(|j| serde_json::from_str(&j).ok());

        Ok(Variant {
            id: row.get(0).map_err(|e| CommandError::Database(e))?,
            project_id: row.get(1).map_err(|e| CommandError::Database(e))?,
            chromosome: row.get(2).map_err(|e| CommandError::Database(e))?,
            position: row.get(3).map_err(|e| CommandError::Database(e))?,
            reference: row.get(4).map_err(|e| CommandError::Database(e))?,
            alternate: row.get(5).map_err(|e| CommandError::Database(e))?,
            rs_id: row.get(6).map_err(|e| CommandError::Database(e))?,
            quality: row.get(7).map_err(|e| CommandError::Database(e))?,
            filter: row.get(8).map_err(|e| CommandError::Database(e))?,
            info,
            health_score,
        })
    } else {
        Err(CommandError::NotFound(format!("Variant {} not found", variant_id)))
    }
}

/// Get variants in a genomic region
#[tauri::command]
pub fn get_variants_in_region(
    db: State<DbState>,
    project_id: i64,
    chromosome: String,
    start: u64,
    end: u64,
) -> Result<Vec<Variant>, CommandError> {
    let conn = db.0.lock().unwrap();
    Ok(db::variant::get_in_region(&conn, project_id, &chromosome, start, end)?)
}
