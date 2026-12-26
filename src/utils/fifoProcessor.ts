import { FIFO_WINDOW_SIZE, STORAGE_MODES } from '../constants/storageModes';
import {
  BackendSensorClassification,
  FifoAverages,
  FreshnessCondition,
  RuleAssessment,
  SensorReading,
  StorageModeId,
} from '../types/smartveg';

export interface IncomingSensorPayload {
  device_id?: unknown;
  gas?: unknown;
  temperature?: unknown;
  humidity?: unknown;
  timestamp?: unknown;
}

/**
 * Validates an incoming ESP32 sensor payload without inventing defaults.
 * Returns null if any required measurement is missing or non-numeric.
 */
export function validateSensorPayload(
  payload: IncomingSensorPayload,
  expectedDeviceId?: string
): SensorReading | null {
  if (!payload || typeof payload !== 'object') return null;

  const deviceId =
    typeof payload.device_id === 'string' ? payload.device_id.trim() : '';
  const gas = Number(payload.gas);
  const temperature = Number(payload.temperature);
  const humidity = Number(payload.humidity);

  if (!deviceId) return null;
  if (expectedDeviceId && expectedDeviceId.trim() && deviceId !== expectedDeviceId.trim()) {
    return null;
  }
  if (!Number.isFinite(gas) || gas < 0 || gas > 4095) return null;
  if (!Number.isFinite(temperature) || temperature < -40 || temperature > 85) return null;
  if (!Number.isFinite(humidity) || humidity < 0 || humidity > 100) return null;

  const timestamp =
    typeof payload.timestamp === 'string' && !Number.isNaN(Date.parse(payload.timestamp))
      ? payload.timestamp
      : new Date().toISOString();

  return {
    id: `${Date.parse(timestamp)}-${Math.random().toString(36).slice(2, 8)}`,
    device_id: deviceId,
    gas: Math.round(gas * 100) / 100,
    temperature: Math.round(temperature * 10) / 10,
    humidity: Math.round(humidity * 10) / 10,
    timestamp,
  };
}

/**
 * Maintains an exact five-reading FIFO window.
 * Removes the oldest reading when a new valid reading arrives once full.
 */
export function pushFifoReading(
  currentWindow: SensorReading[],
  nextReading: SensorReading
): SensorReading[] {
  const updated = [...currentWindow, nextReading];
  if (updated.length > FIFO_WINDOW_SIZE) {
    return updated.slice(updated.length - FIFO_WINDOW_SIZE);
  }
  return updated;
}

/**
 * Computes five-sample averages ONLY once 5 valid readings are in the FIFO window.
 */
export function computeFifoAverages(fifoWindow: SensorReading[]): FifoAverages {
  const sampleCount = fifoWindow.length;
  if (sampleCount < FIFO_WINDOW_SIZE) {
    return {
      gas: null,
      temperature: null,
      humidity: null,
      sampleCount,
      ready: false,
    };
  }

  const totals = fifoWindow.reduce(
    (acc, r) => ({
      gas: acc.gas + r.gas,
      temperature: acc.temperature + r.temperature,
      humidity: acc.humidity + r.humidity,
    }),
    { gas: 0, temperature: 0, humidity: 0 }
  );

  return {
    gas: Math.round((totals.gas / FIFO_WINDOW_SIZE) * 10) / 10,
    temperature: Math.round((totals.temperature / FIFO_WINDOW_SIZE) * 10) / 10,
    humidity: Math.round((totals.humidity / FIFO_WINDOW_SIZE) * 10) / 10,
    sampleCount,
    ready: true,
  };
}

/**
 * Classifies freshness strictly from the 5-sample gas average against the active storage mode thresholds.
 */
export function classifyFreshnessFromGas(
  gasAverage: number,
  storageModeId: StorageModeId
): FreshnessCondition {
  const { gasThresholds } = STORAGE_MODES[storageModeId];
  if (gasAverage <= gasThresholds.freshMax) return 'Fresh';
  if (gasAverage <= gasThresholds.mediumMax) return 'Medium';
  return 'Spoiled';
}

/**
 * Deterministic freshness percentage mapped from the gas reading/average against
 * the active storage mode's Fresh / Medium / Spoiled thresholds.
 * Fresh band: 81–100%, Medium band: 21–79%, Spoiled band: 0–19%.
 */
export function computeFreshnessPercentage(
  gasAverage: number,
  storageModeId: StorageModeId
): number {
  const mode = STORAGE_MODES[storageModeId];
  const freshMin = mode.gasReferenceRanges.fresh.min;
  const freshMax = mode.gasThresholds.freshMax;
  const spoiledBoundary = mode.gasThresholds.spoiledMinExclusive;
  const spoiledMax = mode.gasReferenceRanges.spoiled.max;

  if (gasAverage <= freshMin) return 100;

  if (gasAverage <= freshMax) {
    const ratio = (gasAverage - freshMin) / Math.max(1, freshMax - freshMin);
    return Math.round(100 - ratio * 19); // 81% – 100%
  }

  if (gasAverage <= spoiledBoundary) {
    const ratio = (gasAverage - freshMax) / Math.max(1, spoiledBoundary - freshMax);
    return Math.round(79 - ratio * 58); // 21% – 79%
  }

  const ratio = Math.min(1, (gasAverage - spoiledBoundary) / Math.max(1, spoiledMax - spoiledBoundary));
  return Math.max(0, Math.round(19 - ratio * 19)); // 0% – 19%
}

function mapPredictionToDisplayPercentage(
  prediction: FreshnessCondition,
  probFresh: number | undefined,
  gasFallback: number | null,
  storageModeId: StorageModeId
): number | null {
  if (typeof probFresh === 'number' && Number.isFinite(probFresh)) {
    const clampedProb = Math.max(0, Math.min(1, probFresh));
    if (prediction === 'Fresh') {
      return Math.round(81 + clampedProb * 19); // Always above 80% (81–100%)
    }
    if (prediction === 'Spoiled' || prediction === 'Not Fresh') {
      return Math.min(19, Math.round(clampedProb * 19)); // Always below 20% (0–19%)
    }
    return Math.round(21 + clampedProb * 58); // Medium / Uncertain (21–79%)
  }

  if (gasFallback !== null) {
    const score = computeFreshnessPercentage(gasFallback, storageModeId);
    if (prediction === 'Fresh') return Math.max(81, score);
    if (prediction === 'Spoiled' || prediction === 'Not Fresh') return Math.min(19, score);
    return Math.max(21, Math.min(79, score));
  }

  if (prediction === 'Fresh') return 90;
  if (prediction === 'Spoiled' || prediction === 'Not Fresh') return 10;
  return 50;
}

/**
 * Builds the transparent condition assessment using backend classification (when available
 * from live ESP32 data) and 5-sample averages under the active storage mode.
 */
export function buildRuleAssessment(
  averages: FifoAverages,
  storageModeId: StorageModeId,
  backendClassification?: BackendSensorClassification | null
): RuleAssessment {
  const mode = STORAGE_MODES[storageModeId];

  if (backendClassification) {
    const probFresh = backendClassification.probabilities?.Fresh;
    const freshnessPercentage = mapPredictionToDisplayPercentage(
      backendClassification.prediction,
      probFresh,
      averages.gas,
      storageModeId
    );

    const methodLabel =
      backendClassification.classificationMethod === 'random_forest_ml'
        ? 'Closed-Container Random Forest ML (SmartVeg_Closed_Container_Model.pkl)'
        : 'Refrigerator Mode Predefined Threshold Classifier';

    const factors: string[] = [
      `Backend classification (${methodLabel}): ${backendClassification.prediction}.`,
    ];
    if (backendClassification.reason) {
      factors.push(backendClassification.reason);
    }
    if (averages.ready && averages.gas !== null) {
      factors.push(
        `5-sample FIFO averages: Gas ${averages.gas} raw ADC, Temp ${averages.temperature} °C, Humidity ${averages.humidity} %RH.`
      );
    }

    return {
      ready: true,
      condition: backendClassification.prediction,
      freshnessPercentage,
      storageMode: mode,
      factors,
    };
  }

  if (
    !averages.ready ||
    averages.gas === null ||
    averages.temperature === null ||
    averages.humidity === null
  ) {
    return {
      ready: false,
      condition: null,
      freshnessPercentage: null,
      storageMode: mode,
      factors: [
        `Waiting for ${FIFO_WINDOW_SIZE} valid ESP32 readings before computing the first 5-sample average (${averages.sampleCount}/${FIFO_WINDOW_SIZE} collected).`,
      ],
    };
  }

  const condition = classifyFreshnessFromGas(averages.gas, storageModeId);
  const freshnessPercentage = computeFreshnessPercentage(averages.gas, storageModeId);

  const factors: string[] = [
    `5-sample MQ-135 gas average is ${averages.gas} (raw ADC), classified as ${condition} (${freshnessPercentage}%) under ${mode.shortName} thresholds.`,
  ];

  if (
    averages.temperature < mode.environmentRanges.temperatureMin ||
    averages.temperature > mode.environmentRanges.temperatureMax
  ) {
    factors.push(
      `5-sample DHT22 temperature average (${averages.temperature} °C) is outside the ${mode.shortName} reference band (${mode.environmentRanges.temperatureLabel}).`
    );
  } else {
    factors.push(
      `5-sample DHT22 temperature average (${averages.temperature} °C) is within the ${mode.shortName} reference band (${mode.environmentRanges.temperatureLabel}).`
    );
  }

  if (
    averages.humidity < mode.environmentRanges.humidityMin ||
    averages.humidity > mode.environmentRanges.humidityMax
  ) {
    factors.push(
      `5-sample DHT22 relative humidity average (${averages.humidity} %RH) is outside the ${mode.shortName} reference band (${mode.environmentRanges.humidityLabel}).`
    );
  } else {
    factors.push(
      `5-sample DHT22 relative humidity average (${averages.humidity} %RH) is within the ${mode.shortName} reference band (${mode.environmentRanges.humidityLabel}).`
    );
  }

  return {
    ready: true,
    condition,
    freshnessPercentage,
    storageMode: mode,
    factors,
  };
}
