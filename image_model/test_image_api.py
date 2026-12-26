"""
Tests the live /api/image-freshness/predict backend endpoint with:
1. Real fresh fruit image (test split)
2. Real not-fresh fruit image (test split)
3. Real fresh vegetable image (test split)
4. Real not-fresh vegetable image (test split)
5. Invalid image uploads
"""

import base64
import csv
import json
import urllib.error
import urllib.request


def main() -> None:
    with urllib.request.urlopen("http://127.0.0.1:3000/api/image-freshness/status") as r:
        print("IMAGE_STATUS:", r.read().decode())

    targets = {}
    with open("image_model/clean_manifest.csv", encoding="utf-8") as f:
        for row in csv.DictReader(f):
            if row["split"] != "test":
                continue
            key = (row["label"], row["produce_group"])
            if key not in targets:
                targets[key] = row
            if len(targets) == 4:
                break

    for (lbl, grp), row in sorted(targets.items()):
        with open(row["path"], "rb") as imgf:
            b64 = "data:image/jpeg;base64," + base64.b64encode(imgf.read()).decode("ascii")
        req = urllib.request.Request(
            "http://127.0.0.1:3000/api/image-freshness/predict",
            data=json.dumps({"imageBase64": b64, "filename": row["folder"]}).encode("utf-8"),
            headers={"Content-Type": "application/json"},
            method="POST",
        )
        with urllib.request.urlopen(req) as resp:
            res = json.loads(resp.read().decode())
            item_name = row["item_name"]
            print(
                f"TEST ({lbl} {grp} / {item_name}): predicted={res['prediction']} confidence={res['confidence']} probs={res['probabilities']}"
            )

    for name, payload in [
        ("invalid_base64", {"imageBase64": "not-valid-base64!!!"}),
        ("missing_image", {}),
    ]:
        req = urllib.request.Request(
            "http://127.0.0.1:3000/api/image-freshness/predict",
            data=json.dumps(payload).encode("utf-8"),
            headers={"Content-Type": "application/json"},
            method="POST",
        )
        try:
            urllib.request.urlopen(req)
            print(f"TEST ({name}): UNEXPECTED_200")
        except urllib.error.HTTPError as e:
            print(f"TEST ({name}): REJECTED HTTP {e.code} -> {e.read().decode()}")


if __name__ == "__main__":
    main()
