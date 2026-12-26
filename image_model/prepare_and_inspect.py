"""
Fast os.scandir inspection & deduplication of image_model/raw_dataset:
- Checks corrupted images
- Removes exact MD5 duplicates & perceptual dHash near-duplicates
- Builds leak-free stratified train/val/test splits (with balanced sub-category sampling for CPU training)
- Saves image_model/dataset_summary.json and image_model/clean_manifest.csv
"""

from collections import Counter, defaultdict
from concurrent.futures import ThreadPoolExecutor
import csv
import hashlib
import io
import json
import os
from pathlib import Path
import random
import numpy as np
from PIL import Image, ImageOps
from sklearn.model_selection import StratifiedGroupKFold

BASE_DIR = Path(__file__).resolve().parent
RAW_ROOT = BASE_DIR / "raw_dataset" / "Dataset"
MANIFEST_PATH = BASE_DIR / "clean_manifest.csv"
FULL_DEDUP_PATH = BASE_DIR / "dedup_all.csv"
SUMMARY_PATH = BASE_DIR / "dataset_summary.json"

IMAGE_EXTS = {".jpg", ".jpeg", ".png", ".bmp", ".webp"}
MAX_PER_SUBFOLDER_TRAIN = 300
MAX_PER_SUBFOLDER_EVAL = 75
SEED = 42

FRUIT_NAMES = {"apple", "banana", "mango", "orange", "strawberry"}
VEG_NAMES = {
    "bellpepper",
    "bittergroud",
    "bittergourd",
    "capciscum",
    "capsicum",
    "carrot",
    "cucumber",
    "okara",
    "okra",
    "potato",
    "tomato",
}

CANONICAL_ITEM = {
    "apple": "Apple",
    "banana": "Banana",
    "mango": "Mango",
    "orange": "Orange",
    "strawberry": "Strawberry",
    "bellpepper": "Bell Pepper",
    "bittergroud": "Bitter Gourd",
    "bittergourd": "Bitter Gourd",
    "capciscum": "Capsicum",
    "capsicum": "Capsicum",
    "carrot": "Carrot",
    "cucumber": "Cucumber",
    "okara": "Okra",
    "okra": "Okra",
    "potato": "Potato",
    "tomato": "Tomato",
}


def compute_dhash(img: Image.Image, hash_size: int = 8) -> str:
    gray = ImageOps.exif_transpose(img).convert("L").resize(
        (hash_size + 1, hash_size), Image.Resampling.BILINEAR
    )
    arr = np.asarray(gray, dtype=np.uint8)
    diff = arr[:, 1:] > arr[:, :-1]
    bits = "".join("1" if b else "0" for b in diff.flatten())
    return hex(int(bits, 2))[2:].zfill(16)


def parse_folder_metadata(folder: str, parent_group: str) -> tuple[str, str, str]:
    pg = parent_group.lower()
    if folder.lower().startswith("fresh") or pg == "fresh":
        label = "Fresh"
        raw_item = folder[5:] if folder.lower().startswith("fresh") else folder
    elif folder.lower().startswith("rotten") or pg == "rotten":
        label = "Not Fresh"
        raw_item = folder[6:] if folder.lower().startswith("rotten") else folder
    else:
        raise ValueError(f"Unrecognized freshness folder: {parent_group}/{folder}")

    key = raw_item.strip().lower()
    if key in FRUIT_NAMES:
        produce_group = "Fruit"
    elif key in VEG_NAMES:
        produce_group = "Vegetable"
    else:
        produce_group = "Unknown"

    item_name = CANONICAL_ITEM.get(key, raw_item)
    return label, produce_group, item_name


def scan_entries() -> list[tuple[str, str, str]]:
    items = []
    for freshness_entry in sorted(os.scandir(RAW_ROOT), key=lambda e: e.name):
        if not freshness_entry.is_dir():
            continue
        for sub_entry in sorted(os.scandir(freshness_entry.path), key=lambda e: e.name):
            if not sub_entry.is_dir():
                continue
            for file_entry in os.scandir(sub_entry.path):
                if file_entry.is_file() and os.path.splitext(file_entry.name)[1].lower() in IMAGE_EXTS:
                    items.append((file_entry.path, sub_entry.name, freshness_entry.name))
    return items


def process_one(entry: tuple[str, str, str]) -> dict:
    fpath, folder, parent_group = entry
    rel_folder = f"{parent_group}/{folder}"
    try:
        with open(fpath, "rb") as f:
            data = f.read()
        md5 = hashlib.md5(data).hexdigest()
        with Image.open(io.BytesIO(data)) as im:
            im.load()
            dhash = compute_dhash(im)
        label, produce_group, item_name = parse_folder_metadata(folder, parent_group)
        return {
            "ok": True,
            "path": fpath,
            "rel_folder": rel_folder,
            "label": label,
            "produce_group": produce_group,
            "item_name": item_name,
            "folder": folder,
            "md5": md5,
            "dhash": dhash,
        }
    except Exception as exc:
        return {"ok": False, "path": fpath, "rel_folder": rel_folder, "error": str(exc)}


def main() -> None:
    rng = random.Random(SEED)
    all_entries = scan_entries()
    print(f"Found {len(all_entries)} image files under {RAW_ROOT}", flush=True)

    raw_folder_counts = Counter()
    corrupted_files = []
    seen_md5 = set()
    exact_duplicates = 0
    seen_clusters = set()
    near_duplicates_removed = 0
    dedup_records = []

    with ThreadPoolExecutor(max_workers=16) as pool:
        for idx, res in enumerate(pool.map(process_one, all_entries, chunksize=128), start=1):
            raw_folder_counts[res["rel_folder"]] += 1
            if not res["ok"]:
                corrupted_files.append({"path": res["path"], "error": res["error"]})
            else:
                if res["md5"] in seen_md5:
                    exact_duplicates += 1
                else:
                    seen_md5.add(res["md5"])
                    ck = f"{res['label']}:{res['dhash']}"
                    if ck in seen_clusters:
                        near_duplicates_removed += 1
                    else:
                        seen_clusters.add(ck)
                        res["cluster_key"] = ck
                        dedup_records.append(res)

            if idx % 10000 == 0 or idx == len(all_entries):
                print(
                    f"Scanned {idx}/{len(all_entries)} | unique={len(dedup_records)} exact_dup={exact_duplicates} near_dup={near_duplicates_removed} corrupt={len(corrupted_files)}",
                    flush=True,
                )

    # Leak-free stratified group split across all unique deduplicated images
    strat_targets = [f"{r['label']}__{r['item_name']}" for r in dedup_records]
    groups = [r["cluster_key"] for r in dedup_records]
    indices = list(range(len(dedup_records)))

    sgkf_outer = StratifiedGroupKFold(n_splits=5, shuffle=True, random_state=SEED)
    train_idx, holdout_idx = next(sgkf_outer.split(indices, strat_targets, groups))

    holdout_strat = [strat_targets[i] for i in holdout_idx]
    holdout_groups = [groups[i] for i in holdout_idx]
    sgkf_inner = StratifiedGroupKFold(n_splits=2, shuffle=True, random_state=SEED)
    val_rel, test_rel = next(sgkf_inner.split(holdout_idx, holdout_strat, holdout_groups))

    val_idx = [holdout_idx[i] for i in val_rel]
    test_idx = [holdout_idx[i] for i in test_rel]

    split_map = {}
    for i in train_idx:
        split_map[i] = "train"
    for i in val_idx:
        split_map[i] = "val"
    for i in test_idx:
        split_map[i] = "test"

    # Save full deduplicated manifest
    with open(FULL_DEDUP_PATH, "w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(
            f,
            fieldnames=["path", "label", "produce_group", "item_name", "folder", "dhash", "split"],
        )
        writer.writeheader()
        for i, rec in enumerate(dedup_records):
            writer.writerow(
                {
                    "path": rec["path"],
                    "label": rec["label"],
                    "produce_group": rec["produce_group"],
                    "item_name": rec["item_name"],
                    "folder": rec["folder"],
                    "dhash": rec["dhash"],
                    "split": split_map[i],
                }
            )

    # Build sub-category balanced training/eval manifest for clean, unbiased CPU MobileNetV2 training
    bucketed = defaultdict(list)
    for i, rec in enumerate(dedup_records):
        bucketed[(split_map[i], rec["folder"])].append(i)

    balanced_indices = []
    for (sp, _folder), idxs in sorted(bucketed.items()):
        cap = MAX_PER_SUBFOLDER_TRAIN if sp == "train" else MAX_PER_SUBFOLDER_EVAL
        chosen = idxs if len(idxs) <= cap else rng.sample(idxs, cap)
        balanced_indices.extend(chosen)

    rng.shuffle(balanced_indices)

    with open(MANIFEST_PATH, "w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(
            f,
            fieldnames=["path", "label", "produce_group", "item_name", "folder", "dhash", "split"],
        )
        writer.writeheader()
        for i in balanced_indices:
            rec = dedup_records[i]
            writer.writerow(
                {
                    "path": rec["path"],
                    "label": rec["label"],
                    "produce_group": rec["produce_group"],
                    "item_name": rec["item_name"],
                    "folder": rec["folder"],
                    "dhash": rec["dhash"],
                    "split": split_map[i],
                }
            )

    summary = {
        "raw_total_images": len(all_entries),
        "raw_folder_counts": dict(sorted(raw_folder_counts.items())),
        "corrupted_count": len(corrupted_files),
        "exact_duplicates_removed": exact_duplicates,
        "near_duplicates_removed": near_duplicates_removed,
        "clean_unique_images": len(dedup_records),
        "full_dedup_class_counts": dict(Counter(r["label"] for r in dedup_records)),
        "full_dedup_produce_group_counts": dict(Counter(r["produce_group"] for r in dedup_records)),
        "balanced_manifest_total": len(balanced_indices),
        "balanced_class_counts": dict(Counter(dedup_records[i]["label"] for i in balanced_indices)),
        "balanced_produce_group_counts": dict(
            Counter(dedup_records[i]["produce_group"] for i in balanced_indices)
        ),
        "balanced_split_counts": {
            "train": dict(Counter(dedup_records[i]["label"] for i in balanced_indices if split_map[i] == "train")),
            "val": dict(Counter(dedup_records[i]["label"] for i in balanced_indices if split_map[i] == "val")),
            "test": dict(Counter(dedup_records[i]["label"] for i in balanced_indices if split_map[i] == "test")),
        },
        "label_mapping": {
            "Fresh*": "Fresh",
            "Rotten*": "Not Fresh",
        },
        "note_dataset_1": "user2036/fruit-freshness-dataset returned HTTP 403 Forbidden (no Kaggle auth). ulnnproject/food-freshness-dataset contains both Fruits (Apple, Banana, Mango, Orange, Strawberry) and Vegetables (Bell Pepper, Bitter Gourd, Capsicum, Carrot, Cucumber, Okra, Potato, Tomato).",
    }

    SUMMARY_PATH.write_text(json.dumps(summary, indent=2), encoding="utf-8")
    print("Dataset inspection & deduplication COMPLETE.", flush=True)
    print(json.dumps(summary["balanced_split_counts"], indent=2), flush=True)


if __name__ == "__main__":
    main()
