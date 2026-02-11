//! GnomeViz - Visual Gene Editor
//!
//! Desktop application for 3D genome visualization with AI-powered health scores
//! from AlphaGenome API.

pub mod commands;
pub mod db;
pub mod keychain;
pub mod models;
pub mod parsers;

use tauri::Manager;
use tracing_subscriber::{layer::SubscriberExt, util::SubscriberInitExt};

/// Initialize the Tauri application with all plugins and commands
#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    // Initialize logging
    tracing_subscriber::registry()
        .with(
            tracing_subscriber::EnvFilter::try_from_default_env()
                .unwrap_or_else(|_| "gnomeviz=debug,info".into()),
        )
        .with(tracing_subscriber::fmt::layer())
        .init();

    tauri::Builder::default()
        .plugin(tauri_plugin_shell::init())
        .setup(|app| {
            // Initialize database on startup
            let app_handle = app.handle();
            let db_path = app_handle
                .path()
                .app_data_dir()
                .expect("Failed to get app data dir")
                .join("gnomeviz.db");

            std::fs::create_dir_all(db_path.parent().unwrap())?;

            let conn = db::init_database(&db_path)?;
            app.manage(db::DbState(std::sync::Mutex::new(conn)));

            tracing::info!("GnomeViz initialized with database at {:?}", db_path);
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            // Project commands
            commands::project::create_project,
            commands::project::get_projects,
            commands::project::get_project,
            commands::project::delete_project,
            // Variant commands
            commands::variant::import_vcf,
            commands::variant::get_variants,
            commands::variant::get_variant_detail,
            commands::variant::get_variants_in_region,
            // Gene commands
            commands::gene::get_genes,
            commands::gene::get_gene_detail,
            commands::gene::get_genes_in_region,
            // Health score commands
            commands::health::get_health_scores,
            commands::health::calculate_health_score,
            commands::health::get_score_presets,
            // Sidecar commands
            commands::sidecar::start_sidecar,
            commands::sidecar::stop_sidecar,
            commands::sidecar::send_sidecar_request,
            // API key commands
            commands::api_key::get_api_key_present,
            commands::api_key::set_api_key,
            commands::api_key::clear_api_key,
            commands::api_key::verify_api_key,
            // Prediction commands
            commands::prediction::get_predictions,
            commands::prediction::request_prediction,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
