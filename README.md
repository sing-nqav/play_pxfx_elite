# Pixel World — Open World

A static, offline-friendly top-down pixel-art exploration game built with
Canvas 2D and vanilla JavaScript modules. The active game entry is
`index.html`; the previous 2.5D source and generated assets are retained in the
repository but are no longer the active runtime.

## Run

Serve the repository root over HTTP (ES modules and local assets do not load
reliably from `file://`):

```sh
python3 -m http.server 8000
```

Open <http://localhost:8000/>. The project requires no package installation
or build step and can be published from the repository root with GitHub Pages.

## Controls

- **W A S D / Arrow keys:** walk in eight directions.
- **Shift:** run.
- **E / Space:** interact with nearby people, creatures, resources and exits.
- **Escape:** pause or resume.
- **Touchscreen:** use the directional pad and action button.

## Architecture

The active runtime is isolated in `src/openworld/` and separates `core/`,
`world/`, `entities/`, `player/`, `npc/`, `animals/`, `systems/`, `assets/`
and `ui/`. It uses a two-axis follow camera, deterministic connected regions,
tile collision, viewport culling, cached terrain drawing, local save state and
small-delta updates for low-end devices.

The uploaded `pixel_world_copilot_scaffold.zip` is a source-only reference:
it has no image assets or atlas metadata. Existing project PNGs and their
licenses are preserved. `ASSET_MANIFEST.json` remains the legacy 2.5D
manifest; the active runtime's top-down animation and source mappings are
documented in `assets/openworld_manifest.json`.

## Validation

```sh
npm run check
node tools/validate-assets.mjs
```

The legacy source and assets remain available for provenance and are not
loaded by the active game page. See `TASK_REPORT.md` for the asset audit and
remaining limitations.
