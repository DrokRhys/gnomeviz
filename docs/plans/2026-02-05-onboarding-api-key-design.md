# Onboarding + API Key (Keychain) Design

## Goal
Provide a first-run onboarding that forces users to enter and verify an AlphaGenome API key, while allowing demo mode. Persist the key securely in the system keychain and allow re‑verification and editing in Settings.

## User Experience

### First Run
- Detect missing API key.
- Show a blocking onboarding screen with two actions:
  - Primary: **Enter API key**
  - Secondary: **Use demo mode** (clearly labeled as fake data).
- After entering the key, the app runs **Verify API**.
  - Success: continue to “Import data” step.
  - Failure: show a clear error and keep the user on the API step.

### Subsequent Runs
- If a key exists in keychain: skip onboarding and open the main app.
- If keychain is locked or missing: show the API step again.

### Settings
- Section: **API Key**
  - Masked input
  - **Replace key** action
  - **Verify** action with status badge (Connected / Not connected)

## Data & Storage
- Store key in the OS keychain using Secret Service (Linux).
- Key entry name: `com.gnomeviz.app/alphagenome`.
- No plaintext file storage.

## Backend (Rust)
New Tauri commands:
- `get_api_key` → return bool/metadata (and optionally masked value)
- `set_api_key` → store in keychain
- `verify_api_key` → calls sidecar `ping` with key
- `clear_api_key` → remove from keychain

## Frontend
- Add onboarding screen (first-run gate).
- Add Settings controls to view/replace/verify API key.
- Store a `demoMode` flag when user chooses demo mode.

## Sidecar Verification
- Use existing `ping` action to test communication.
- If AlphaGenome is unavailable, return clear error.

## Errors
- Missing keychain service
- Invalid API key
- Offline / rate-limited
- Sidecar not running

## Success Criteria
- User understands they need an API key.
- App never looks “real” without a key unless demo mode is explicitly chosen.
- Key is stored securely and can be replaced and verified.
