# India Electoral Atlas

Interactive electoral map of India with three-level drill-down:

1. India State/UT boundaries
2. Lok Sabha constituencies inside a selected State/UT
3. Assembly constituencies inside a selected Lok Sabha constituency

This project intentionally stops at Assembly level.

## What Has Been Implemented

- Zoomable, pannable Leaflet map interface.
- State click interaction that loads only state-specific Lok Sabha constituencies.
- Lok Sabha click interaction that loads Assembly breakup inside that constituency.
- Side-panel synchronized navigation lists for all three levels.
- Breadcrumb and selection state management.
- Dataset preprocessing pipeline from parquet to optimized GeoJSON.
- Provenance manifest documenting source release and lineage notes.

## Technology Stack

- Frontend: HTML, CSS, JavaScript
- Mapping: Leaflet
- Data processing: Python (`pyarrow`, `shapely`)

## Data Sources and Provenance

Primary source package used:

- Repository: https://github.com/yashveeeeeeer/india-geodata
- Electoral release tag: `electoral/constituencies`
- Electoral release published at: `2026-03-08T05:06:22Z`
- States release tag: `admin/states`

Raw files used:

- `data/raw/LGD_States.parquet`
- `data/raw/LGD_Parliament_Constituencies.parquet`
- `data/raw/LGD_Assembly_Constituencies.parquet`

Processed runtime files generated:

- `data/processed/states.geojson`
- `data/processed/parliamentary.geojson`
- `data/processed/assembly.geojson`
- `data/processed/manifest.json`

Current processed counts:

- States/UT: 36
- Lok Sabha constituencies: 543
- Assembly constituencies: 4043

Lineage references:

- ECI reference URL: https://eci.gov.in/
- LGD reference URL: https://lgdirectory.gov.in/

Important caveat and handling:

- ECI-statewise assembly files in the same ecosystem include pre-2014 delimitation caveats.
- This implementation uses LGD release assets for hierarchy consistency.
- Placeholder assembly rows with zero hierarchy keys were filtered during preprocessing.

Authoritative legal boundary note:

- Survey of India remains the authoritative legal reference for political boundaries.

## Project Structure

```
.
|-- index.html
|-- styles.css
|-- app.js
|-- README.md
|-- PROJECT_REPORT.md
|-- requirements.txt
|-- scripts/
|   |-- download_datasets.py
|   `-- build_electoral_datasets.py
`-- data/
    |-- raw/          # local downloads (ignored in git)
    `-- processed/    # runtime geojson + manifest
```

## Quick Run (Using Existing Processed Data)

If `data/processed` already exists, run only the static server:

```bash
d:/Documents/Python Code/.venv/Scripts/python.exe -m http.server 8000
```

Open:

`http://127.0.0.1:8000/`

## Full Rebuild From Scratch

### 1. Create and activate virtual environment (if needed)

```powershell
cd "d:\Documents\Python Code"
python -m venv .venv
.\.venv\Scripts\Activate.ps1
```

### 2. Install dependencies

```powershell
pip install -r requirements.txt
```

### 3. Download raw datasets

```powershell
python scripts/download_datasets.py
```

### 4. Build processed geojson layers

```powershell
python scripts/build_electoral_datasets.py
```

### 5. Serve and open app

```powershell
python -m http.server 8000
```

Open:

`http://127.0.0.1:8000/`

## Interaction Guide

- On load: map shows all States/UTs.
- Click a State/UT: Lok Sabha layer for that state is added.
- Click a Lok Sabha polygon: Assembly layer for that constituency is added.
- Use side-panel lists for alternate navigation.
- Use `Reset India View` to return full map viewport.
- Use `Clear Selection` to remove state/constituency selections.

## Validation Performed

- Editor diagnostics: no syntax/errors in frontend and processing scripts.
- Hierarchy integrity checks after filtering:
  - no parliamentary rows missing state linkage
  - no assembly rows missing state linkage
  - no assembly rows missing parliamentary linkage
- Runtime file serving check completed successfully for app and all processed datasets.

## Limitations

- No polling booth level drill-down in this version.
- No election result overlays in this baseline build.
- Static app (no backend automation for periodic refresh).

## Detailed Project Report

See:

- `PROJECT_REPORT.md`
