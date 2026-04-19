from __future__ import annotations

from pathlib import Path
from urllib.request import urlopen

ROOT = Path(__file__).resolve().parent.parent
RAW_DIR = ROOT / "data" / "raw"
CHUNK_SIZE = 1024 * 1024

DATASETS = {
    "LGD_States.parquet": "https://github.com/yashveeeeeeer/india-geodata/releases/download/admin/states/LGD_States.parquet",
    "LGD_Parliament_Constituencies.parquet": "https://github.com/yashveeeeeeer/india-geodata/releases/download/electoral/constituencies/LGD_Parliament_Constituencies.parquet",
    "LGD_Assembly_Constituencies.parquet": "https://github.com/yashveeeeeeer/india-geodata/releases/download/electoral/constituencies/LGD_Assembly_Constituencies.parquet",
}


def download_file(url: str, destination: Path) -> None:
    with urlopen(url) as response, destination.open("wb") as output:
        while True:
            chunk = response.read(CHUNK_SIZE)
            if not chunk:
                break
            output.write(chunk)


def main() -> None:
    RAW_DIR.mkdir(parents=True, exist_ok=True)

    for file_name, url in DATASETS.items():
        destination = RAW_DIR / file_name

        if destination.exists() and destination.stat().st_size > 0:
            print(f"[skip] {file_name} already exists")
            continue

        print(f"[download] {file_name}")
        download_file(url, destination)
        print(f"[done] {file_name} ({destination.stat().st_size} bytes)")

    print("All dataset downloads complete.")


if __name__ == "__main__":
    main()
