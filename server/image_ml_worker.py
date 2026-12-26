"""
Persistent Python inference worker for SmartVeg image freshness classification.
Loads image_model/SmartVeg_Image_Freshness_Model.keras once at startup and serves predictions over stdin/stdout JSON lines.
Completely independent of ESP32 sensor readings and the Random Forest model.
"""

import base64
import io
import json
import os
import sys
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent
PROJECT_ROOT = BASE_DIR.parent
IMAGE_MODEL_DIR = PROJECT_ROOT / "image_model"
MODEL_PATH = IMAGE_MODEL_DIR / "SmartVeg_Image_Freshness_Model.keras"
LABELS_PATH = IMAGE_MODEL_DIR / "class_labels.json"
PREPROC_PATH = IMAGE_MODEL_DIR / "preprocessing_config.json"

os.environ.setdefault("KERAS_HOME", str(IMAGE_MODEL_DIR / ".keras"))
os.environ.setdefault("TF_ENABLE_ONEDNN_OPTS", "0")


def main() -> None:
    if not MODEL_PATH.exists():
        sys.stdout.write(
            json.dumps(
                {
                    "ready": False,
                    "error": f"Trained image model not found at {MODEL_PATH}. Complete model training first.",
                }
            )
            + "\n"
        )
        sys.stdout.flush()
        return

    try:
        import numpy as np
        from PIL import Image
        import tensorflow as tf

        model = tf.keras.models.load_model(MODEL_PATH)

        class_labels = ["Fresh", "Not Fresh"]
        if LABELS_PATH.exists():
            loaded_labels = json.loads(LABELS_PATH.read_text(encoding="utf-8"))
            if isinstance(loaded_labels, list) and len(loaded_labels) == 2:
                class_labels = [str(x) for x in loaded_labels]

        img_size = 224
        if PREPROC_PATH.exists():
            cfg = json.loads(PREPROC_PATH.read_text(encoding="utf-8"))
            img_size = int(cfg.get("img_size", 224))

        @tf.function(
            input_signature=[tf.TensorSpec(shape=[1, img_size, img_size, 3], dtype=tf.float32)],
            reduce_retracing=True,
        )
        def infer_batch(x):
            return model(x, training=False)

        # Warm up compiled TensorFlow graph at startup so first user prediction is < 100 ms
        _ = infer_batch(tf.zeros([1, img_size, img_size, 3], dtype=tf.float32))

        sys.stdout.write(
            json.dumps(
                {
                    "ready": True,
                    "classes": class_labels,
                    "modelPath": str(MODEL_PATH),
                    "imgSize": img_size,
                }
            )
            + "\n"
        )
        sys.stdout.flush()
    except Exception as exc:
        sys.stdout.write(json.dumps({"ready": False, "error": str(exc)}) + "\n")
        sys.stdout.flush()
        sys.exit(1)

    for raw_line in sys.stdin:
        line = raw_line.strip()
        if not line:
            continue
        req_id = None
        try:
            payload = json.loads(line)
            req_id = payload.get("id")
            b64_data = str(payload.get("imageBase64", ""))
            if "," in b64_data and b64_data.startswith("data:"):
                b64_data = b64_data.split(",", 1)[1]

            raw_bytes = base64.b64decode(b64_data, validate=True)
            img = Image.open(io.BytesIO(raw_bytes)).convert("RGB")
            if img.size != (img_size, img_size):
                img = img.resize((img_size, img_size), Image.Resampling.BILINEAR)
            arr = np.asarray(img, dtype=np.float32)
            arr = tf.keras.applications.mobilenet_v2.preprocess_input(arr)
            batch = np.expand_dims(arr, axis=0)

            preds = infer_batch(tf.convert_to_tensor(batch, dtype=tf.float32)).numpy()[0]
            if len(preds) == 1:
                prob_not_fresh = float(preds[0])
                prob_fresh = 1.0 - prob_not_fresh
                probs = {class_labels[0]: prob_fresh, class_labels[1]: prob_not_fresh}
            else:
                probs = {
                    class_labels[i]: float(preds[i]) for i in range(min(len(class_labels), len(preds)))
                }

            best_label = max(probs, key=probs.get)
            confidence = float(probs[best_label])

            sys.stdout.write(
                json.dumps(
                    {
                        "id": req_id,
                        "ok": True,
                        "prediction": best_label,
                        "confidence": round(confidence, 4),
                        "probabilities": {k: round(v, 4) for k, v in probs.items()},
                    }
                )
                + "\n"
            )
            sys.stdout.flush()
        except Exception as exc:
            sys.stdout.write(
                json.dumps({"id": req_id, "ok": False, "error": f"Invalid image or prediction error: {exc}"})
                + "\n"
            )
            sys.stdout.flush()


if __name__ == "__main__":
    main()
