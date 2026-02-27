# GnomeViz

GnomeViz je desktop aplikace (Tauri + React + Rust + Python sidecar) pro vizualizaci genomických dat ve 3D.

## Stav projektu

Toto je **velmi raná verze (early-stage prototype)**.

- API i datové modely se mohou měnit bez zpětné kompatibility.
- Některé funkce jsou jen částečně implementované.
- Projekt je určen primárně pro experimentování a vývoj.

## Co aktuálně obsahuje

- Tauri desktop shell + React frontend
- základ 3D scény (Three.js přes React Three Fiber)
- onboarding panel (včetně API key flow)
- parsování genomických vstupů na backendu (Rust)
- Python sidecar (výpočty / pomocné služby)

## Rychlé spuštění (vývoj)

Požadavky:

- Node.js 18+
- Rust toolchain
- Python 3.10+
- Tauri v2 runtime požadavky pro váš OS

Příkazy:

```bash
npm install
npm run dev          # web náhled
npm run tauri dev    # desktop aplikace
```

Alternativně pro Linux/X11:

```bash
./run-tauri-dev-x11.sh
```

## Ukázková data

Vzorové soubory najdete v adresáři `test_data/`.

## Licence

Projekt je licencován pod [MIT](./LICENSE).
