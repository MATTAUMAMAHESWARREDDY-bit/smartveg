"""
Persistent Python inference worker for SmartVeg closed-container predictions.
Loads SmartVeg_Closed_Container_Model.pkl once at startup and serves predictions over stdin/stdout JSON lines.
"""

import json
import sys
from pathlib import Path
import joblib
import pandas as pd

BASE_DIR = Path(__file__).resolve().parent
MODEL_PATH = BASE_DIR / "SmartVeg_Closed_Container_Model.pkl"
FEATURE_COLUMNS = ["GAS", "HUMIDITY", "TEMPERATURE"]


def main() -> None:
    try:
        model = joblib.load(MODEL_PATH)
        classes = [str(c) for c in model.classes_]
        sys.stdout.write(json.dumps({"ready": True, "classes": classes, "modelPath": str(MODEL_PATH)}) + "\n")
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
            gas = float(payload["gas"])
            humidity = float(payload["humidity"])
            temperature = float(payload["temperature"])

            # Maintain exact feature order: Gas, Humidity, Temperature
            features_df = pd.DataFrame(
                [[gas, humidity, temperature]],
                columns=FEATURE_COLUMNS,
            )
            prediction = str(model.predict(features_df)[0])
            probs_raw = model.predict_proba(features_df)[0]
            probabilities = {
                str(cls): round(float(prob), 4)
                for cls, prob in zip(model.classes_, probs_raw)
            }

            sys.stdout.write(
                json.dumps(
                    {
                        "id": req_id,
                        "ok": True,
                        "prediction": prediction,
                        "probabilities": probabilities,
                    }
                )
                + "\n"
            )
            sys.stdout.flush()
        except Exception as exc:
            sys.stdout.write(
                json.dumps({"id": req_id, "ok": False, "error": str(exc)}) + "\n"
            )
            sys.stdout.flush()


if __name__ == "__main__":
    main()
