from __future__ import annotations

import json
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Callable

import pyarrow.parquet as pq
from shapely import from_wkb
from shapely.geometry import mapping

ROOT = Path(__file__).resolve().parent.parent
RAW_DIR = ROOT / "data" / "raw"
OUT_DIR = ROOT / "data" / "processed"

# Tuned tolerances balance visual fidelity with browser performance.
SIMPLIFY = {
    "states": 0.005,
    "pc": 0.003,
    "ac": 0.0015,
}


def _round_nested(value: Any, ndigits: int = 6) -> Any:
    if isinstance(value, float):
        return round(value, ndigits)
    if isinstance(value, list):
        return [_round_nested(v, ndigits) for v in value]
    if isinstance(value, tuple):
        return [_round_nested(v, ndigits) for v in value]
    return value


def _clean(value: Any) -> Any:
    if isinstance(value, str):
        return value.strip()
    return value


def _build_feature_collection(
    parquet_path: Path,
    columns: list[str],
    rename: dict[str, str],
    simplify_tolerance: float,
    sort_key: Callable[[dict[str, Any]], Any],
) -> dict[str, Any]:
    table = pq.read_table(parquet_path, columns=columns + ["geometry"])
    rows = table.to_pydict()

    features: list[dict[str, Any]] = []
    row_count = len(rows["geometry"])

    for i in range(row_count):
        geometry_wkb = rows["geometry"][i]
        if geometry_wkb is None:
            continue

        geom = from_wkb(geometry_wkb)
        if simplify_tolerance > 0:
            geom = geom.simplify(simplify_tolerance, preserve_topology=True)
        if geom.is_empty:
            continue

        props = {rename.get(c, c): _clean(rows[c][i]) for c in columns}
        geo = mapping(geom)
        geo["coordinates"] = _round_nested(geo["coordinates"])

        features.append(
            {
                "type": "Feature",
                "properties": props,
                "geometry": geo,
            }
        )

    features.sort(key=lambda item: sort_key(item["properties"]))

    return {
        "type": "FeatureCollection",
        "features": features,
    }


def _write_json(path: Path, payload: dict[str, Any]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("w", encoding="utf-8") as f:
        json.dump(payload, f, separators=(",", ":"), ensure_ascii=True)


def main() -> None:
    states = _build_feature_collection(
        parquet_path=RAW_DIR / "LGD_States.parquet",
        columns=["State_LGD", "STNAME", "STCODE11"],
        rename={
            "State_LGD": "state_lgd",
            "STNAME": "state_name",
            "STCODE11": "state_code",
        },
        simplify_tolerance=SIMPLIFY["states"],
        sort_key=lambda p: p["state_lgd"],
    )

    parliamentary = _build_feature_collection(
        parquet_path=RAW_DIR / "LGD_Parliament_Constituencies.parquet",
        columns=["pc_id", "State_LGD", "st_code", "st_name", "pc_no", "pc_name"],
        rename={
            "pc_id": "pc_id",
            "State_LGD": "state_lgd",
            "st_code": "state_code",
            "st_name": "state_name",
            "pc_no": "pc_no",
            "pc_name": "pc_name",
        },
        simplify_tolerance=SIMPLIFY["pc"],
        sort_key=lambda p: (p["state_lgd"], p["pc_no"]),
    )

    assembly_raw = _build_feature_collection(
        parquet_path=RAW_DIR / "LGD_Assembly_Constituencies.parquet",
        columns=[
            "AC_ID",
            "State_LGD",
            "Dist_LGD",
            "st_code",
            "st_name",
            "dt_code",
            "dist_name",
            "ac_no",
            "ac_name",
            "pc_id",
            "pc_no",
            "pc_name",
        ],
        rename={
            "AC_ID": "ac_id",
            "State_LGD": "state_lgd",
            "Dist_LGD": "district_lgd",
            "st_code": "state_code",
            "st_name": "state_name",
            "dt_code": "district_code",
            "dist_name": "district_name",
            "ac_no": "ac_no",
            "ac_name": "ac_name",
            "pc_id": "pc_id",
            "pc_no": "pc_no",
            "pc_name": "pc_name",
        },
        simplify_tolerance=SIMPLIFY["ac"],
        sort_key=lambda p: (p["state_lgd"], p["pc_id"], p["ac_no"]),
    )

    # Drop placeholder records (state/pc/ac == 0 or blank names) that do not map to valid hierarchies.
    assembly = {
        "type": "FeatureCollection",
        "features": [
            f
            for f in assembly_raw["features"]
            if f["properties"]["state_lgd"]
            and f["properties"]["pc_id"]
            and f["properties"]["ac_no"]
            and f["properties"]["ac_name"]
        ],
    }

    _write_json(OUT_DIR / "states.geojson", states)
    _write_json(OUT_DIR / "parliamentary.geojson", parliamentary)
    _write_json(OUT_DIR / "assembly.geojson", assembly)

    manifest = {
        "generated_at_utc": datetime.now(timezone.utc).isoformat(),
        "source_release": {
            "repository": "https://github.com/yashveeeeeeer/india-geodata",
            "release_tag": "electoral/constituencies",
            "release_published_at": "2026-03-08T05:06:22Z",
        },
        "datasets": {
            "states": {
                "file": "LGD_States.parquet",
                "features": len(states["features"]),
                "source_group": "LGD",
            },
            "parliamentary": {
                "file": "LGD_Parliament_Constituencies.parquet",
                "features": len(parliamentary["features"]),
                "source_group": "LGD",
            },
            "assembly": {
                "file": "LGD_Assembly_Constituencies.parquet",
                "features": len(assembly["features"]),
                "source_group": "LGD",
            },
        },
        "lineage": {
            "eci_source_reference": "https://eci.gov.in/",
            "lgd_reference": "https://lgdirectory.gov.in/",
            "notes": [
                "Primary geometry used in this app comes from LGD assets distributed in india-geodata release files.",
                "ECI statewise files exist in the same repository but include pre-2014 caveats for assembly boundaries.",
                "Assembly records with zero-valued hierarchy keys (state_lgd/pc_id/ac_no) were filtered out as placeholders.",
                "For authoritative legal political boundaries, Survey of India remains the official reference.",
            ],
        },
    }
    _write_json(OUT_DIR / "manifest.json", manifest)

    print("Generated:")
    for rel in [
        "data/processed/states.geojson",
        "data/processed/parliamentary.geojson",
        "data/processed/assembly.geojson",
        "data/processed/manifest.json",
    ]:
        target = ROOT / rel
        print(f"- {rel} ({target.stat().st_size} bytes)")


if __name__ == "__main__":
    main()
