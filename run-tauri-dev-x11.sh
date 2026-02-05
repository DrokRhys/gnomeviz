#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
GDK_BACKEND=x11 WEBKIT_DISABLE_COMPOSITING_MODE=1 npm run tauri dev
