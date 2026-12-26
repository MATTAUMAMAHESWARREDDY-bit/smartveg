# SmartVeg – An IoT-Based Vegetable Freshness and Spoilage Monitoring System for Closed Containers

SmartVeg is a full-stack IoT and machine learning web application for monitoring vegetable and fruit freshness inside closed containers and refrigerated storage environments. It combines **ESP32 hardware telemetry** (`MQ-135` gas sensor + `DHT22` temperature/humidity sensor), **automatic UDP backend discovery**, a **Node.js backend with Server-Sent Events (SSE)**, **three independent freshness classification pipelines** (Closed-Container Random Forest ML, Refrigerator rule-based thresholds, and MobileNetV2 image-based freshness detection), and a **React + TypeScript + Tailwind CSS dashboard**.

---

## Table of Contents

- [Project Overview](#project-overview)
- [Problem Statement](#problem-statement)
- [Project Objectives](#project-objectives)
- [Key Features](#key-features)
- [Hardware Components](#hardware-components)
- [Software Technologies](#software-technologies)
- [System Architecture](#system-architecture)
- [ESP32 Sensor Integration](#esp32-sensor-integration)
- [UDP Backend Discovery](#udp-backend-discovery)
- [Backend API Communication](#backend-api-communication)
- [Machine Learning Functionality](#machine-learning-functionality)
- [Closed-Container Freshness Prediction](#closed-container-freshness-prediction)
- [Image-Based Freshness Prediction](#image-based-freshness-prediction)
- [Refrigerator Rule-Based Classification](#refrigerator-rule-based-classification)
- [Project Folder Structure](#project-folder-structure)
- [Installation Requirements](#installation-requirements)
- [Frontend Setup](#frontend-setup)
- [Backend Setup](#backend-setup)
- [Python Environment and ML Setup](#python-environment-and-ml-setup)
- [ESP32 Setup and Upload Instructions](#esp32-setup-and-upload-instructions)
- [API Endpoints](#api-endpoints)
- [Configuration and Environment Variables](#configuration-and-environment-variables)
- [Screenshots](#screenshots)
- [Troubleshooting](#troubleshooting)
- [Limitations](#limitations)
- [Future Enhancements](#future-enhancements)
- [Contributors](#contributors)

---

## Project Overview

SmartVeg tracks volatile gas emissions, ambient temperature, and relative humidity inside produce storage environments and presents real-time status, trend charts, alerts, and freshness assessments through a dark forest-green web dashboard.

The platform is built around **three strictly separate classification systems**:

1. **Closed-Container Sensor ML Model:** A `RandomForestClassifier` trained on real closed-container gas, humidity, and temperature readings (`Fresh` vs `Not Fresh`).
2. **Refrigerator Rule-Based Classifier:** Deterministic threshold evaluation across gas (primary), humidity (supporting), and temperature (supporting) (`Fresh`, `Medium`, `Spoiled`, or `Uncertain`).
3. **Image-Based Freshness Classifier:** A pretrained **MobileNetV2** CNN model for visual fruit and vegetable freshness classification from uploaded photos or live camera capture (`Fresh` vs `Not Fresh`).

---

## Problem Statement

Vegetables and fruits spoil rapidly inside closed containers when temperature, humidity, and emitted volatile gases rise without visibility. Conventional visual inspection often catches spoilage too late, leading to avoidable food waste. Existing low-cost monitoring setups frequently suffer from hardcoded backend IP addresses that break whenever Wi-Fi networks change, lack real-time disconnection detection, or rely on unvalidated/static readings.

---

## Project Objectives

- Collect real-time gas (uncalibrated raw ADC), temperature (°C), and relative humidity (%RH) telemetry from an ESP32 node.
- Eliminate hardcoded server IP configuration by implementing automatic UDP backend discovery on the local network.
- Maintain honest connection state using a **4-minute (240 s) inactivity watchdog** based on the last real telemetry timestamp.
- Process readings internally using a **5-reading FIFO rolling window**.
- Provide separate, non-overlapping freshness classification workflows for Closed-Container Mode, Refrigerator Mode, and Image Upload Mode.
- Deliver a responsive, clear 7-page monitoring interface with zero fabricated sensor values.

---

## Key Features

- **7-Page Responsive Workspace** (exact sidebar order):
  1. **Dashboard** — Produce hero banner, SVG freshness ring (`81–100%` Fresh, `21–79%` Medium/Uncertain, `0–19%` Spoiled/Not Fresh), separate condition indicators, telemetry summary, interactive charts, and recent activity.
  2. **Live Monitoring** — Real-time MQ-135 gas, DHT22 temperature, and DHT22 humidity cards with live-updating Recharts area charts and stream status.
  3. **Storage Mode** — Selectable Closed-container / Room Temperature Storage and Refrigerator Storage modes synced with `POST /api/storage-mode`.
  4. **Alerts** — Chronological timeline with filters (`All Events`, `Freshness Changes`, `Gas Thresholds`, `Storage Changes`, `Communication`) generated only from real incoming events.
  5. **Freshness Guide** — Searchable catalog of **25 produce items** (10 fruits + 15 vegetables) with local photography and a detailed freshness/spoilage/storage modal.
  6. **Freshness Prediction** — Image upload and direct camera capture (`Take Direct Photo`) backed by MobileNetV2 inference, plus a separate sensor rule-based assessment summary.
  7. **Device Management** — Hardware identification, connection status, sensor details, last communication timestamp, manual configuration, and API troubleshooting (always last in sidebar).
- **Automatic UDP Discovery** — ESP32 broadcasts `SMARTVEG_DISCOVER` on UDP port `4210` and auto-discovers the backend server IP and port.
- **Real-Time SSE Streaming** — `/api/sensor-stream` pushes `state`, `device-status`, and live sensor frames without polling.
- **Persistent JSON History** — Real readings are persisted to `closed_container_history.json` and `refrigerator_history.json` (never seeded with dummy data).
- **Persistent Python ML Workers** — Both `.pkl` and `.keras` models load once at backend startup and serve fast stdin/stdout JSON-lines inference.

---

## Hardware Components

| Component | Purpose | ESP32 Pin |
|---|---|---|
| **ESP32 Development Board** | Microcontroller, Wi-Fi connectivity, UDP discovery, HTTP POST telemetry | — |
| **MQ-135 Gas Sensor** | Volatile gas index measured as uncalibrated raw ADC (`0–4095`) | `GPIO 34` (`AOUT`) |
| **DHT22 Sensor** | Digital temperature (°C) and relative humidity (%RH) | `GPIO 4` |

> **Note:** SmartVeg intentionally reports MQ-135 readings as **uncalibrated raw ADC values** and does not convert them to `ppm` without sensor calibration.

---

## Software Technologies

| Layer | Technologies |
|---|---|
| **Frontend** | React 18, TypeScript 5.7, Vite 6.2, Tailwind CSS v4, Lucide React, Recharts |
| **Backend** | Node.js (built-in `node:http`, `node:dgram`, `node:child_process`, `node:fs`), Server-Sent Events (SSE) |
| **Closed-Container ML** | Python, scikit-learn (`RandomForestClassifier`), pandas, joblib |
| **Image Freshness ML** | Python, TensorFlow / Keras (`MobileNetV2` transfer learning), NumPy, Pillow |
| **Firmware** | Arduino C++ (`WiFi.h`, `WiFiUdp.h`, `HTTPClient.h`, `DHT.h`) |
| **Deployment** | Docker (`Dockerfile`), Render (`render.yaml`), Firebase Hosting (`firebase.json` — static UI only) |

---

## System Architecture

```mermaid
flowchart LR
    ESP32["ESP32 + MQ-135 (GPIO 34) + DHT22 (GPIO 4)"]
    UDP["UDP Discovery Listener (Port 4210)"]
    API["Node.js Backend (Port 3000)"]
    RF["Random Forest Worker (ml_worker.py)"]
    Rule["Refrigerator Classifier (refrigeratorClassifier.js)"]
    ImgML["MobileNetV2 Worker (image_ml_worker.py)"]
    Hist["JSON History Files"]
    SSE["SSE Stream (/api/sensor-stream)"]
    UI["React + TypeScript Dashboard"]

    ESP32 -- "UDP Broadcast: SMARTVEG_DISCOVER" --> UDP
    UDP -- "JSON: {name, ip, port}" --> ESP32
    ESP32 -- "HTTP POST (every 120s)" --> API
    API --> RF
    API --> Rule
    API --> Hist
    API --> SSE
    SSE --> UI
    UI -- "POST /api/image-freshness/predict" --> API
    API --> ImgML
```

---

## ESP32 Sensor Integration

The firmware is located at `esp32/smartveg_esp32/smartveg_esp32.ino`.

- **Device ID:** `SmartVeg_ESP32`
- **Gas Sensor Pin:** `MQ135_PIN` = `GPIO 34` (`analogRead(34)`)
- **Climate Sensor Pin:** `DHT_PIN` = `GPIO 4` (`DHT22`)
- **Transmission Interval:** `120000 ms` (2 minutes); first reading is sent immediately after backend discovery.
- **Connection Recovery:** Automatically reconnects Wi-Fi if disconnected and re-runs UDP discovery if HTTP transmission fails.
- **JSON Payload Format:**

```json
{
  "device_id": "SmartVeg_ESP32",
  "gas": 185,
  "temperature": 29.5,
  "humidity": 68.2
}
```

---

## UDP Backend Discovery

To handle dynamic LAN IP addresses across Wi-Fi networks and mobile hotspots:

1. The Node.js backend binds a UDP IPv4 socket on port **`4210`**.
2. On startup (and every **5 seconds** if not found), the ESP32 broadcasts the exact string `SMARTVEG_DISCOVER` to both the calculated subnet broadcast address and `255.255.255.255:4210`.
3. The backend selects the local IPv4 interface matching the ESP32's subnet and responds with:

```json
{
  "name": "SMARTVEG_SERVER",
  "ip": "<DISCOVERED_SERVER_IP>",
  "port": 3000
}
```

4. The ESP32 validates `name === "SMARTVEG_SERVER"`, parses `ip` and `port`, and constructs the HTTP POST target URL dynamically.

---

## Backend API Communication

- The Node.js server (`server/index.js`) listens on `http://localhost:3000` (configurable via `PORT`).
- It serves both the REST/SSE APIs under `/api/*` and the compiled production React bundle from `dist/`.
- **Connection Watchdog:** A device is marked `connected` **only** when a valid reading was received within the last **4 minutes (`240000 ms`)**. Otherwise, the backend broadcasts `event: device-status` and `event: state` over SSE with `status: "disconnected"`, and the frontend clears stale live readings.
- **FIFO Processing:** Both backend and frontend maintain a 5-reading FIFO window internally for rolling averages.

---

## Machine Learning Functionality

Both Python models are loaded **once** at server startup by persistent worker processes managed by `server/index.js`. No retraining occurs on incoming requests.

| Worker | Model Artifact | Input | Output |
|---|---|---|---|
| `server/ml_worker.py` | `server/SmartVeg_Closed_Container_Model.pkl` | `GAS`, `HUMIDITY`, `TEMPERATURE` | `Fresh` / `Not Fresh` + class probabilities |
| `server/image_ml_worker.py` | `image_model/SmartVeg_Image_Freshness_Model.keras` | `224×224` RGB image (`mobilenet_v2.preprocess_input`) | `Fresh` / `Not Fresh` + confidence + probabilities |

---

## Closed-Container Freshness Prediction

- **Dataset:** `server/Closed_Container_Dataset.csv`
  - **Total rows:** `177` (no missing values)
  - **Original labels:** `fresh`: `51`, `medium`: `35`, `full spoiled`: `91`
  - **Binary mapping:** `Fresh`: `51`, `Not Fresh`: `126` (`medium` + `full spoiled`)
  - **Gas range in dataset:** `144` – `534` raw ADC
- **Training Script:** `server/train_closed_container_model.py`
  - **Algorithm:** `RandomForestClassifier(n_estimators=100, random_state=42)`
  - **Input Feature Order:** `["GAS", "HUMIDITY", "TEMPERATURE"]`
  - **Split:** Stratified 80/20 train/test + 5-fold stratified cross-validation
- **Model File:** `server/SmartVeg_Closed_Container_Model.pkl`

---

## Image-Based Freshness Prediction

This pipeline is completely independent of ESP32 sensor readings and the Random Forest model.

- **Dataset Source:** `ulnnproject/food-freshness-dataset` (contains both fruits and vegetables; `user2036/fruit-freshness-dataset` returned HTTP 403 due to missing Kaggle authentication).
- **Produce Covered:**
  - *Fruits:* Apple, Banana, Mango, Orange, Strawberry
  - *Vegetables:* Bell Pepper, Bitter Gourd, Capsicum, Carrot, Cucumber, Okra, Potato, Tomato
- **Deduplication & Preparation:**
  - Raw images: `71,318`
  - Corrupted images: `0`
  - Exact duplicates removed: `12,071`
  - Near-duplicates removed: `7,061`
  - Clean unique images: `52,186` (`34,822` Fresh, `17,364` Not Fresh)
  - Balanced manifest (`image_model/clean_manifest.csv`): `10,855` images (`5,543` Fresh, `5,312` Not Fresh) — Train `7,544`, Val `1,655`, Test `1,656`
- **Model Architecture & Training:** Pretrained **MobileNetV2**, trained for `6` epochs with data augmentation on training data only and class balancing (`image_model/train_image_model.py`).
- **Evaluation Results** (from `image_model/evaluation_results.json`):
  - Final Training Accuracy: `92.76%`
  - Best Validation Accuracy: `94.56%` (`val_loss: 0.1482`)
  - Test Accuracy: `94.26%` (`testing_loss: 0.1645`)
  - Macro Precision / Recall / F1: `0.9426` / `0.9426` / `0.9426`
  - Confusion Matrix (`[[Fresh], [Not Fresh]]`): `[[794, 48], [47, 767]]`
- **Inference Optimization:** `server/image_ml_worker.py` uses a pre-compiled `@tf.function` (`infer_batch`) with startup warmup for low-latency CPU inference.

---

## Refrigerator Rule-Based Classification

Implemented in `server/refrigeratorClassifier.js` without any ML model or dataset:

| Freshness Level | Gas (Primary, ADC) | Humidity (Supporting, %RH) | Temperature (Supporting, °C) |
|---|---:|---:|---:|
| **Fresh** | `128–224` | `52.3–62.5` | `27.0–32.3` |
| **Medium** | `225–390` | `58.0–70.0` | `27.0–32.5` |
| **Spoiled** | `391–500` | `65.0–80.0` | `27.0–33.0` |

- Gas determines the candidate level (disjoint ranges).
- Both Humidity and Temperature must also match that level's range.
- Out-of-range or conflicting readings return **`Uncertain`**.

---

## Project Folder Structure

```text
smartveg1/
├── esp32/
│   └── smartveg_esp32/
│       └── smartveg_esp32.ino        # ESP32 firmware with UDP discovery
├── image_model/
│   ├── class_labels.json             # ["Fresh", "Not Fresh"]
│   ├── clean_manifest.csv            # Deduplicated train/val/test split manifest
│   ├── confusion_matrix.png          # Evaluation confusion matrix plot
│   ├── dataset_summary.json          # Raw & deduplicated dataset statistics
│   ├── evaluation_results.json       # Training/val/test evaluation metrics
│   ├── inspect_datasets.py           # Dataset inspection utility
│   ├── prepare_and_inspect.py        # Deduplication & manifest generation script
│   ├── preprocessing_config.json     # Image resize & normalization config
│   ├── SmartVeg_Image_Freshness_Model.keras
│   ├── test_image_api.py             # Live image API verification script
│   ├── train_image_model.py          # MobileNetV2 training script
│   └── training_accuracy_loss.png    # Accuracy/loss curves plot
├── public/
│   └── images/
│       ├── hero-produce.jpg          # Dashboard hero banner photography
│       └── produce/                  # 25 local fruit & vegetable images
├── server/
│   ├── Closed_Container_Dataset.csv  # 177 real closed-container records
│   ├── closed_container_history.json # Persisted real closed-container readings
│   ├── image_ml_worker.py            # Persistent MobileNetV2 inference worker
│   ├── index.js                      # HTTP API, SSE, static host, UDP discovery
│   ├── ml_worker.py                  # Persistent Random Forest inference worker
│   ├── refrigeratorClassifier.js     # Rule-based Refrigerator Mode classifier
│   ├── SmartVeg_Closed_Container_Model.pkl
│   ├── test_refrigerator_mode.mjs    # Unit & API tests for Refrigerator Mode
│   └── train_closed_container_model.py
├── src/
│   ├── components/
│   │   ├── FreshnessRing.tsx         # SVG circular freshness indicator
│   │   ├── Layout.tsx                # Fixed sidebar (7 pages) & top status bar
│   │   └── SensorTrendChart.tsx      # GasAreaChart & DualClimateChart (Recharts)
│   ├── constants/
│   │   └── storageModes.ts           # FIFO window size & storage mode specs
│   ├── context/
│   │   └── SmartVegContext.tsx       # Shared SSE, FIFO, alerts & mode state
│   ├── data/
│   │   └── freshnessGuideData.ts     # 25 produce guide entries
│   ├── pages/
│   │   ├── AlertsPage.tsx
│   │   ├── DashboardPage.tsx
│   │   ├── DeviceManagementPage.tsx
│   │   ├── FreshnessGuidePage.tsx
│   │   ├── FreshnessPredictionPage.tsx
│   │   ├── LiveMonitoringPage.tsx
│   │   └── StorageModePage.tsx
│   ├── types/
│   │   └── smartveg.ts               # Shared TypeScript interfaces
│   ├── utils/
│   │   └── fifoProcessor.ts          # Payload validation, FIFO & percentage mapping
│   ├── App.tsx
│   ├── index.css
│   └── main.tsx
├── .dockerignore
├── .firebaserc
├── Dockerfile
├── firebase.json
├── index.html
├── package.json
├── render.yaml
├── requirements.txt
├── tsconfig.json
└── vite.config.ts
```

---

## Installation Requirements

- **Node.js** `>= 18` (Docker image uses `node:22-bookworm-slim`)
- **npm** (bundled with Node.js)
- **Python** `3.10+` with packages from `requirements.txt`
- **Arduino IDE** with ESP32 board support and `DHT sensor library` (for flashing hardware)

---

## Frontend Setup

```bash
# Install Node dependencies
npm install

# Run development server (proxies /api to http://localhost:3000)
npm run dev

# Build production bundle into dist/
npm run build

# Preview production build
npm run preview
```

---

## Backend Setup

```bash
# Build frontend first if serving production UI from Node.js
npm run build

# Start backend server (HTTP on port 3000 + UDP discovery on port 4210)
npm run server
```

Once running, the application is accessible at `http://localhost:3000`.

---

## Python Environment and ML Setup

Install the required Python packages:

```bash
pip install -r requirements.txt
```

Optional verification commands:

```bash
# Run Refrigerator Mode unit tests (plus live API tests when server is running)
node server/test_refrigerator_mode.mjs

# Test live image freshness API (requires server running on port 3000)
python image_model/test_image_api.py
```

---

## ESP32 Setup and Upload Instructions

1. Open `esp32/smartveg_esp32/smartveg_esp32.ino` in **Arduino IDE**.
2. Install the required board package and library:
   - **Boards Manager:** `esp32` by Espressif Systems
   - **Library Manager:** `DHT sensor library` by Adafruit (and its dependency `Adafruit Unified Sensor`)
3. Set your Wi-Fi credentials by copying the example header (do not commit `secrets.h`):
   ```bash
   cp esp32/smartveg_esp32/secrets.h.example esp32/smartveg_esp32/secrets.h
   ```
   Then edit `esp32/smartveg_esp32/secrets.h`:
   ```cpp
   #define WIFI_SSID "<YOUR_WIFI_SSID>"
   #define WIFI_PASSWORD "<YOUR_WIFI_PASSWORD>"
   ```
4. Verify wiring using the pinout table below:

   | Sensor | Sensor Pin | ESP32 Pin | Notes |
   |---|---|---|---|
   | **MQ-135** | `AOUT` (AO) | `GPIO 34` | Analog output only (do not use `DO`) |
   | **MQ-135** | `VCC` | `5V` (`VIN`) | Recommended for stable heater operation |
   | **MQ-135** | `GND` | `GND` | Common ground with ESP32 |
   | **DHT22** | `DATA` | `GPIO 4` | Digital temperature & humidity |
   | **DHT22** | `VCC` | `3.3V` / `5V` | Check module voltage label |
   | **DHT22** | `GND` | `GND` | Common ground with ESP32 |
5. Select your ESP32 board and COM port, then click **Upload**.
6. Open **Serial Monitor** at **`115200` baud** and ensure the SmartVeg backend is running on the same Wi-Fi network.

Expected Serial Monitor flow:

```text
Connecting to Wi-Fi...
Wi-Fi Connected!
ESP32 IP: <ESP32_IP>
Searching for SmartVeg backend...
UDP discovery request sent
Backend discovered: <SERVER_IP>
Backend port: 3000
API URL: http://<SERVER_IP>:3000/api/closed-container/sensor-data
Sending data...
HTTP Response Code: 200
```

---

## API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/health` | Server health, active storage mode, FIFO count, model readiness |
| `GET` | `/api/storage-mode` | Get current active storage mode and classification method |
| `POST` | `/api/storage-mode` | Switch active storage mode (`closed_container` or `refrigerator`) |
| `GET` | `/api/sensor-stream` | Server-Sent Events (SSE) stream (`state`, `device-status`, live records) |
| `POST` | `/api/sensor-data` | Receive ESP32 reading and classify using the active storage mode |
| `POST` | `/api/closed-container/sensor-data` | Force Closed-Container Random Forest classification |
| `GET` | `/api/closed-container/latest-reading` | Latest closed-container reading |
| `GET` | `/api/closed-container/latest-prediction` | Latest closed-container Random Forest prediction |
| `GET` | `/api/closed-container/history` | Closed-container history (supports `?limit=N`) |
| `GET` | `/api/closed-container/device-status` | ESP32 connection status (4-minute timeout) |
| `POST` | `/api/refrigerator/sensor-data` | Force Refrigerator Mode rule-based classification |
| `GET` | `/api/refrigerator/thresholds` | Predefined Refrigerator Mode threshold ranges |
| `GET` | `/api/refrigerator/latest-reading` | Latest refrigerator reading |
| `GET` | `/api/refrigerator/latest-prediction` | Latest refrigerator classification |
| `GET` | `/api/refrigerator/history` | Refrigerator classification history (supports `?limit=N`) |
| `GET` | `/api/refrigerator/device-status` | Refrigerator ESP32 connection status |
| `POST` | `/api/image-freshness/predict` | Run MobileNetV2 prediction on `{ "imageBase64": "..." }` |
| `GET` | `/api/image-freshness/status` | Image model load status and class labels |

---

## Configuration and Environment Variables

| Variable | Default | Purpose |
|---|---|---|
| `PORT` | `3000` | HTTP server port |
| `UDP_DISCOVERY_PORT` | `4210` | UDP discovery listener port |
| `PYTHON_BIN` | `python` | Python executable used to spawn ML workers (`python3` in Docker/Render) |
| `ESP32_DEVICE_IP` | `10.74.243.5` | Informational expected ESP32 IP returned in status payloads |
| `ESP32_TIMEOUT_MS` | `240000` | Milliseconds without readings before status flips to `disconnected` (4 min) |
| `HISTORY_DIR` | `server/` | Directory for persisting JSON history files |
| `KERAS_HOME` | `image_model/.keras` | Cache directory for Keras weights/config |

No API key or auth token is currently required for the local REST/SSE endpoints.

---

## Screenshots

> Add your screenshots to `docs/screenshots/` and update the links below.

- **Dashboard:** `![SmartVeg Dashboard](docs/screenshots/dashboard.png)` *(placeholder)*
- **Live Monitoring:** `![Live Monitoring](docs/screenshots/live-monitoring.png)` *(placeholder)*
- **Storage Mode:** `![Storage Mode](docs/screenshots/storage-mode.png)` *(placeholder)*
- **Freshness Guide:** `![Freshness Guide](docs/screenshots/freshness-guide.png)` *(placeholder)*
- **Freshness Prediction:** `![Freshness Prediction](docs/screenshots/freshness-prediction.png)` *(placeholder)*
- **Device Management:** `![Device Management](docs/screenshots/device-management.png)` *(placeholder)*

---

## Troubleshooting

- **Gas reading shows `0`:** Check that the MQ-135 **`AOUT`** pin (not `DO`) is firmly connected to **GPIO 34**, verify stable `5V` power and common `GND`, and inspect `Gas ADC:` in Serial Monitor.
- **ESP32 cannot discover backend (`Backend not found`):** Ensure the PC and ESP32 are on the same Wi-Fi subnet, confirm the backend logged `SmartVeg UDP discovery listener running on port 4210`, and allow UDP port `4210` / TCP port `3000` through Windows Firewall.
- **HTTP Response Code `-1`:** Usually indicates firewall blocking TCP port `3000` or the PC IP changed; restart the backend and verify UDP rediscovery picks up the new IP.
- **Dashboard stays `Connected` for up to 4 minutes after unplugging ESP32:** Expected behavior — the disconnect watchdog waits `240 s` (twice the `120 s` interval) before switching to `Disconnected` and clearing live values.
- **Firebase Hosting link shows no live data:** `firebase.json` hosts only the static `dist/` frontend without the Node.js server or Python ML workers. For full cloud operation, deploy the Docker setup (`Dockerfile` + `render.yaml`).

---

## Limitations

- The ESP32 sketch currently targets `/api/closed-container/sensor-data`, which forces Closed-Container Random Forest classification even if the UI is switched to Refrigerator Mode. To allow dynamic mode switching from the UI, change `API_PATH` in `smartveg_esp32.ino` to `/api/sensor-data`.
- `src/constants/storageModes.ts` displays generic cold-storage guidelines (`2–8 °C`, `80–95 %RH`) for Refrigerator Mode, whereas the backend rule-based classifier in `server/refrigeratorClassifier.js` evaluates against the empirical thresholds (`27.0–33.0 °C`, `52.3–80.0 %RH`).
- MQ-135 output is uncalibrated raw ADC (`0–4095`), not `ppm`.
- The backend accepts `gas: 0` in `validateReading` (`0 <= gas <= 4095`), so a loose MQ-135 wire can pass through as `Fresh`.
- JSON file persistence is designed for single-instance local/demo usage, not high-concurrency production storage.
- No authentication/API key protects `/api/*` endpoints.

---

## Future Enhancements

- Add API key authentication and HTTPS/TLS for cloud ESP32 ingestion.
- Reject or flag `gas <= 0` readings as MQ-135 sensor fault alerts.
- Migrate JSON history files to a structured database (e.g., SQLite or PostgreSQL).
- Align Refrigerator Mode temperature/humidity reference ranges between `src/constants/storageModes.ts` and `server/refrigeratorClassifier.js`.
- Switch ESP32 `API_PATH` to `/api/sensor-data` so UI storage mode changes automatically route incoming hardware readings.
- Expand the image dataset with additional produce categories and lighting variations.
- Add produce-specific spoilage prediction models and calibrated gas sensors.

---

## Contributors

- **SmartVeg Project Team** — Hardware integration, ML modeling, backend APIs, and web dashboard development.
