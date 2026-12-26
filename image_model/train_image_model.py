"""
SmartVeg MobileNetV2 Transfer Learning Training & Evaluation Script
- Uses deduplicated, leak-free train/val/test manifest (image_model/clean_manifest.csv)
- Pre-caches 224x224 uint8 RGB tensors in memory for fast CPU training
- Applies image augmentation ONLY to training data
- Handles class imbalance with balanced class weights
- Saves best model as image_model/SmartVeg_Image_Freshness_Model.keras
- Generates evaluation_results.json, class_labels.json, preprocessing_config.json,
  training_accuracy_loss.png, and confusion_matrix.png
"""

from concurrent.futures import ThreadPoolExecutor
import csv
import json
import os
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent
os.environ.setdefault("KERAS_HOME", str(BASE_DIR / ".keras"))
os.environ.setdefault("TF_ENABLE_ONEDNN_OPTS", "0")

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
from PIL import Image, ImageOps
from sklearn.metrics import (
    classification_report,
    confusion_matrix,
    precision_recall_fscore_support,
)
from sklearn.utils.class_weight import compute_class_weight
import tensorflow as tf

MANIFEST_PATH = BASE_DIR / "clean_manifest.csv"
MODEL_PATH = BASE_DIR / "SmartVeg_Image_Freshness_Model.keras"
LABELS_PATH = BASE_DIR / "class_labels.json"
PREPROC_PATH = BASE_DIR / "preprocessing_config.json"
EVAL_PATH = BASE_DIR / "evaluation_results.json"
CURVES_PATH = BASE_DIR / "training_accuracy_loss.png"
CM_PATH = BASE_DIR / "confusion_matrix.png"

CLASS_LABELS = ["Fresh", "Not Fresh"]
LABEL_TO_INDEX = {"Fresh": 0, "Not Fresh": 1}
IMG_SIZE = 224
BATCH_SIZE = 64
EPOCHS = 6
SEED = 42


def load_manifest_splits():
    splits = {"train": [], "val": [], "test": []}
    with open(MANIFEST_PATH, "r", encoding="utf-8") as f:
        reader = csv.DictReader(f)
        for row in reader:
            splits[row["split"]].append((row["path"], LABEL_TO_INDEX[row["label"]]))
    return splits


def load_one_uint8(item: tuple[str, int]) -> tuple[np.ndarray, int]:
    path, label = item
    with Image.open(path) as im:
        rgb = ImageOps.exif_transpose(im).convert("RGB").resize(
            (IMG_SIZE, IMG_SIZE), Image.Resampling.BILINEAR
        )
        return np.asarray(rgb, dtype=np.uint8), label


def load_split_arrays(items: list[tuple[str, int]], name: str) -> tuple[np.ndarray, np.ndarray]:
    n = len(items)
    x_arr = np.empty((n, IMG_SIZE, IMG_SIZE, 3), dtype=np.uint8)
    y_arr = np.empty((n,), dtype=np.int32)
    with ThreadPoolExecutor(max_workers=16) as pool:
        for idx, (img_u8, lbl) in enumerate(pool.map(load_one_uint8, items, chunksize=64)):
            x_arr[idx] = img_u8
            y_arr[idx] = lbl
    print(f"Loaded {name}: {x_arr.shape}", flush=True)
    return x_arr, y_arr


def build_dataset(x_arr: np.ndarray, y_arr: np.ndarray, is_training: bool, augment_layer):
    ds = tf.data.Dataset.from_tensor_slices((x_arr, y_arr))
    if is_training:
        ds = ds.shuffle(buffer_size=len(y_arr), seed=SEED, reshuffle_each_iteration=True)
    ds = ds.batch(BATCH_SIZE)
    ds = ds.map(
        lambda x, y: (tf.cast(x, tf.float32), y),
        num_parallel_calls=tf.data.AUTOTUNE,
    )
    if is_training:
        ds = ds.map(
            lambda x, y: (augment_layer(x, training=True), y),
            num_parallel_calls=tf.data.AUTOTUNE,
        )
    ds = ds.map(
        lambda x, y: (tf.keras.applications.mobilenet_v2.preprocess_input(x), y),
        num_parallel_calls=tf.data.AUTOTUNE,
    )
    return ds.prefetch(tf.data.AUTOTUNE)


def plot_curves(history_dict: dict) -> None:
    epochs_range = range(1, len(history_dict["accuracy"]) + 1)
    fig, axes = plt.subplots(1, 2, figsize=(12, 4.5))

    axes[0].plot(epochs_range, history_dict["accuracy"], marker="o", label="Training Accuracy")
    axes[0].plot(epochs_range, history_dict["val_accuracy"], marker="s", label="Validation Accuracy")
    axes[0].set_title("Training & Validation Accuracy")
    axes[0].set_xlabel("Epoch")
    axes[0].set_ylabel("Accuracy")
    axes[0].legend()
    axes[0].grid(alpha=0.3)

    axes[1].plot(epochs_range, history_dict["loss"], marker="o", label="Training Loss")
    axes[1].plot(epochs_range, history_dict["val_loss"], marker="s", label="Validation Loss")
    axes[1].set_title("Training & Validation Loss")
    axes[1].set_xlabel("Epoch")
    axes[1].set_ylabel("Loss")
    axes[1].legend()
    axes[1].grid(alpha=0.3)

    fig.tight_layout()
    fig.savefig(CURVES_PATH, dpi=150)
    plt.close(fig)


def plot_confusion_matrix(cm: np.ndarray) -> None:
    fig, ax = plt.subplots(figsize=(5.5, 4.8))
    im = ax.imshow(cm, interpolation="nearest", cmap=plt.cm.Greens)
    ax.figure.colorbar(im, ax=ax)
    ax.set(
        xticks=np.arange(len(CLASS_LABELS)),
        yticks=np.arange(len(CLASS_LABELS)),
        xticklabels=CLASS_LABELS,
        yticklabels=CLASS_LABELS,
        ylabel="Actual Label",
        xlabel="Predicted Label",
        title="Test Set Confusion Matrix",
    )

    thresh = cm.max() / 2.0
    for i in range(cm.shape[0]):
        for j in range(cm.shape[1]):
            ax.text(
                j,
                i,
                format(cm[i, j], "d"),
                ha="center",
                va="center",
                color="white" if cm[i, j] > thresh else "black",
                fontsize=12,
                fontweight="bold",
            )

    fig.tight_layout()
    fig.savefig(CM_PATH, dpi=150)
    plt.close(fig)


def main() -> None:
    tf.keras.utils.set_random_seed(SEED)
    splits = load_manifest_splits()
    print(
        f"Split counts -> train: {len(splits['train'])}, val: {len(splits['val'])}, test: {len(splits['test'])}",
        flush=True,
    )

    x_train, y_train = load_split_arrays(splits["train"], "train")
    x_val, y_val = load_split_arrays(splits["val"], "val")
    x_test, y_test = load_split_arrays(splits["test"], "test")

    weights = compute_class_weight(
        class_weight="balanced", classes=np.array([0, 1]), y=y_train
    )
    class_weight = {0: float(weights[0]), 1: float(weights[1])}
    print(f"Balanced class weights: {class_weight}", flush=True)

    augment_layer = tf.keras.Sequential(
        [
            tf.keras.layers.RandomFlip("horizontal"),
            tf.keras.layers.RandomRotation(0.12),
            tf.keras.layers.RandomZoom(0.12),
            tf.keras.layers.RandomContrast(0.1),
        ],
        name="train_augmentation",
    )

    train_ds = build_dataset(x_train, y_train, is_training=True, augment_layer=augment_layer)
    val_ds = build_dataset(x_val, y_val, is_training=False, augment_layer=augment_layer)
    test_ds = build_dataset(x_test, y_test, is_training=False, augment_layer=augment_layer)

    base_model = tf.keras.applications.MobileNetV2(
        input_shape=(IMG_SIZE, IMG_SIZE, 3),
        include_top=False,
        weights="imagenet",
    )
    base_model.trainable = False

    inputs = tf.keras.Input(shape=(IMG_SIZE, IMG_SIZE, 3))
    x = base_model(inputs, training=False)
    x = tf.keras.layers.GlobalAveragePooling2D()(x)
    x = tf.keras.layers.Dropout(0.3)(x)
    x = tf.keras.layers.Dense(128, activation="relu")(x)
    x = tf.keras.layers.Dropout(0.2)(x)
    outputs = tf.keras.layers.Dense(2, activation="softmax")(x)

    model = tf.keras.Model(inputs, outputs, name="SmartVeg_MobileNetV2_Freshness")
    model.compile(
        optimizer=tf.keras.optimizers.Adam(learning_rate=1e-3),
        loss="sparse_categorical_crossentropy",
        metrics=["accuracy"],
    )

    callbacks = [
        tf.keras.callbacks.EarlyStopping(
            monitor="val_loss", patience=2, restore_best_weights=True, verbose=1
        ),
        tf.keras.callbacks.ModelCheckpoint(
            filepath=str(MODEL_PATH),
            monitor="val_accuracy",
            save_best_only=True,
            verbose=1,
        ),
    ]

    print("Starting MobileNetV2 training (frozen backbone, in-memory uint8 cache)...", flush=True)
    history = model.fit(
        train_ds,
        validation_data=val_ds,
        epochs=EPOCHS,
        class_weight=class_weight,
        callbacks=callbacks,
        verbose=2,
    )

    best_model = tf.keras.models.load_model(MODEL_PATH)

    y_probs = best_model.predict(test_ds, verbose=0)
    y_pred = np.argmax(y_probs, axis=1)

    test_loss, test_acc = best_model.evaluate(test_ds, verbose=0)
    val_loss, val_acc = best_model.evaluate(val_ds, verbose=0)
    prec, rec, f1, _ = precision_recall_fscore_support(
        y_test, y_pred, average="binary", pos_label=0, zero_division=0
    )
    prec_macro, rec_macro, f1_macro, _ = precision_recall_fscore_support(
        y_test, y_pred, average="macro", zero_division=0
    )
    cm = confusion_matrix(y_test, y_pred, labels=[0, 1])
    report_str = classification_report(
        y_test, y_pred, target_names=CLASS_LABELS, digits=4, zero_division=0
    )
    report_dict = classification_report(
        y_test, y_pred, target_names=CLASS_LABELS, output_dict=True, zero_division=0
    )

    history_clean = {k: [float(v) for v in vals] for k, vals in history.history.items()}
    plot_curves(history_clean)
    plot_confusion_matrix(cm)

    LABELS_PATH.write_text(json.dumps(CLASS_LABELS, indent=2), encoding="utf-8")
    PREPROC_PATH.write_text(
        json.dumps(
            {
                "img_size": IMG_SIZE,
                "color_mode": "RGB",
                "resize_method": "bilinear",
                "normalization": "mobilenet_v2.preprocess_input",
                "range": [-1.0, 1.0],
                "class_labels": CLASS_LABELS,
            },
            indent=2,
        ),
        encoding="utf-8",
    )

    final_train_acc = history_clean["accuracy"][-1]
    best_val_acc = max(history_clean["val_accuracy"])
    overfitting_gap = round(final_train_acc - float(test_acc), 4)

    eval_payload = {
        "model_path": str(MODEL_PATH),
        "epochs_completed": len(history_clean["accuracy"]),
        "history": history_clean,
        "final_training_accuracy": round(final_train_acc, 4),
        "best_validation_accuracy": round(best_val_acc, 4),
        "evaluated_validation_accuracy": round(float(val_acc), 4),
        "evaluated_validation_loss": round(float(val_loss), 4),
        "testing_accuracy": round(float(test_acc), 4),
        "testing_loss": round(float(test_loss), 4),
        "precision_fresh": round(float(prec), 4),
        "recall_fresh": round(float(rec), 4),
        "f1_fresh": round(float(f1), 4),
        "precision_macro": round(float(prec_macro), 4),
        "recall_macro": round(float(rec_macro), 4),
        "f1_macro": round(float(f1_macro), 4),
        "overfitting_gap_train_minus_test": overfitting_gap,
        "confusion_matrix_labels": CLASS_LABELS,
        "confusion_matrix": cm.tolist(),
        "classification_report": report_dict,
        "classification_report_text": report_str,
    }
    EVAL_PATH.write_text(json.dumps(eval_payload, indent=2), encoding="utf-8")

    print("Evaluation complete!", flush=True)
    print(f"Testing Accuracy: {test_acc:.4f}", flush=True)
    print("Confusion Matrix:\n", cm, flush=True)
    print("Classification Report:\n", report_str, flush=True)


if __name__ == "__main__":
    main()
