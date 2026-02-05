//! Project management commands

use tauri::State;

use crate::db::{self, DbState};
use crate::models::{Project, ProjectSettings};

use super::CommandError;

/// Create a new project
#[tauri::command]
pub fn create_project(
    db: State<DbState>,
    name: String,
    reference_genome: Option<String>,
) -> Result<Project, CommandError> {
    let conn = db.0.lock().unwrap();
    let reference = reference_genome.unwrap_or_else(|| "GRCh38".to_string());
    let settings = ProjectSettings::default();

    let id = db::project::create(&conn, &name, &reference, &settings)?;

    db::project::get_by_id(&conn, id)?
        .ok_or_else(|| CommandError::NotFound("Project not created".to_string()))
}

/// Get all projects
#[tauri::command]
pub fn get_projects(db: State<DbState>) -> Result<Vec<Project>, CommandError> {
    let conn = db.0.lock().unwrap();
    Ok(db::project::get_all(&conn)?)
}

/// Get a single project by ID
#[tauri::command]
pub fn get_project(db: State<DbState>, id: i64) -> Result<Project, CommandError> {
    let conn = db.0.lock().unwrap();
    db::project::get_by_id(&conn, id)?
        .ok_or_else(|| CommandError::NotFound(format!("Project {} not found", id)))
}

/// Delete a project
#[tauri::command]
pub fn delete_project(db: State<DbState>, id: i64) -> Result<bool, CommandError> {
    let conn = db.0.lock().unwrap();
    Ok(db::project::delete(&conn, id)?)
}
