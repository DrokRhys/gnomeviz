# GnomeViz

GnomeViz is a desktop application (Tauri + React + Rust + Python sidecar) for 3D genomic data visualization.

## Project Status

This is a **very early version (early-stage prototype)**.

- APIs and data models may change without backward compatibility.
- Some features are only partially implemented.
- The project is currently intended mainly for experimentation and development.

## Current Scope

- Tauri desktop shell + React frontend
- 3D scene foundation (Three.js via React Three Fiber)
- onboarding panel (including API key flow)
- backend parsing for genomic inputs (Rust)
- Python sidecar (computations / helper services)

## Quick Start (Development)

Requirements:

- Node.js 18+
- Rust toolchain
- Python 3.10+
- Tauri v2 runtime requirements for your OS

Commands:

```bash
npm install
npm run dev          # web preview
npm run tauri dev    # desktop app
```

Alternative for Linux/X11:

```bash
./run-tauri-dev-x11.sh
```

## Sample Data

Example files are available in the `test_data/` directory.

## License

This project is licensed under [MIT](./LICENSE).
