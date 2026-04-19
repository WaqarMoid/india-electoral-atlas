# Project Report: India Electoral Atlas

## 1. Project Summary

This project implements an interactive electoral map of India with a strict three-level navigation model:

1. India state/UT boundaries
2. Lok Sabha constituencies inside a selected state/UT
3. Assembly constituencies inside a selected Lok Sabha constituency

The interface supports map-based clicks plus synchronized list-based navigation in a side panel.

## 2. Goals and Scope

### Goals implemented

- Build a zoomable interactive map of India.
- Show state-wise Lok Sabha boundaries after selecting a state.
- Show Assembly breakup for a selected Lok Sabha constituency.
- Keep the interaction depth limited to Assembly level.
- Use verifiable, recent public data with clear lineage documentation.

### Explicitly out of scope (current version)

- No polling booth level or ward level drill-down.
- No election result analytics overlay in the current baseline.
- No backend/database service; this is a static client app.

## 3. Data Research and Selection

## 3.1 Candidate sources reviewed

- Election Commission of India (ECI) pages and references.
- Public geospatial consolidation repository: india-geodata.
- ECI-statewise shapefile notes and metadata.

## 3.2 Final datasets used

The app uses LGD-derived release assets from:

- Repository: https://github.com/yashveeeeeeer/india-geodata
- Electoral release tag: electoral/constituencies (published 2026-03-08T05:06:22Z)
- States release tag: admin/states

Files used for preprocessing:

- data/raw/LGD_States.parquet
- data/raw/LGD_Parliament_Constituencies.parquet
- data/raw/LGD_Assembly_Constituencies.parquet

## 3.3 Why this source path was selected

During validation, ECI-statewise assembly files in the same ecosystem include caveats indicating pre-2014 delimitation context for assembly boundaries. To maintain consistent hierarchy and fresher release packaging, the implemented app uses the LGD release assets and records lineage notes in data/processed/manifest.json.

## 4. System Design

## 4.1 Architecture

- Frontend: static HTML/CSS/JavaScript with Leaflet.
- Data layer: preprocessed GeoJSON files generated from parquet.
- Build scripts: Python scripts for downloading and preprocessing.

## 4.2 File structure

- index.html: UI shell and map container.
- styles.css: responsive layout and design system.
- app.js: map initialization, layer management, and drill-down logic.
- scripts/download_datasets.py: fetches raw parquet files.
- scripts/build_electoral_datasets.py: builds simplified web-ready GeoJSON.
- data/processed/*.geojson: runtime map layers.
- data/processed/manifest.json: provenance and feature counts.

## 4.3 Drill-down mechanics

- State layer is always visible as base context.
- On state selection:
  - filter parliamentary features by state_lgd
  - render parliamentary layer dynamically
- On parliamentary selection:
  - filter assembly features by pc_id and selected state_lgd
  - render assembly layer dynamically

This prevents unnecessary rendering of all high-detail layers at once and keeps the UI performant.

## 5. Data Processing Pipeline

The preprocessing script performs:

1. Reads parquet geometry columns (WKB).
2. Converts geometries using Shapely.
3. Simplifies geometries with topology preservation for web rendering.
4. Renames and normalizes key fields.
5. Exports three FeatureCollections:
   - states.geojson
   - parliamentary.geojson
   - assembly.geojson
6. Generates manifest.json with release and lineage details.

### Data quality rule applied

Placeholder assembly rows with zero-valued hierarchy keys were identified and filtered out:

- state_lgd = 0
- pc_id = 0
- ac_no = 0
- blank ac_name

This was required to maintain valid state -> Lok Sabha -> Assembly relationships.

## 6. Validation Performed

Validation checks executed in workspace:

- Static file diagnostics for HTML/CSS/JS/Python scripts: no reported errors.
- Runtime serving checks via local HTTP server: map assets returned successfully.
- Hierarchy integrity checks on processed data:
  - no parliamentary rows with missing state linkage
  - no assembly rows with missing state linkage
  - no assembly rows with missing parliamentary linkage

Final processed counts:

- States/UT: 36
- Lok Sabha constituencies: 543
- Assembly constituencies: 4043

## 7. User Experience Summary

The delivered interface includes:

- Zoom and pan map controls.
- Clear visual highlighting at each selection layer.
- Breadcrumb context: India / State / Lok Sabha.
- List-based alternate navigation synchronized with map clicks.
- Reset and clear-selection actions.

## 8. Limitations and Risks

- Boundary legal authority note: Survey of India remains authoritative for official political map references.
- The app is static and does not yet support automatic periodic refresh from upstream releases.
- Current version focuses on boundary drill-down only; no election outcome analytics layer is included.

## 9. Reproducibility

The project is reproducible with:

1. Python dependencies from requirements.txt
2. scripts/download_datasets.py
3. scripts/build_electoral_datasets.py
4. static server run of the project root

## 10. Future Enhancements

- Constituency search (state, Lok Sabha, assembly).
- Optional election results overlays by year/party.
- Automated update workflow (scheduled fetch + rebuild).
- Optional vector-tile delivery for lower-bandwidth clients.
