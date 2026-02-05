//! Python sidecar management commands
//!
//! Handles communication with the Python sidecar process for AlphaGenome API access

use serde::{Deserialize, Serialize};
use std::sync::Mutex;
use tauri::{AppHandle, Manager, State};
use tauri_plugin_shell::{process::CommandChild, ShellExt};

use super::CommandError;
use crate::keychain;

/// State for managing the Python sidecar process
pub struct SidecarState {
    pub process: Mutex<Option<CommandChild>>,
}

impl Default for SidecarState {
    fn default() -> Self {
        Self {
            process: Mutex::new(None),
        }
    }
}

/// Request to send to the sidecar
#[derive(Debug, Serialize, Deserialize)]
pub struct SidecarRequest {
    pub action: String,
    pub payload: serde_json::Value,
}

/// Response from the sidecar
#[derive(Debug, Serialize, Deserialize)]
pub struct SidecarResponse {
    pub success: bool,
    pub data: Option<serde_json::Value>,
    pub error: Option<String>,
}

/// Start the Python sidecar process
#[tauri::command]
pub async fn start_sidecar(
    app: AppHandle,
    api_key: Option<String>,
) -> Result<bool, CommandError> {
    let shell = app.shell();

    // Build arguments
    let mut args = vec![];
    let resolved_key = match api_key {
        Some(key) => Some(key),
        None => keychain::get_api_key().map_err(CommandError::Sidecar)?,
    };
    if let Some(key) = resolved_key {
        args.push("--api-key".to_string());
        args.push(key);
    }

    // Start sidecar
    let sidecar_command = shell
        .sidecar("python_sidecar")
        .map_err(|e| CommandError::Sidecar(e.to_string()))?
        .args(args);

    let (mut rx, child) = sidecar_command
        .spawn()
        .map_err(|e| CommandError::Sidecar(e.to_string()))?;

    // Store the process handle
    let state = app.state::<SidecarState>();
    *state.process.lock().unwrap() = Some(child);

    // Spawn a task to read output (for logging)
    tauri::async_runtime::spawn(async move {
        use tauri_plugin_shell::process::CommandEvent;

        while let Some(event) = rx.recv().await {
            match event {
                CommandEvent::Stdout(line) => {
                    tracing::debug!("Sidecar stdout: {}", String::from_utf8_lossy(&line));
                }
                CommandEvent::Stderr(line) => {
                    tracing::warn!("Sidecar stderr: {}", String::from_utf8_lossy(&line));
                }
                CommandEvent::Terminated(payload) => {
                    tracing::info!("Sidecar terminated with code: {:?}", payload.code);
                    break;
                }
                _ => {}
            }
        }
    });

    Ok(true)
}

/// Stop the Python sidecar process
#[tauri::command]
pub fn stop_sidecar(state: State<SidecarState>) -> Result<bool, CommandError> {
    let mut process = state.process.lock().unwrap();

    if let Some(child) = process.take() {
        child
            .kill()
            .map_err(|e| CommandError::Sidecar(e.to_string()))?;
        Ok(true)
    } else {
        Ok(false)
    }
}

/// Send a request to the sidecar and wait for response
#[tauri::command]
pub async fn send_sidecar_request(
    app: AppHandle,
    request: SidecarRequest,
) -> Result<SidecarResponse, CommandError> {
    let shell = app.shell();

    // For simple request/response, we spawn a new process each time
    // In production, you'd want to use stdin/stdout for a persistent connection
    let request_json = serde_json::to_string(&request)
        .map_err(|e| CommandError::Sidecar(format!("Failed to serialize request: {}", e)))?;

    let mut args: Vec<String> = Vec::new();
    if let Some(key) = keychain::get_api_key().map_err(CommandError::Sidecar)? {
        args.push("--api-key".to_string());
        args.push(key);
    }
    args.push("--request".to_string());
    args.push(request_json);

    let output = shell
        .sidecar("python_sidecar")
        .map_err(|e| CommandError::Sidecar(e.to_string()))?
        .args(args)
        .output()
        .await
        .map_err(|e| CommandError::Sidecar(e.to_string()))?;

    if output.status.success() {
        let response: SidecarResponse = serde_json::from_slice(&output.stdout)
            .map_err(|e| CommandError::Sidecar(format!("Failed to parse response: {}", e)))?;
        Ok(response)
    } else {
        let error = String::from_utf8_lossy(&output.stderr);
        Err(CommandError::Sidecar(format!("Sidecar error: {}", error)))
    }
}
