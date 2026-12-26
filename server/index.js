import { spawn } from 'node:child_process';
import dgram from 'node:dgram';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import readline from 'node:readline';
import { fileURLToPath } from 'node:url';
import { classifyRefrigeratorReading, REFRIGERATOR_THRESHOLDS } from './refrigeratorClassifier.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const UDP_DISCOVERY_PORT = Number(process.env.UDP_DISCOVERY_PORT) || 4210;
const UDP_DISCOVERY_MAGIC = 'SMARTVEG_DISCOVER';
const PYTHON_BIN = process.env.PYTHON_BIN || 'python';
const ESP32_DEVICE_IP = process.env.ESP32_DEVICE_IP || '10.74.243.5';
const FIFO_SIZE = 5;
const EXPECTED_INTERVAL_SECONDS = 120; // ESP32 transmits every 2 minutes
const CONNECTION_TIMEOUT_MS = Number(process.env.ESP32_TIMEOUT_MS) || 4 * 60 * 1000; // 4-minute disconnect threshold
const HISTORY_DIR = process.env.HISTORY_DIR || __dirname;
const DIST_DIR = path.join(__dirname, '..', 'dist');
const HISTORY_FILE = path.join(HISTORY_DIR, 'closed_container_history.json');
const REFRIGERATOR_HISTORY_FILE = path.join(HISTORY_DIR, 'refrigerator_history.json');

const STATIC_MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
};

function tryServeStatic(reqPath, res) {
  if (!fs.existsSync(DIST_DIR)) return false;

  const cleanRel = decodeURIComponent(reqPath).replace(/^\/+/, '');
  let targetPath = path.resolve(DIST_DIR, cleanRel || 'index.html');
  if (!targetPath.startsWith(DIST_DIR)) {
    return false;
  }

  if (fs.existsSync(targetPath) && fs.statSync(targetPath).isDirectory()) {
    targetPath = path.join(targetPath, 'index.html');
  }

  if (!fs.existsSync(targetPath) || !fs.statSync(targetPath).isFile()) {
    // SPA fallback for client routes
    if (!path.extname(cleanRel)) {
      targetPath = path.join(DIST_DIR, 'index.html');
    } else {
      return false;
    }
  }

  if (!fs.existsSync(targetPath)) return false;
  const ext = path.extname(targetPath).toLowerCase();
  const contentType = STATIC_MIME_TYPES[ext] || 'application/octet-stream';
  res.writeHead(200, { 'Content-Type': contentType });
  fs.createReadStream(targetPath).pipe(res);
  return true;
}

const fifoWindow = [];
const sseClients = new Set();

let activeStorageMode = 'closed_container'; // 'closed_container' | 'refrigerator'
let closedContainerHistory = [];
let refrigeratorHistory = [];
let disconnectWatchdogTimer = null;
let lastBroadcastConnected = false;

let latestDeviceEvent = {
  deviceId: null,
  sourceIp: null,
  lastCommunication: null,
  totalReadingsReceived: 0,
};
let latestRefrigeratorDeviceEvent = {
  deviceId: null,
  sourceIp: null,
  lastCommunication: null,
  totalReadingsReceived: 0,
};
let latestOverallDeviceEvent = {
  deviceId: null,
  sourceIp: null,
  lastCommunication: null,
  totalReadingsReceived: 0,
};

// Load persisted closed-container history if present (never seeded with fake data)
if (fs.existsSync(HISTORY_FILE)) {
  try {
    const loaded = JSON.parse(fs.readFileSync(HISTORY_FILE, 'utf8'));
    if (Array.isArray(loaded)) {
      closedContainerHistory = loaded;
      if (loaded.length > 0) {
        const last = loaded[loaded.length - 1];
        latestDeviceEvent = {
          deviceId: last.device_id ?? null,
          sourceIp: last.sourceIp ?? null,
          lastCommunication: last.timestamp ?? null,
          totalReadingsReceived: loaded.length,
        };
      }
    }
  } catch {
    closedContainerHistory = [];
  }
}

// Load persisted refrigerator history if present (never seeded with fake data)
if (fs.existsSync(REFRIGERATOR_HISTORY_FILE)) {
  try {
    const loaded = JSON.parse(fs.readFileSync(REFRIGERATOR_HISTORY_FILE, 'utf8'));
    if (Array.isArray(loaded)) {
      refrigeratorHistory = loaded;
      if (loaded.length > 0) {
        const last = loaded[loaded.length - 1];
        latestRefrigeratorDeviceEvent = {
          deviceId: last.device_id ?? null,
          sourceIp: last.sourceIp ?? null,
          lastCommunication: last.timestamp ?? null,
          totalReadingsReceived: loaded.length,
        };
      }
    }
  } catch {
    refrigeratorHistory = [];
  }
}

// Reconstruct latestOverallDeviceEvent from whichever persisted history has the newest real timestamp
{
  const candidates = [latestDeviceEvent, latestRefrigeratorDeviceEvent].filter(
    (e) => e.lastCommunication && !Number.isNaN(Date.parse(e.lastCommunication))
  );
  if (candidates.length > 0) {
    candidates.sort((a, b) => Date.parse(b.lastCommunication) - Date.parse(a.lastCommunication));
    latestOverallDeviceEvent = {
      deviceId: candidates[0].deviceId,
      sourceIp: candidates[0].sourceIp ?? null,
      lastCommunication: candidates[0].lastCommunication,
      totalReadingsReceived:
        latestDeviceEvent.totalReadingsReceived + latestRefrigeratorDeviceEvent.totalReadingsReceived,
    };
  }
}

function persistHistory() {
  try {
    fs.writeFileSync(HISTORY_FILE, JSON.stringify(closedContainerHistory, null, 2), 'utf8');
  } catch (err) {
    console.error('Failed to persist closed-container history:', err.message);
  }
}

function persistRefrigeratorHistory() {
  try {
    fs.writeFileSync(
      REFRIGERATOR_HISTORY_FILE,
      JSON.stringify(refrigeratorHistory, null, 2),
      'utf8'
    );
  } catch (err) {
    console.error('Failed to persist refrigerator history:', err.message);
  }
}

// Persistent Python ML inference worker — loads SmartVeg_Closed_Container_Model.pkl once at startup
class ClosedContainerModelWorker {
  constructor() {
    this.proc = null;
    this.ready = false;
    this.classes = [];
    this.loadError = null;
    this.nextId = 1;
    this.pending = new Map();
    this.readyWaiters = [];
    this.start();
  }

  resolveReadyWaiters() {
    while (this.readyWaiters.length > 0) {
      const waiter = this.readyWaiters.shift();
      waiter();
    }
  }

  waitUntilReady(timeoutMs = 10000) {
    if (this.ready) return Promise.resolve();
    if (this.loadError) return Promise.reject(new Error(this.loadError));
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        reject(new Error(this.loadError || 'Closed-container Random Forest model did not finish loading in time.'));
      }, timeoutMs);
      this.readyWaiters.push(() => {
        clearTimeout(timer);
        if (this.ready) resolve();
        else reject(new Error(this.loadError || 'Model failed to load.'));
      });
    });
  }

  start() {
    const workerPath = path.join(__dirname, 'ml_worker.py');
    this.proc = spawn(PYTHON_BIN, ['-u', workerPath], {
      cwd: __dirname,
      stdio: ['pipe', 'pipe', 'pipe'],
    });

    const rl = readline.createInterface({ input: this.proc.stdout });
    rl.on('line', (line) => {
      if (!line.trim()) return;
      try {
        const msg = JSON.parse(line);
        if (Object.prototype.hasOwnProperty.call(msg, 'ready')) {
          this.ready = Boolean(msg.ready);
          this.classes = Array.isArray(msg.classes) ? msg.classes : [];
          this.loadError = msg.error ?? null;
          this.resolveReadyWaiters();
          if (this.ready) {
            console.log(`Loaded Random Forest model from ${msg.modelPath} (classes: ${this.classes.join(', ')})`);
          } else {
            console.error('Failed to load Random Forest model:', this.loadError);
          }
          return;
        }

        const entry = this.pending.get(msg.id);
        if (entry) {
          this.pending.delete(msg.id);
          if (msg.ok) {
            entry.resolve({
              prediction: msg.prediction,
              probabilities: msg.probabilities,
            });
          } else {
            entry.reject(new Error(msg.error || 'Model prediction failed'));
          }
        }
      } catch (err) {
        console.error('Invalid JSON from ML worker:', err.message);
      }
    });

    this.proc.stderr.on('data', (chunk) => {
      const text = chunk.toString().trim();
      if (text) {
        console.error('[ml_worker stderr]', text);
      }
    });

    this.proc.on('exit', (code) => {
      this.ready = false;
      if (!this.loadError) {
        this.loadError = `ML worker exited with code ${code}`;
      }
      this.resolveReadyWaiters();
      for (const [, entry] of this.pending) {
        entry.reject(new Error(`ML worker exited with code ${code}`));
      }
      this.pending.clear();
    });
  }

  async predict({ gas, humidity, temperature }) {
    if (!this.proc) {
      throw new Error('Closed-container ML worker process is not running.');
    }
    if (!this.ready) {
      await this.waitUntilReady(10000);
    }

    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        if (this.pending.has(id)) {
          this.pending.delete(id);
          reject(new Error('ML inference timed out.'));
        }
      }, 5000);

      this.pending.set(id, {
        resolve: (val) => {
          clearTimeout(timer);
          resolve(val);
        },
        reject: (err) => {
          clearTimeout(timer);
          reject(err);
        },
      });

      this.proc.stdin.write(JSON.stringify({ id, gas, humidity, temperature }) + '\n');
    });
  }
}

const modelWorker = new ClosedContainerModelWorker();

// Persistent Python Image Freshness worker — completely independent of ESP32/Random Forest
class ImageFreshnessModelWorker {
  constructor() {
    this.proc = null;
    this.ready = false;
    this.classes = [];
    this.loadError = null;
    this.nextId = 1;
    this.pending = new Map();
    this.readyWaiters = [];
    this.start();
  }

  resolveReadyWaiters() {
    while (this.readyWaiters.length > 0) {
      const waiter = this.readyWaiters.shift();
      waiter();
    }
  }

  waitUntilReady(timeoutMs = 15000) {
    if (this.ready) return Promise.resolve();
    if (this.loadError) return Promise.reject(new Error(this.loadError));
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        reject(new Error(this.loadError || 'Image freshness model did not finish loading in time.'));
      }, timeoutMs);
      this.readyWaiters.push(() => {
        clearTimeout(timer);
        if (this.ready) resolve();
        else reject(new Error(this.loadError || 'Image freshness model is not loaded.'));
      });
    });
  }

  start() {
    const workerPath = path.join(__dirname, 'image_ml_worker.py');
    this.proc = spawn(PYTHON_BIN, ['-u', workerPath], {
      cwd: __dirname,
      stdio: ['pipe', 'pipe', 'pipe'],
    });

    const rl = readline.createInterface({ input: this.proc.stdout });
    rl.on('line', (line) => {
      if (!line.trim()) return;
      try {
        const msg = JSON.parse(line);
        if (Object.prototype.hasOwnProperty.call(msg, 'ready')) {
          this.ready = Boolean(msg.ready);
          this.classes = Array.isArray(msg.classes) ? msg.classes : [];
          this.loadError = msg.error ?? null;
          this.resolveReadyWaiters();
          if (this.ready) {
            console.log(`Loaded Image Freshness model from ${msg.modelPath}`);
          } else {
            console.warn('Image Freshness model not active yet:', this.loadError);
          }
          return;
        }

        const entry = this.pending.get(msg.id);
        if (entry) {
          this.pending.delete(msg.id);
          if (msg.ok) {
            entry.resolve({
              prediction: msg.prediction,
              confidence: msg.confidence,
              probabilities: msg.probabilities,
            });
          } else {
            entry.reject(new Error(msg.error || 'Image prediction failed'));
          }
        }
      } catch (err) {
        console.error('Invalid JSON from image ML worker:', err.message);
      }
    });

    this.proc.on('exit', (code) => {
      this.ready = false;
      if (!this.loadError) {
        this.loadError = `Image ML worker exited with code ${code}`;
      }
      this.resolveReadyWaiters();
      for (const [, entry] of this.pending) {
        entry.reject(new Error(`Image ML worker exited with code ${code}`));
      }
      this.pending.clear();
    });
  }

  async predict({ imageBase64 }) {
    if (!this.proc) {
      throw new Error('Image ML worker process is not running.');
    }
    if (!this.ready) {
      await this.waitUntilReady(15000);
    }

    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        if (this.pending.has(id)) {
          this.pending.delete(id);
          reject(new Error('Image ML inference timed out.'));
        }
      }, 15000);

      this.pending.set(id, {
        resolve: (val) => {
          clearTimeout(timer);
          resolve(val);
        },
        reject: (err) => {
          clearTimeout(timer);
          reject(err);
        },
      });

      this.proc.stdin.write(JSON.stringify({ id, imageBase64 }) + '\n');
    });
  }
}

const imageModelWorker = new ImageFreshnessModelWorker();

function sendJson(res, statusCode, payload) {
  res.writeHead(statusCode, {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
  });
  res.end(JSON.stringify(payload));
}

function validateReading(body) {
  if (!body || typeof body !== 'object') {
    return { error: 'Request body must be a JSON object.' };
  }

  const deviceId = typeof body.device_id === 'string' ? body.device_id.trim() : '';
  if (!deviceId) {
    return { error: 'Missing required string field: device_id.' };
  }

  if (body.gas === undefined || body.gas === null || body.gas === '') {
    return { error: 'Missing required numeric field: gas.' };
  }
  if (body.humidity === undefined || body.humidity === null || body.humidity === '') {
    return { error: 'Missing required numeric field: humidity.' };
  }
  if (body.temperature === undefined || body.temperature === null || body.temperature === '') {
    return { error: 'Missing required numeric field: temperature.' };
  }

  const gas = Number(body.gas);
  const humidity = Number(body.humidity);
  const temperature = Number(body.temperature);

  if (!Number.isFinite(gas) || gas < 0 || gas > 4095) {
    return { error: 'Invalid gas reading. Expected finite number between 0 and 4095.' };
  }
  if (!Number.isFinite(humidity) || humidity < 0 || humidity > 100) {
    return { error: 'Invalid humidity reading. Expected finite number between 0 and 100.' };
  }
  if (!Number.isFinite(temperature) || temperature < -40 || temperature > 85) {
    return { error: 'Invalid temperature reading. Expected finite number between -40 and 85.' };
  }

  const timestamp =
    typeof body.timestamp === 'string' && !Number.isNaN(Date.parse(body.timestamp))
      ? new Date(body.timestamp).toISOString()
      : new Date().toISOString();

  return {
    reading: {
      device_id: deviceId,
      gas: Math.round(gas * 100) / 100,
      humidity: Math.round(humidity * 10) / 10,
      temperature: Math.round(temperature * 10) / 10,
      timestamp,
    },
  };
}

function computeAverages(window) {
  if (window.length < FIFO_SIZE) {
    return { ready: false, sampleCount: window.length, gas: null, temperature: null, humidity: null };
  }
  const sum = window.reduce(
    (acc, r) => ({
      gas: acc.gas + r.gas,
      temperature: acc.temperature + r.temperature,
      humidity: acc.humidity + r.humidity,
    }),
    { gas: 0, temperature: 0, humidity: 0 }
  );
  return {
    ready: true,
    sampleCount: FIFO_SIZE,
    gas: Math.round((sum.gas / FIFO_SIZE) * 10) / 10,
    temperature: Math.round((sum.temperature / FIFO_SIZE) * 10) / 10,
    humidity: Math.round((sum.humidity / FIFO_SIZE) * 10) / 10,
  };
}

function extractClientIp(req) {
  const raw = req.socket?.remoteAddress ?? '';
  return raw.startsWith('::ffff:') ? raw.slice(7) : raw;
}

function computeConnectionInfo(eventObj) {
  if (!eventObj.lastCommunication) {
    return {
      connected: false,
      status: 'not_connected',
      elapsedMs: null,
    };
  }
  const elapsedMs = Date.now() - Date.parse(eventObj.lastCommunication);
  const isActive = elapsedMs >= 0 && elapsedMs <= CONNECTION_TIMEOUT_MS;
  return {
    connected: isActive,
    status: isActive ? 'connected' : 'disconnected',
    elapsedMs,
  };
}

function getOverallDeviceStatus() {
  const info = computeConnectionInfo(latestOverallDeviceEvent);
  if (!latestOverallDeviceEvent.lastCommunication) {
    return {
      connected: false,
      status: 'not_connected',
      message: 'No ESP32 communication received yet.',
      device_id: null,
      expectedEsp32Ip: ESP32_DEVICE_IP,
      sourceIp: null,
      lastCommunication: null,
      expectedIntervalSeconds: EXPECTED_INTERVAL_SECONDS,
      connectionTimeoutSeconds: Math.round(CONNECTION_TIMEOUT_MS / 1000),
      totalReadingsReceived: 0,
      modelLoaded: modelWorker.ready,
    };
  }

  return {
    connected: info.connected,
    status: info.status,
    message: info.connected
      ? 'ESP32 communication active (reading received within the last 4 minutes).'
      : 'Disconnected: No ESP32 sensor reading received for more than 4 minutes.',
    device_id: latestOverallDeviceEvent.deviceId,
    expectedEsp32Ip: ESP32_DEVICE_IP,
    sourceIp: latestOverallDeviceEvent.sourceIp ?? null,
    lastCommunication: latestOverallDeviceEvent.lastCommunication,
    secondsSinceLastReading: Math.max(0, Math.round((info.elapsedMs ?? 0) / 1000)),
    expectedIntervalSeconds: EXPECTED_INTERVAL_SECONDS,
    connectionTimeoutSeconds: Math.round(CONNECTION_TIMEOUT_MS / 1000),
    totalReadingsReceived: latestOverallDeviceEvent.totalReadingsReceived,
    modelLoaded: modelWorker.ready,
  };
}

function buildStateSnapshot() {
  const latestClosed =
    closedContainerHistory.length > 0
      ? closedContainerHistory[closedContainerHistory.length - 1]
      : null;
  const latestRefrig =
    refrigeratorHistory.length > 0
      ? refrigeratorHistory[refrigeratorHistory.length - 1]
      : null;
  const latestRecord =
    activeStorageMode === 'refrigerator' ? latestRefrig : latestClosed;

  return {
    activeStorageMode,
    expectedEsp32Ip: ESP32_DEVICE_IP,
    expectedIntervalSeconds: EXPECTED_INTERVAL_SECONDS,
    connectionTimeoutSeconds: Math.round(CONNECTION_TIMEOUT_MS / 1000),
    fifoWindow: [...fifoWindow],
    latestRecord,
    deviceStatus: getOverallDeviceStatus(),
  };
}

function broadcastSseFrame(frame) {
  for (const client of sseClients) {
    try {
      if (client.writableEnded || client.destroyed) {
        sseClients.delete(client);
        continue;
      }
      client.write(frame);
    } catch {
      sseClients.delete(client);
    }
  }
}

function broadcastDeviceStatus() {
  const statusPayload = getOverallDeviceStatus();
  lastBroadcastConnected = statusPayload.connected;
  broadcastSseFrame(`event: device-status\ndata: ${JSON.stringify(statusPayload)}\n\n`);
}

function broadcastSseState() {
  broadcastSseFrame(`event: state\ndata: ${JSON.stringify(buildStateSnapshot())}\n\n`);
}

function scheduleDisconnectWatchdog() {
  if (disconnectWatchdogTimer) {
    clearTimeout(disconnectWatchdogTimer);
    disconnectWatchdogTimer = null;
  }
  if (!latestOverallDeviceEvent.lastCommunication) {
    return;
  }
  const elapsedMs = Date.now() - Date.parse(latestOverallDeviceEvent.lastCommunication);
  const remainingMs = CONNECTION_TIMEOUT_MS - elapsedMs;
  if (remainingMs <= 0) {
    if (lastBroadcastConnected) {
      broadcastDeviceStatus();
      broadcastSseState();
    }
    return;
  }
  disconnectWatchdogTimer = setTimeout(() => {
    disconnectWatchdogTimer = null;
    broadcastDeviceStatus();
    broadcastSseState();
  }, remainingMs + 50);
}

scheduleDisconnectWatchdog();

function getDeviceStatus() {
  const overall = getOverallDeviceStatus();
  if (!latestDeviceEvent.lastCommunication && !overall.lastCommunication) {
    return {
      connected: false,
      status: 'not_connected',
      message: 'No ESP32 communication received yet.',
      device_id: null,
      expectedEsp32Ip: ESP32_DEVICE_IP,
      sourceIp: null,
      lastCommunication: null,
      expectedIntervalSeconds: EXPECTED_INTERVAL_SECONDS,
      connectionTimeoutSeconds: Math.round(CONNECTION_TIMEOUT_MS / 1000),
      totalReadingsReceived: 0,
      modelLoaded: modelWorker.ready,
    };
  }

  return {
    connected: overall.connected,
    status: overall.status,
    message: overall.message,
    device_id: latestDeviceEvent.deviceId ?? overall.device_id,
    expectedEsp32Ip: ESP32_DEVICE_IP,
    sourceIp: latestDeviceEvent.sourceIp ?? overall.sourceIp,
    lastCommunication: overall.lastCommunication,
    secondsSinceLastReading: overall.secondsSinceLastReading,
    expectedIntervalSeconds: EXPECTED_INTERVAL_SECONDS,
    connectionTimeoutSeconds: Math.round(CONNECTION_TIMEOUT_MS / 1000),
    totalReadingsReceived: latestDeviceEvent.totalReadingsReceived,
    modelLoaded: modelWorker.ready,
  };
}

function readJsonBody(req, maxBytes = 16384) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > maxBytes) {
        req.destroy();
        reject(new Error('Payload too large.'));
      }
    });
    req.on('end', () => {
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(new Error('Malformed JSON body.'));
      }
    });
    req.on('error', (err) => reject(err));
  });
}

async function handleImagePrediction(req, res) {
  let body;
  try {
    body = await readJsonBody(req, 12 * 1024 * 1024);
  } catch (err) {
    sendJson(res, 400, { ok: false, error: err.message });
    return;
  }

  const imageBase64 = typeof body?.imageBase64 === 'string' ? body.imageBase64.trim() : '';
  if (!imageBase64) {
    sendJson(res, 400, { ok: false, error: 'Missing required field: imageBase64.' });
    return;
  }

  if (!imageModelWorker.ready && imageModelWorker.loadError) {
    sendJson(res, 503, { ok: false, error: imageModelWorker.loadError });
    return;
  }

  try {
    const result = await imageModelWorker.predict({ imageBase64 });
    sendJson(res, 200, {
      ok: true,
      prediction: result.prediction,
      confidence: result.confidence,
      probabilities: result.probabilities,
      model: 'SmartVeg_Image_Freshness_Model.keras',
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Image prediction failed.';
    const isModelUnavailable = msg.includes('not found') || msg.includes('not loaded');
    sendJson(res, isModelUnavailable ? 503 : 400, { ok: false, error: msg });
  }
}

function normalizeStorageMode(rawMode) {
  if (typeof rawMode !== 'string') return null;
  const cleaned = rawMode.trim().toLowerCase();
  if (cleaned === 'refrigerator' || cleaned === 'fridge') {
    return 'refrigerator';
  }
  if (
    cleaned === 'closed_container' ||
    cleaned === 'closed-container' ||
    cleaned === 'room_closed' ||
    cleaned === 'room_temperature'
  ) {
    return 'closed_container';
  }
  return null;
}

function getRefrigeratorDeviceStatus() {
  const overall = getOverallDeviceStatus();
  if (!latestRefrigeratorDeviceEvent.lastCommunication && !overall.lastCommunication) {
    return {
      connected: false,
      status: 'not_connected',
      storageMode: 'refrigerator',
      classificationMethod: 'rule_based',
      message: 'No Refrigerator Mode ESP32 communication received yet.',
      device_id: null,
      expectedEsp32Ip: ESP32_DEVICE_IP,
      sourceIp: null,
      lastCommunication: null,
      expectedIntervalSeconds: EXPECTED_INTERVAL_SECONDS,
      connectionTimeoutSeconds: Math.round(CONNECTION_TIMEOUT_MS / 1000),
      totalReadingsReceived: 0,
    };
  }

  return {
    connected: overall.connected,
    status: overall.status,
    storageMode: 'refrigerator',
    classificationMethod: 'rule_based',
    message: overall.message,
    device_id: latestRefrigeratorDeviceEvent.deviceId ?? overall.device_id,
    expectedEsp32Ip: ESP32_DEVICE_IP,
    sourceIp: latestRefrigeratorDeviceEvent.sourceIp ?? overall.sourceIp,
    lastCommunication: overall.lastCommunication,
    secondsSinceLastReading: overall.secondsSinceLastReading,
    expectedIntervalSeconds: EXPECTED_INTERVAL_SECONDS,
    connectionTimeoutSeconds: Math.round(CONNECTION_TIMEOUT_MS / 1000),
    totalReadingsReceived: latestRefrigeratorDeviceEvent.totalReadingsReceived,
  };
}

async function handleClosedContainerIngest(reading, sourceIp, res) {
  // Automatic Random Forest closed-container classification
  let mlResult = null;
  let mlError = null;
  try {
    mlResult = await modelWorker.predict({
      gas: reading.gas,
      humidity: reading.humidity,
      temperature: reading.temperature,
    });
  } catch (err) {
    mlError = err.message;
  }

  const gasWarning =
    reading.gas === 0
      ? 'MQ-135 returned 0 raw ADC. Verify AOUT wiring on GPIO 34 and 5V sensor power.'
      : null;

  const record = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    storageMode: 'closed_container',
    classificationMethod: 'random_forest_ml',
    device_id: reading.device_id,
    sourceIp,
    gas: reading.gas,
    humidity: reading.humidity,
    temperature: reading.temperature,
    timestamp: reading.timestamp,
    prediction: mlResult ? mlResult.prediction : null,
    probabilities: mlResult ? mlResult.probabilities : null,
    model: 'SmartVeg_Closed_Container_Model.pkl',
    ...(gasWarning ? { gasWarning } : {}),
    ...(mlError ? { predictionError: mlError } : {}),
  };

  closedContainerHistory.push(record);
  persistHistory();

  latestDeviceEvent = {
    deviceId: reading.device_id,
    sourceIp,
    lastCommunication: reading.timestamp,
    totalReadingsReceived: closedContainerHistory.length,
  };

  latestOverallDeviceEvent = {
    deviceId: reading.device_id,
    sourceIp,
    lastCommunication: reading.timestamp,
    totalReadingsReceived: closedContainerHistory.length + refrigeratorHistory.length,
  };

  scheduleDisconnectWatchdog();

  broadcastSseFrame(`data: ${JSON.stringify(record)}\n\n`);
  broadcastDeviceStatus();

  sendJson(res, mlResult ? 200 : 503, {
    ok: Boolean(mlResult),
    storageMode: 'closed_container',
    classificationMethod: 'random_forest_ml',
    reading,
    prediction: record.prediction,
    probabilities: record.probabilities,
    record,
    fifoCount: fifoWindow.length,
    averages: computeAverages(fifoWindow),
    ...(mlError ? { error: mlError } : {}),
  });
}

function handleRefrigeratorIngest(reading, sourceIp, res) {
  const evaluation = classifyRefrigeratorReading({
    gas: reading.gas,
    humidity: reading.humidity,
    temperature: reading.temperature,
  });

  const gasWarning =
    reading.gas === 0
      ? 'MQ-135 returned 0 raw ADC. Verify AOUT wiring on GPIO 34 and 5V sensor power.'
      : null;

  const record = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    storageMode: 'refrigerator',
    classificationMethod: 'rule_based',
    device_id: reading.device_id,
    sourceIp,
    gas: reading.gas,
    humidity: reading.humidity,
    temperature: reading.temperature,
    timestamp: reading.timestamp,
    prediction: evaluation.freshnessLevel,
    freshnessLevel: evaluation.freshnessLevel,
    evaluation,
    ...(gasWarning ? { gasWarning } : {}),
  };

  refrigeratorHistory.push(record);
  persistRefrigeratorHistory();

  latestRefrigeratorDeviceEvent = {
    deviceId: reading.device_id,
    sourceIp,
    lastCommunication: reading.timestamp,
    totalReadingsReceived: refrigeratorHistory.length,
  };

  latestOverallDeviceEvent = {
    deviceId: reading.device_id,
    sourceIp,
    lastCommunication: reading.timestamp,
    totalReadingsReceived: closedContainerHistory.length + refrigeratorHistory.length,
  };

  scheduleDisconnectWatchdog();

  broadcastSseFrame(`data: ${JSON.stringify(record)}\n\n`);
  broadcastDeviceStatus();

  sendJson(res, 200, {
    ok: true,
    storageMode: 'refrigerator',
    classificationMethod: 'rule_based',
    reading,
    prediction: evaluation.freshnessLevel,
    freshnessLevel: evaluation.freshnessLevel,
    evaluation,
    record,
    fifoCount: fifoWindow.length,
    averages: computeAverages(fifoWindow),
  });
}

async function handleSensorIngest(req, res, forcedMode = null) {
  let body;
  try {
    body = await readJsonBody(req);
  } catch (err) {
    sendJson(res, 400, { error: err.message });
    return;
  }

  const { reading, error } = validateReading(body);
  if (error || !reading) {
    sendJson(res, 400, {
      error: error || 'Invalid sensor payload. Expected { device_id, gas, humidity, temperature }.',
    });
    return;
  }

  const sourceIp = extractClientIp(req);

  const requestedModeRaw = body?.storageMode ?? body?.storage_mode;
  let targetMode = forcedMode;
  if (!targetMode) {
    if (requestedModeRaw !== undefined && requestedModeRaw !== null) {
      const normalized = normalizeStorageMode(requestedModeRaw);
      if (!normalized) {
        sendJson(res, 400, {
          error: "Invalid storageMode. Expected 'closed_container' or 'refrigerator'.",
        });
        return;
      }
      targetMode = normalized;
    } else {
      targetMode = activeStorageMode;
    }
  }

  // Update 5-reading FIFO window
  fifoWindow.push(reading);
  if (fifoWindow.length > FIFO_SIZE) {
    fifoWindow.shift();
  }

  if (targetMode === 'refrigerator') {
    handleRefrigeratorIngest(reading, sourceIp, res);
    return;
  }

  await handleClosedContainerIngest(reading, sourceIp, res);
}

const server = http.createServer((req, res) => {
  const parsedUrl = new URL(req.url ?? '/', `http://localhost:${PORT}`);
  const pathname = parsedUrl.pathname;

  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    });
    res.end();
    return;
  }

  if (req.method === 'GET' && pathname === '/api/health') {
    sendJson(res, 200, {
      status: 'ok',
      activeStorageMode,
      expectedEsp32Ip: ESP32_DEVICE_IP,
      fifoCount: fifoWindow.length,
      averages: computeAverages(fifoWindow),
      closedContainerModelLoaded: modelWorker.ready,
      modelClasses: modelWorker.classes,
      refrigeratorRuleClassifierReady: true,
      expectedIntervalSeconds: EXPECTED_INTERVAL_SECONDS,
    });
    return;
  }

  if (req.method === 'GET' && pathname === '/api/storage-mode') {
    sendJson(res, 200, {
      activeStorageMode,
      classificationMethod:
        activeStorageMode === 'refrigerator' ? 'rule_based' : 'random_forest_ml',
    });
    return;
  }

  if (req.method === 'POST' && pathname === '/api/storage-mode') {
    void (async () => {
      try {
        const body = await readJsonBody(req);
        const normalized = normalizeStorageMode(body?.storageMode ?? body?.mode ?? body?.storage_mode);
        if (!normalized) {
          sendJson(res, 400, {
            error: "Invalid storageMode. Expected 'closed_container' or 'refrigerator'.",
          });
          return;
        }
        activeStorageMode = normalized;
        broadcastSseState();
        sendJson(res, 200, {
          ok: true,
          activeStorageMode,
          classificationMethod:
            activeStorageMode === 'refrigerator' ? 'rule_based' : 'random_forest_ml',
        });
      } catch (err) {
        sendJson(res, 400, { error: err.message });
      }
    })();
    return;
  }

  if (req.method === 'GET' && pathname === '/api/sensor-stream') {
    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      Connection: 'keep-alive',
      'Access-Control-Allow-Origin': '*',
    });
    res.write(': connected\n\n');
    res.write(`event: state\ndata: ${JSON.stringify(buildStateSnapshot())}\n\n`);
    sseClients.add(res);

    req.on('close', () => {
      sseClients.delete(res);
    });
    return;
  }

  if (req.method === 'POST' && pathname === '/api/sensor-data') {
    void handleSensorIngest(req, res, null);
    return;
  }

  if (req.method === 'POST' && pathname === '/api/closed-container/sensor-data') {
    void handleSensorIngest(req, res, 'closed_container');
    return;
  }

  if (req.method === 'POST' && pathname === '/api/refrigerator/sensor-data') {
    void handleSensorIngest(req, res, 'refrigerator');
    return;
  }

  if (req.method === 'GET' && pathname === '/api/refrigerator/thresholds') {
    sendJson(res, 200, {
      storageMode: 'refrigerator',
      classificationMethod: 'rule_based',
      thresholds: REFRIGERATOR_THRESHOLDS,
    });
    return;
  }

  if (req.method === 'GET' && pathname === '/api/refrigerator/latest-reading') {
    const latest =
      refrigeratorHistory.length > 0
        ? refrigeratorHistory[refrigeratorHistory.length - 1]
        : null;
    if (!latest) {
      sendJson(res, 200, {
        available: false,
        storageMode: 'refrigerator',
        message: 'No refrigerator sensor readings received yet.',
        reading: null,
      });
      return;
    }
    sendJson(res, 200, {
      available: true,
      storageMode: 'refrigerator',
      reading: {
        device_id: latest.device_id,
        gas: latest.gas,
        humidity: latest.humidity,
        temperature: latest.temperature,
        timestamp: latest.timestamp,
      },
    });
    return;
  }

  if (req.method === 'GET' && pathname === '/api/refrigerator/latest-prediction') {
    const latest =
      refrigeratorHistory.length > 0
        ? refrigeratorHistory[refrigeratorHistory.length - 1]
        : null;
    if (!latest) {
      sendJson(res, 200, {
        available: false,
        storageMode: 'refrigerator',
        classificationMethod: 'rule_based',
        message: 'No refrigerator freshness classifications generated yet.',
        prediction: null,
      });
      return;
    }
    sendJson(res, 200, {
      available: true,
      storageMode: 'refrigerator',
      classificationMethod: 'rule_based',
      device_id: latest.device_id,
      prediction: latest.prediction,
      freshnessLevel: latest.freshnessLevel,
      reading: {
        gas: latest.gas,
        humidity: latest.humidity,
        temperature: latest.temperature,
      },
      evaluation: latest.evaluation,
      timestamp: latest.timestamp,
    });
    return;
  }

  if (req.method === 'GET' && pathname === '/api/refrigerator/history') {
    const limitParam = Number(parsedUrl.searchParams.get('limit'));
    const ordered = [...refrigeratorHistory].reverse();
    const records =
      Number.isInteger(limitParam) && limitParam > 0 ? ordered.slice(0, limitParam) : ordered;

    sendJson(res, 200, {
      storageMode: 'refrigerator',
      classificationMethod: 'rule_based',
      totalCount: refrigeratorHistory.length,
      records,
    });
    return;
  }

  if (req.method === 'GET' && pathname === '/api/refrigerator/device-status') {
    sendJson(res, 200, getRefrigeratorDeviceStatus());
    return;
  }

  if (req.method === 'GET' && pathname === '/api/closed-container/latest-reading') {
    const latest =
      closedContainerHistory.length > 0
        ? closedContainerHistory[closedContainerHistory.length - 1]
        : null;
    if (!latest) {
      sendJson(res, 200, {
        available: false,
        message: 'No closed-container sensor readings received yet.',
        reading: null,
      });
      return;
    }
    sendJson(res, 200, {
      available: true,
      reading: {
        device_id: latest.device_id,
        gas: latest.gas,
        humidity: latest.humidity,
        temperature: latest.temperature,
        timestamp: latest.timestamp,
      },
    });
    return;
  }

  if (req.method === 'GET' && pathname === '/api/closed-container/latest-prediction') {
    const latest =
      closedContainerHistory.length > 0
        ? closedContainerHistory[closedContainerHistory.length - 1]
        : null;
    if (!latest) {
      sendJson(res, 200, {
        available: false,
        message: 'No closed-container freshness predictions generated yet.',
        prediction: null,
      });
      return;
    }
    sendJson(res, 200, {
      available: true,
      storageMode: 'closed_container',
      device_id: latest.device_id,
      prediction: latest.prediction,
      probabilities: latest.probabilities,
      features: {
        gas: latest.gas,
        humidity: latest.humidity,
        temperature: latest.temperature,
      },
      timestamp: latest.timestamp,
      model: latest.model,
    });
    return;
  }

  if (req.method === 'GET' && pathname === '/api/closed-container/history') {
    const limitParam = Number(parsedUrl.searchParams.get('limit'));
    const ordered = [...closedContainerHistory].reverse();
    const records =
      Number.isInteger(limitParam) && limitParam > 0 ? ordered.slice(0, limitParam) : ordered;

    sendJson(res, 200, {
      storageMode: 'closed_container',
      totalCount: closedContainerHistory.length,
      records,
    });
    return;
  }

  if (req.method === 'GET' && pathname === '/api/closed-container/device-status') {
    sendJson(res, 200, getDeviceStatus());
    return;
  }

  if (req.method === 'POST' && pathname === '/api/image-freshness/predict') {
    void handleImagePrediction(req, res);
    return;
  }

  if (req.method === 'GET' && pathname === '/api/image-freshness/status') {
    sendJson(res, 200, {
      modelLoaded: imageModelWorker.ready,
      classes: imageModelWorker.classes,
      error: imageModelWorker.loadError,
      model: 'SmartVeg_Image_Freshness_Model.keras',
    });
    return;
  }

  if (req.method === 'GET' && !pathname.startsWith('/api/')) {
    if (tryServeStatic(pathname, res)) {
      return;
    }
  }

  sendJson(res, 404, { error: 'Not found' });
});

function ipv4ToInt(ip) {
  const parts = ip.split('.').map(Number);
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
    return null;
  }
  return ((parts[0] << 24) | (parts[1] << 16) | (parts[2] << 8) | parts[3]) >>> 0;
}

function getBestServerIpForClient(clientIp) {
  const interfaces = os.networkInterfaces();
  const candidates = [];

  for (const entries of Object.values(interfaces)) {
    if (!entries) continue;
    for (const info of entries) {
      if (info.family === 'IPv4' && !info.internal) {
        candidates.push(info);
      }
    }
  }

  const clientInt = ipv4ToInt(clientIp || '');
  if (clientInt !== null) {
    for (const info of candidates) {
      const addrInt = ipv4ToInt(info.address);
      const maskInt = ipv4ToInt(info.netmask);
      if (addrInt !== null && maskInt !== null && (addrInt & maskInt) === (clientInt & maskInt)) {
        return info.address;
      }
    }
  }

  return candidates.length > 0 ? candidates[0].address : '127.0.0.1';
}

const udpDiscoverySocket = dgram.createSocket('udp4');

udpDiscoverySocket.on('message', (msg, rinfo) => {
  const text = msg.toString('utf8').trim();
  if (text !== UDP_DISCOVERY_MAGIC) {
    return;
  }

  const serverIp = getBestServerIpForClient(rinfo.address);
  const response = JSON.stringify({
    name: 'SMARTVEG_SERVER',
    ip: serverIp,
    port: PORT,
  });

  udpDiscoverySocket.send(response, rinfo.port, rinfo.address, (err) => {
    if (err) {
      console.error('UDP discovery reply error:', err.message);
    } else {
      console.log(`UDP discovery reply sent to ${rinfo.address}:${rinfo.port} -> ${serverIp}:${PORT}`);
    }
  });
});

udpDiscoverySocket.on('error', (err) => {
  console.error('UDP discovery socket error:', err.message);
});

function shutdown() {
  if (disconnectWatchdogTimer) {
    clearTimeout(disconnectWatchdogTimer);
    disconnectWatchdogTimer = null;
  }
  try {
    udpDiscoverySocket.close();
  } catch {
    // Ignore close error on shutdown
  }
  if (modelWorker.proc && !modelWorker.proc.killed) {
    modelWorker.proc.kill();
  }
  if (imageModelWorker.proc && !imageModelWorker.proc.killed) {
    imageModelWorker.proc.kill();
  }
  server.close(() => process.exit(0));
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

server.listen(PORT, () => {
  console.log(`SmartVeg closed-container backend listening on http://localhost:${PORT}`);
});

udpDiscoverySocket.bind(UDP_DISCOVERY_PORT, () => {
  udpDiscoverySocket.setBroadcast(true);
  console.log(`SmartVeg UDP discovery listener running on port ${UDP_DISCOVERY_PORT}`);
});
