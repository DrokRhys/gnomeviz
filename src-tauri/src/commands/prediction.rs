//! Prediction commands for AlphaGenome API integration

use tauri::{AppHandle, State};

use crate::db::DbState;
use crate::models::{GenomicInterval, Prediction};

use super::sidecar::{SidecarRequest, SidecarResponse};
use super::CommandError;

/// Get cached predictions for a variant
#[tauri::command]
pub fn get_predictions(
    db: State<DbState>,
    variant_id: i64,
) -> Result<Vec<Prediction>, CommandError> {
    let conn = db.0.lock().unwrap();

    let mut stmt = conn
        .prepare(
            "SELECT id, variant_id, interval_chromosome, interval_start, interval_end, tissue, outputs_json, created_at
             FROM predictions
             WHERE variant_id = ?1
             ORDER BY created_at DESC",
        )
        .map_err(|e| CommandError::Database(e))?;

    let predictions = stmt
        .query_map(rusqlite::params![variant_id], |row| {
            use crate::models::PredictionOutputs;

            let outputs_json: Option<String> = row.get(6)?;
            let outputs: PredictionOutputs = outputs_json
                .and_then(|j| serde_json::from_str(&j).ok())
                .unwrap_or(PredictionOutputs {
                    rna_seq: None,
                    splicing: None,
                    accessibility: None,
                    tf_binding: None,
                    contact_map: None,
                });

            Ok(Prediction {
                id: row.get(0)?,
                variant_id: row.get(1)?,
                interval: GenomicInterval {
                    chromosome: row.get(2)?,
                    start: row.get(3)?,
                    end: row.get(4)?,
                },
                tissue: row.get(5)?,
                outputs,
                created_at: row.get(7)?,
            })
        })
        .map_err(|e| CommandError::Database(e))?;

    predictions.collect::<Result<Vec<_>, _>>().map_err(|e| CommandError::Database(e))
}

/// Request a new prediction from AlphaGenome API
#[tauri::command]
pub async fn request_prediction(
    app: AppHandle,
    db: State<'_, DbState>,
    variant_id: i64,
    chromosome: String,
    position: u64,
    reference: String,
    alternate: String,
    interval_start: u64,
    interval_end: u64,
    tissue: String,
) -> Result<Prediction, CommandError> {
    // Build the request for the Python sidecar
    let payload = serde_json::json!({
        "variant": {
            "chromosome": chromosome,
            "position": position,
            "ref": reference,
            "alt": alternate,
        },
        "interval": {
            "chromosome": chromosome,
            "start": interval_start,
            "end": interval_end,
        },
        "tissue": tissue,
    });

    let request = SidecarRequest {
        action: "predict_variant".to_string(),
        payload,
    };

    // Send request to sidecar
    let response = super::sidecar::send_sidecar_request(app, request).await?;

    if !response.success {
        return Err(CommandError::Sidecar(
            response.error.unwrap_or_else(|| "Unknown error".to_string()),
        ));
    }

    // Parse the response
    let data = response
        .data
        .ok_or_else(|| CommandError::Sidecar("No data in response".to_string()))?;

    // Store in database
    let conn = db.0.lock().unwrap();

    let outputs_json = serde_json::to_string(&data.get("outputs"))
        .unwrap_or_else(|_| "{}".to_string());

    conn.execute(
        "INSERT INTO predictions (variant_id, interval_chromosome, interval_start, interval_end, tissue, outputs_json)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6)",
        rusqlite::params![variant_id, chromosome, interval_start, interval_end, tissue, outputs_json],
    )
    .map_err(|e| CommandError::Database(e))?;

    let prediction_id = conn.last_insert_rowid();

    // Parse outputs for return
    use crate::models::PredictionOutputs;
    let outputs: PredictionOutputs = data
        .get("outputs")
        .and_then(|o| serde_json::from_value(o.clone()).ok())
        .unwrap_or(PredictionOutputs {
            rna_seq: None,
            splicing: None,
            accessibility: None,
            tf_binding: None,
            contact_map: None,
        });

    Ok(Prediction {
        id: prediction_id,
        variant_id,
        interval: GenomicInterval {
            chromosome,
            start: interval_start,
            end: interval_end,
        },
        tissue,
        outputs,
        created_at: String::new(),
    })
}
