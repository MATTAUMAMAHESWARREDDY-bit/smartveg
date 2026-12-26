"""
SmartVeg Closed-Container Freshness Model Training Script
Features (in order): GAS, HUMIDITY, TEMPERATURE
Output Classes: Fresh, Not Fresh
"""

from pathlib import Path
import joblib
import pandas as pd
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import accuracy_score, classification_report, confusion_matrix
from sklearn.model_selection import StratifiedKFold, cross_val_score, train_test_split

BASE_DIR = Path(__file__).resolve().parent
DATASET_PATH = BASE_DIR / "Closed_Container_Dataset.csv"
MODEL_PATH = BASE_DIR / "SmartVeg_Closed_Container_Model.pkl"

FEATURE_COLUMNS = ["GAS", "HUMIDITY", "TEMPERATURE"]


def map_freshness_label(raw_label: str) -> str:
    normalized = str(raw_label).strip().lower()
    if normalized == "fresh":
        return "Fresh"
    return "Not Fresh"


def main() -> None:
    df = pd.read_csv(DATASET_PATH)

    # Preserve original dataset inspection counts
    raw_counts = df["FRESHNESS"].str.strip().str.lower().value_counts().to_dict()
    df["TARGET"] = df["FRESHNESS"].apply(map_freshness_label)
    binary_counts = df["TARGET"].value_counts().to_dict()

    X = df[FEATURE_COLUMNS]
    y = df["TARGET"]

    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.2, random_state=42, stratify=y
    )

    model = RandomForestClassifier(n_estimators=100, random_state=42)
    model.fit(X_train, y_train)

    y_pred = model.predict(X_test)
    test_accuracy = accuracy_score(y_test, y_pred)
    cm = confusion_matrix(y_test, y_pred, labels=["Fresh", "Not Fresh"])
    report = classification_report(y_test, y_pred, digits=4)

    cv = StratifiedKFold(n_splits=5, shuffle=True, random_state=42)
    cv_scores = cross_val_score(
        RandomForestClassifier(n_estimators=100, random_state=42),
        X,
        y,
        cv=cv,
        scoring="accuracy",
    )

    joblib.dump(model, MODEL_PATH)

    print(f"Dataset path: {DATASET_PATH}")
    print(f"Total rows processed: {len(df)}")
    print(f"Original label counts: {raw_counts}")
    print(f"Binary class counts: {binary_counts}")
    print(f"Feature order: {FEATURE_COLUMNS}")
    print(f"Model classes: {list(model.classes_)}")
    print(f"Train/Test split: {len(X_train)}/{len(X_test)} (stratified 80/20)")
    print(f"Test accuracy: {test_accuracy:.4f} ({test_accuracy * 100:.2f}%)")
    print(f"5-Fold CV accuracy: {cv_scores.mean():.4f} +/- {cv_scores.std():.4f}")
    print("Confusion matrix [[Fresh], [Not Fresh]]:")
    print(cm)
    print("Classification report:")
    print(report)
    print(f"Saved trained model to: {MODEL_PATH}")


if __name__ == "__main__":
    main()
