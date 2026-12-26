"""
Downloads and inspects the two Kaggle freshness datasets without modifying originals.
"""

from collections import Counter
from pathlib import Path
import os
import json
import kagglehub

IMAGE_EXTS = {".jpg", ".jpeg", ".png", ".bmp", ".webp", ".gif"}


def inspect_tree(root: Path) -> dict:
    folder_counts = Counter()
    ext_counts = Counter()
    sample_paths = {}

    for p in root.rglob("*"):
        if p.is_file():
            ext = p.suffix.lower()
            if ext in IMAGE_EXTS:
                rel_parent = str(p.parent.relative_to(root))
                folder_counts[rel_parent] += 1
                ext_counts[ext] += 1
                if rel_parent not in sample_paths:
                    sample_paths[rel_parent] = p.name

    return {
        "root": str(root),
        "total_images": sum(folder_counts.values()),
        "extensions": dict(ext_counts),
        "folders": dict(sorted(folder_counts.items())),
        "sample_files": dict(sorted(sample_paths.items())),
    }


def main() -> None:
    print("Downloading Dataset 1: user2036/fruit-freshness-dataset ...")
    fruit_path = Path(kagglehub.dataset_download("user2036/fruit-freshness-dataset"))
    print("Fruit dataset path:", fruit_path)

    print("Downloading Dataset 2: ulnnproject/food-freshness-dataset ...")
    veg_path = Path(kagglehub.dataset_download("ulnnproject/food-freshness-dataset"))
    print("Vegetable dataset path:", veg_path)

    summary = {
        "fruit_dataset": inspect_tree(fruit_path),
        "vegetable_dataset": inspect_tree(veg_path),
    }

    out_path = Path(__file__).resolve().parent / "raw_dataset_inspection.json"
    out_path.write_text(json.dumps(summary, indent=2), encoding="utf-8")
    print(json.dumps(summary, indent=2))


if __name__ == "__main__":
    main()
