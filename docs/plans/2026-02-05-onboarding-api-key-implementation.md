# Onboarding + API Key (Keychain) Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Add first-run onboarding that forces API key entry + verification, store key securely in OS keychain, and allow verification/editing in Settings.

**Architecture:** Use new Rust Tauri commands for keychain storage + verification via Python sidecar. Frontend onboarding gates access and persists demo mode choice. Settings exposes language and API key controls.

**Tech Stack:** Tauri (Rust), React (TS), i18next, Rust keyring/secret-service.

---

### Task 1: Add Rust keychain dependency

**Files:**
- Modify: `src-tauri/Cargo.toml`

**Step 1: Write failing test**
- Not applicable (no test framework set up).

**Step 2: Run test to verify it fails**
- Skip.

**Step 3: Write minimal implementation**
Add a Linux keychain crate:
```toml
[dependencies]
keyring = "2.3"
```

**Step 4: Run test to verify it passes**
- Build later in Task 8.

**Step 5: Commit**
```bash
git add src-tauri/Cargo.toml
```

---

### Task 2: Add keychain helper module in Rust

**Files:**
- Create: `src-tauri/src/keychain.rs`
- Modify: `src-tauri/src/lib.rs`

**Step 1: Write failing test**
- Not applicable.

**Step 2: Run test to verify it fails**
- Skip.

**Step 3: Write minimal implementation**
`src-tauri/src/keychain.rs`:
```rust
use keyring::Entry;

const SERVICE: &str = "com.gnomeviz.app";
const USER: &str = "alphagenome";

pub fn set_api_key(key: &str) -> Result<(), String> {
    Entry::new(SERVICE, USER)
        .set_password(key)
        .map_err(|e| e.to_string())
}

pub fn get_api_key() -> Result<Option<String>, String> {
    match Entry::new(SERVICE, USER).get_password() {
        Ok(v) => Ok(Some(v)),
        Err(keyring::Error::NoEntry) => Ok(None),
        Err(e) => Err(e.to_string()),
    }
}

pub fn clear_api_key() -> Result<(), String> {
    match Entry::new(SERVICE, USER).delete_password() {
        Ok(_) => Ok(()),
        Err(keyring::Error::NoEntry) => Ok(()),
        Err(e) => Err(e.to_string()),
    }
}
```
In `src-tauri/src/lib.rs` add `pub mod keychain;`.

**Step 4: Run test to verify it passes**
- Build later.

**Step 5: Commit**
```bash
git add src-tauri/src/keychain.rs src-tauri/src/lib.rs
```

---

### Task 3: Add Tauri commands for API key + verification

**Files:**
- Create: `src-tauri/src/commands/api_key.rs`
- Modify: `src-tauri/src/commands/mod.rs`

**Step 1: Write failing test**
- Not applicable.

**Step 2: Run test to verify it fails**
- Skip.

**Step 3: Write minimal implementation**
`src-tauri/src/commands/api_key.rs`:
```rust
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
    let key = keychain::get_api_key().map_err(CommandError::Sidecar)?
        .ok_or_else(|| CommandError::Validation("API key missing".into()))?;

    let request = super::sidecar::SidecarRequest {
        action: "ping".to_string(),
        payload: serde_json::json!({}),
    };

    // pass key via start_sidecar? For now send request with --request
    let response = super::sidecar::send_sidecar_request(app, request).await?;
    if response.success { Ok(true) } else {
        Err(CommandError::Sidecar(response.error.unwrap_or("Unknown error".into())))
    }
}
```
Add module to `commands/mod.rs`: `pub mod api_key;`.

**Step 4: Run test to verify it passes**
- Build later.

**Step 5: Commit**
```bash
git add src-tauri/src/commands/api_key.rs src-tauri/src/commands/mod.rs
```

---

### Task 4: Add API key hooks in frontend

**Files:**
- Modify: `src/hooks/useTauriApi.ts`

**Step 1: Write failing test**
- Not applicable.

**Step 2: Run test to verify it fails**
- Skip.

**Step 3: Write minimal implementation**
Add hooks:
```ts
export function useApiKeyPresent() { ... }
export function useSetApiKey() { ... }
export function useClearApiKey() { ... }
export function useVerifyApiKey() { ... }
```
Each calls `invoke` with `get_api_key_present`, `set_api_key`, `clear_api_key`, `verify_api_key`.

**Step 4: Run test to verify it passes**
- Run `npm run typecheck` later.

**Step 5: Commit**
```bash
git add src/hooks/useTauriApi.ts
```

---

### Task 5: Add First‑Run Onboarding screen

**Files:**
- Create: `src/components/panels/Onboarding.tsx`
- Modify: `src/App.tsx`

**Step 1: Write failing test**
- Not applicable.

**Step 2: Run test to verify it fails**
- Skip.

**Step 3: Write minimal implementation**
- On app start, call `useApiKeyPresent`.
- If no key and not demo mode, render onboarding screen that blocks the main UI.
- Onboarding steps:
  - Step 1: Enter API key
  - Verify (call `useVerifyApiKey`)
  - Step 2: Import data CTA (can just close or go to project flow)
- Demo mode flag stored in localStorage.

**Step 4: Run test to verify it passes**
- `npm run typecheck` later.

**Step 5: Commit**
```bash
git add src/components/panels/Onboarding.tsx src/App.tsx
```

---

### Task 6: Add Settings UI for API key

**Files:**
- Modify: `src/components/panels/Toolbar.tsx`

**Step 1: Write failing test**
- Not applicable.

**Step 2: Run test to verify it fails**
- Skip.

**Step 3: Write minimal implementation**
- Add API Key section under Language.
- Masked input + buttons: Verify, Replace, Clear.
- Status badge (Connected / Not connected).

**Step 4: Run test to verify it passes**
- `npm run typecheck` later.

**Step 5: Commit**
```bash
git add src/components/panels/Toolbar.tsx
```

---

### Task 7: Wire sidecar to use stored API key

**Files:**
- Modify: `src-tauri/src/commands/sidecar.rs`

**Step 1: Write failing test**
- Not applicable.

**Step 2: Run test to verify it fails**
- Skip.

**Step 3: Write minimal implementation**
- When starting sidecar or sending request, inject API key from keychain as `--api-key` if present.
- If no key, keep behavior unchanged.

**Step 4: Run test to verify it passes**
- Build later.

**Step 5: Commit**
```bash
git add src-tauri/src/commands/sidecar.rs
```

---

### Task 8: Verification

**Step 1: Install deps**
Run: `npm install`

**Step 2: Typecheck**
Run: `npm run typecheck`
Expected: PASS

**Step 3: Build Rust**
Run: `cd src-tauri && cargo build`
Expected: PASS

**Step 4: Manual run**
Run: `GDK_BACKEND=x11 WEBKIT_DISABLE_COMPOSITING_MODE=1 npm run tauri dev`
Expected: Onboarding appears, API key required, verify works.

---

Plan complete and saved to `docs/plans/2026-02-05-onboarding-api-key-implementation.md`. Two execution options:

1. Subagent-Driven (this session)
2. Parallel Session (separate)

Which approach?
