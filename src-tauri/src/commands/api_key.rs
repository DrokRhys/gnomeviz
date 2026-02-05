use tauri::AppHandle;

use super::CommandError;
use crate::keychain;

#[tauri::command]
pub fn get_api_key_present() -> Result<bool, CommandError> {
    Ok(keychain::get_api_key().map_err(CommandError::Sidecar)?.is_some())
}

#[tauri::command]
pub fn set_api_key(key: String) -> Result<bool, CommandError> {
    keychain::set_api_key(&key).map_err(CommandError::Sidecar)?;
    Ok(true)
}

#[tauri::command]
pub fn clear_api_key() -> Result<bool, CommandError> {
    keychain::clear_api_key().map_err(CommandError::Sidecar)?;
    Ok(true)
}

#[tauri::command]
pub async fn verify_api_key(app: AppHandle) -> Result<bool, CommandError> {
    let _key = keychain::get_api_key()
        .map_err(CommandError::Sidecar)?
        .ok_or_else(|| CommandError::Validation("API key missing".into()))?;

    let request = super::sidecar::SidecarRequest {
        action: "ping".to_string(),
        payload: serde_json::json!({}),
    };

    let response = super::sidecar::send_sidecar_request(app, request).await?;
    if response.success {
        Ok(true)
    } else {
        Err(CommandError::Sidecar(
            response.error.unwrap_or("Unknown error".into()),
        ))
    }
}
