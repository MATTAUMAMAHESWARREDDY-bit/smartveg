import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { STORAGE_MODES } from '../constants/storageModes';
import {
  AlertItem,
  BackendSensorClassification,
  DeviceConfig,
  FifoAverages,
  FreshnessCondition,
  PageId,
  RuleAssessment,
  SensorReading,
  StorageModeId,
} from '../types/smartveg';
import {
  buildRuleAssessment,
  classifyFreshnessFromGas,
  computeFifoAverages,
  IncomingSensorPayload,
  pushFifoReading,
  validateSensorPayload,
} from '../utils/fifoProcessor';

interface SmartVegContextValue {
  activePage: PageId;
  setActivePage: (page: PageId) => void;
  storageMode: StorageModeId;
  setStorageMode: (mode: StorageModeId) => void;
  fifoWindow: SensorReading[];
  readingHistory: SensorReading[];
  latestReading: SensorReading | null;
  averages: FifoAverages;
  assessment: RuleAssessment;
  alerts: AlertItem[];
  clearAlerts: () => void;
  deviceConfig: DeviceConfig;
  configureDevice: (params: { deviceId: string; apiBaseUrl: string }) => void;
  connectDeviceStream: () => void;
  disconnectDeviceStream: () => void;
  resetDeviceConfig: () => void;
  datasetAdded: boolean;
}

const SmartVegContext = createContext<SmartVegContextValue | null>(null);

const INITIAL_DEVICE_CONFIG: DeviceConfig = {
  configured: false,
  deviceId: '',
  apiBaseUrl: '',
  streamPath: '/api/sensor-stream',
  ingestPath: '/api/sensor-data',
  status: 'unconfigured',
  lastCommunication: null,
  lastError: null,
};

const MAX_CHART_HISTORY = 30;
const CONNECTION_TIMEOUT_MS = 4 * 60 * 1000; // 4 minutes without readings -> Disconnected

function toBackendMode(mode: StorageModeId): 'closed_container' | 'refrigerator' {
  return mode === 'refrigerator' ? 'refrigerator' : 'closed_container';
}

function fromBackendMode(mode: unknown): StorageModeId {
  return mode === 'refrigerator' ? 'refrigerator' : 'room_closed';
}

interface BackendSseRecord extends IncomingSensorPayload {
  storageMode?: 'closed_container' | 'refrigerator';
  classificationMethod?: 'random_forest_ml' | 'rule_based';
  prediction?: FreshnessCondition | null;
  freshnessLevel?: FreshnessCondition | null;
  probabilities?: Record<string, number> | null;
  evaluation?: { reason?: string | null } | null;
}

interface BackendStateSnapshot {
  activeStorageMode?: string;
  fifoWindow?: IncomingSensorPayload[];
  latestRecord?: BackendSseRecord | null;
  deviceStatus?: {
    connected?: boolean;
    device_id?: string | null;
    lastCommunication?: string | null;
  };
}

function extractClassification(record: BackendSseRecord | null | undefined): BackendSensorClassification | null {
  if (!record) return null;
  const pred = record.prediction ?? record.freshnessLevel;
  if (!pred) return null;
  const ts =
    typeof record.timestamp === 'string' && !Number.isNaN(Date.parse(record.timestamp))
      ? record.timestamp
      : new Date().toISOString();

  return {
    storageMode: record.storageMode === 'refrigerator' ? 'refrigerator' : 'closed_container',
    classificationMethod:
      record.classificationMethod === 'rule_based' ? 'rule_based' : 'random_forest_ml',
    prediction: pred,
    probabilities: record.probabilities ?? null,
    reason: record.evaluation?.reason ?? null,
    timestamp: ts,
  };
}

export const SmartVegProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [activePage, setActivePage] = useState<PageId>('dashboard');
  const [storageMode, setStorageModeState] = useState<StorageModeId>('room_closed');
  const [fifoWindow, setFifoWindow] = useState<SensorReading[]>([]);
  const [readingHistory, setReadingHistory] = useState<SensorReading[]>([]);
  const [alerts, setAlerts] = useState<AlertItem[]>([]);
  const [deviceConfig, setDeviceConfig] = useState<DeviceConfig>(INITIAL_DEVICE_CONFIG);
  const [backendClassification, setBackendClassification] =
    useState<BackendSensorClassification | null>(null);

  // Dataset remains empty until actual dataset integration is provided.
  const datasetAdded = false;

  const eventSourceRef = useRef<EventSource | null>(null);
  const previousConditionRef = useRef<FreshnessCondition | null>(null);
  const fifoWindowRef = useRef<SensorReading[]>([]);
  const storageModeRef = useRef<StorageModeId>(storageMode);
  const deviceConfigRef = useRef<DeviceConfig>(deviceConfig);

  useEffect(() => {
    fifoWindowRef.current = fifoWindow;
  }, [fifoWindow]);

  useEffect(() => {
    storageModeRef.current = storageMode;
  }, [storageMode]);

  useEffect(() => {
    deviceConfigRef.current = deviceConfig;
  }, [deviceConfig]);

  const appendAlert = useCallback(
    (alert: Omit<AlertItem, 'id' | 'timestamp' | 'storageMode'>, customTimestamp?: string) => {
      const timestamp = customTimestamp ?? new Date().toISOString();
      setAlerts((prev) => [
        {
          ...alert,
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          timestamp,
          storageMode: storageModeRef.current,
        },
        ...prev,
      ]);
    },
    []
  );

  const handleIncomingPayload = useCallback(
    (rawPayload: BackendSseRecord) => {
      const expectedId = deviceConfigRef.current.deviceId;
      const valid = validateSensorPayload(rawPayload, expectedId);
      if (!valid) return;

      const activeBaseUrl =
        deviceConfigRef.current.apiBaseUrl ||
        (typeof window !== 'undefined' ? window.location.origin : '');

      const ageMs = Date.now() - Date.parse(valid.timestamp);
      const isWithinTimeout = ageMs >= -5000 && ageMs <= CONNECTION_TIMEOUT_MS;

      setDeviceConfig((prev) => ({
        ...prev,
        configured: true,
        deviceId: prev.deviceId || valid.device_id,
        apiBaseUrl: prev.apiBaseUrl || activeBaseUrl,
        status: isWithinTimeout ? 'connected' : 'disconnected',
        lastCommunication: valid.timestamp,
        lastError: null,
      }));

      const nextClassification = extractClassification(rawPayload);
      if (nextClassification) {
        setBackendClassification(nextClassification);
      }

      setReadingHistory((prev) => {
        const next = [...prev, valid];
        return next.length > MAX_CHART_HISTORY ? next.slice(next.length - MAX_CHART_HISTORY) : next;
      });

      const prevFifo = fifoWindowRef.current;
      const nextFifo = pushFifoReading(prevFifo, valid);
      fifoWindowRef.current = nextFifo;
      setFifoWindow(nextFifo);

      const nextAverages = computeFifoAverages(nextFifo);
      const activeMode = storageModeRef.current;
      const modeSpec = STORAGE_MODES[activeMode];

      // Generate threshold & freshness alerts only from actual valid readings
      if (valid.gas > modeSpec.gasThresholds.spoiledMinExclusive) {
        appendAlert(
          {
            type: 'gas_threshold',
            severity: 'critical',
            title: 'Spoiled Gas Threshold Exceeded',
            message: `MQ-135 reading (${valid.gas} raw ADC) exceeded the ${modeSpec.shortName} spoiled threshold (${modeSpec.gasThresholds.spoiledLabel}).`,
          },
          valid.timestamp
        );
      } else if (valid.gas > modeSpec.gasThresholds.freshMax) {
        appendAlert(
          {
            type: 'gas_threshold',
            severity: 'warning',
            title: 'Elevated Gas Threshold',
            message: `MQ-135 reading (${valid.gas} raw ADC) entered the ${modeSpec.shortName} medium band (${modeSpec.gasThresholds.mediumLabel}).`,
          },
          valid.timestamp
        );
      }

      const effectiveCondition: FreshnessCondition | null = nextClassification
        ? nextClassification.prediction
        : nextAverages.ready && nextAverages.gas !== null
        ? classifyFreshnessFromGas(nextAverages.gas, activeMode)
        : null;

      if (effectiveCondition) {
        const prevCondition = previousConditionRef.current;
        if (prevCondition !== effectiveCondition) {
          previousConditionRef.current = effectiveCondition;
          const severity =
            effectiveCondition === 'Spoiled' || effectiveCondition === 'Not Fresh'
              ? 'critical'
              : effectiveCondition === 'Medium' || effectiveCondition === 'Uncertain'
              ? 'warning'
              : 'info';
          appendAlert(
            {
              type: 'freshness',
              severity,
              title: `Freshness Condition: ${effectiveCondition}`,
              message: nextClassification
                ? `ESP32 reading (${valid.gas} ADC, ${valid.temperature}°C, ${valid.humidity}%RH) classified as ${effectiveCondition} via ${
                    nextClassification.classificationMethod === 'random_forest_ml'
                      ? 'Closed-Container Random Forest'
                      : 'Refrigerator Threshold Classifier'
                  }.`
                : `5-sample gas average (${nextAverages.gas} raw ADC) assessed as ${effectiveCondition} under ${modeSpec.shortName}.`,
            },
            valid.timestamp
          );
        }
      }
    },
    [appendAlert]
  );

  const closeActiveStream = useCallback(() => {
    if (eventSourceRef.current) {
      eventSourceRef.current.close();
      eventSourceRef.current = null;
    }
  }, []);

  const attachSseStream = useCallback(
    (streamUrl: string, isDefaultProxy: boolean) => {
      closeActiveStream();
      const source = new EventSource(streamUrl);
      eventSourceRef.current = source;

      const applyBackendDeviceStatus = (statusPayload: {
        connected?: boolean;
        status?: string;
        device_id?: string | null;
        lastCommunication?: string | null;
      }) => {
        if (!statusPayload.lastCommunication) {
          return;
        }
        const elapsedMs = Date.now() - Date.parse(statusPayload.lastCommunication);
        const isConnected =
          Boolean(statusPayload.connected) &&
          elapsedMs >= -5000 &&
          elapsedMs <= CONNECTION_TIMEOUT_MS;
        const wasConnected = deviceConfigRef.current.status === 'connected';

        setDeviceConfig((prev) => ({
          ...prev,
          configured: true,
          deviceId: prev.deviceId || statusPayload.device_id || 'SmartVeg_ESP32',
          apiBaseUrl:
            prev.apiBaseUrl ||
            (typeof window !== 'undefined' ? window.location.origin : ''),
          status: isConnected ? 'connected' : 'disconnected',
          lastCommunication: statusPayload.lastCommunication ?? prev.lastCommunication,
          lastError: null,
        }));

        if (!isConnected) {
          previousConditionRef.current = null;
          fifoWindowRef.current = [];
          setFifoWindow([]);
          setBackendClassification(null);
        }

        if (wasConnected && !isConnected) {
          appendAlert({
            type: 'communication',
            severity: 'warning',
            title: 'ESP32 Disconnected',
            message: 'No ESP32 sensor reading received for 4 minutes. Live readings cleared and device status changed to Disconnected.',
          });
        }
      };

      source.addEventListener('device-status', (event) => {
        try {
          const payload = JSON.parse((event as MessageEvent).data) as {
            connected?: boolean;
            status?: string;
            device_id?: string | null;
            lastCommunication?: string | null;
          };
          applyBackendDeviceStatus(payload);
        } catch {
          // Ignore malformed device-status payload
        }
      });

      source.addEventListener('state', (event) => {
        try {
          const snap = JSON.parse((event as MessageEvent).data) as BackendStateSnapshot;
          if (snap.activeStorageMode) {
            setStorageModeState(fromBackendMode(snap.activeStorageMode));
          }
          const statusConnected = Boolean(snap.deviceStatus?.connected);
          if (statusConnected) {
            if (Array.isArray(snap.fifoWindow) && snap.fifoWindow.length > 0) {
              const validWindow = snap.fifoWindow
                .map((r) => validateSensorPayload(r))
                .filter((r): r is SensorReading => r !== null);
              if (validWindow.length > 0) {
                setFifoWindow(validWindow);
                setReadingHistory((prev) => (prev.length === 0 ? validWindow : prev));
              }
            }
            const latestClass = extractClassification(snap.latestRecord);
            if (latestClass) {
              setBackendClassification(latestClass);
              previousConditionRef.current = latestClass.prediction;
            }
          } else {
            previousConditionRef.current = null;
            fifoWindowRef.current = [];
            setFifoWindow([]);
            setBackendClassification(null);
          }
          if (snap.deviceStatus) {
            applyBackendDeviceStatus(snap.deviceStatus);
          }
        } catch {
          // Ignore malformed initial state payload
        }
      });

      source.onmessage = (event) => {
        try {
          const parsed = JSON.parse(event.data) as BackendSseRecord;
          handleIncomingPayload(parsed);
        } catch {
          // Ignore malformed non-JSON SSE heartbeat frames
        }
      };

      source.onerror = () => {
        if (isDefaultProxy && !deviceConfigRef.current.configured) {
          return;
        }
        const hadCommunication = Boolean(deviceConfigRef.current.lastCommunication);
        setDeviceConfig((prev) => ({
          ...prev,
          status: 'error',
          lastError: `Unable to reach sensor stream at ${streamUrl}. Verify the ESP32 and backend server on port 3000.`,
        }));
        if (hadCommunication) {
          appendAlert({
            type: 'communication',
            severity: 'critical',
            title: 'Sensor Communication Failure',
            message: `Lost live stream connection to ${streamUrl}.`,
          });
        }
      };
    },
    [appendAlert, closeActiveStream, handleIncomingPayload]
  );

  // Connect automatically to the existing backend SSE stream (proxy /api/sensor-stream)
  useEffect(() => {
    attachSseStream('/api/sensor-stream', true);
    return () => {
      closeActiveStream();
    };
  }, [attachSseStream, closeActiveStream]);

  // Client-side 4-minute connection watchdog based strictly on lastCommunication timestamp
  useEffect(() => {
    if (deviceConfig.status !== 'connected' || !deviceConfig.lastCommunication) {
      return;
    }

    const lastTs = Date.parse(deviceConfig.lastCommunication);
    if (Number.isNaN(lastTs)) return;

    const markDisconnected = () => {
      previousConditionRef.current = null;
      fifoWindowRef.current = [];
      setFifoWindow([]);
      setBackendClassification(null);
      setDeviceConfig((prev) => {
        if (prev.status !== 'connected') return prev;
        return {
          ...prev,
          status: 'disconnected',
        };
      });
      appendAlert({
        type: 'communication',
        severity: 'warning',
        title: 'ESP32 Disconnected',
        message: 'No ESP32 sensor reading received for 4 minutes. Live readings cleared and device status changed to Disconnected.',
      });
    };

    const remainingMs = CONNECTION_TIMEOUT_MS - (Date.now() - lastTs);
    if (remainingMs <= 0) {
      markDisconnected();
      return;
    }

    const timer = window.setTimeout(markDisconnected, remainingMs + 50);
    return () => window.clearTimeout(timer);
  }, [appendAlert, deviceConfig.lastCommunication, deviceConfig.status]);

  const setStorageMode = useCallback(
    (nextMode: StorageModeId) => {
      if (nextMode === storageModeRef.current) return;
      setStorageModeState(nextMode);
      const backendMode = toBackendMode(nextMode);

      void fetch('/api/storage-mode', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ storageMode: backendMode }),
      }).catch(() => {
        // Backend sync is best-effort if server is offline
      });

      const latestPredEndpoint =
        backendMode === 'refrigerator'
          ? '/api/refrigerator/latest-prediction'
          : '/api/closed-container/latest-prediction';

      void fetch(latestPredEndpoint)
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (data?.available && data.prediction) {
            setBackendClassification({
              storageMode: backendMode,
              classificationMethod:
                backendMode === 'refrigerator' ? 'rule_based' : 'random_forest_ml',
              prediction: data.prediction as FreshnessCondition,
              probabilities: data.probabilities ?? null,
              reason: data.evaluation?.reason ?? null,
              timestamp: data.timestamp ?? new Date().toISOString(),
            });
          } else {
            setBackendClassification(null);
          }
        })
        .catch(() => {
          setBackendClassification(null);
        });

      const averagesNow = computeFifoAverages(fifoWindow);
      if (fifoWindow.length > 0) {
        const spec = STORAGE_MODES[nextMode];
        appendAlert({
          type: 'storage_mode',
          severity: 'info',
          title: 'Storage Mode Changed',
          message: `Switched active classification mode to ${spec.name}.`,
        });

        if (averagesNow.ready && averagesNow.gas !== null) {
          previousConditionRef.current = classifyFreshnessFromGas(averagesNow.gas, nextMode);
        }
      }
    },
    [appendAlert, fifoWindow]
  );

  const configureDevice = useCallback(
    ({ deviceId, apiBaseUrl }: { deviceId: string; apiBaseUrl: string }) => {
      closeActiveStream();
      const trimmedId = deviceId.trim();
      const trimmedUrl = apiBaseUrl.trim().replace(/\/+$/, '');
      if (!trimmedId || !trimmedUrl) return;

      setDeviceConfig({
        configured: true,
        deviceId: trimmedId,
        apiBaseUrl: trimmedUrl,
        streamPath: '/api/sensor-stream',
        ingestPath: '/api/sensor-data',
        status: 'disconnected',
        lastCommunication: null,
        lastError: null,
      });
    },
    [closeActiveStream]
  );

  const connectDeviceStream = useCallback(() => {
    const current = deviceConfigRef.current;
    if (!current.configured || !current.apiBaseUrl) return;

    setDeviceConfig((prev) => ({
      ...prev,
      status: 'connecting',
      lastError: null,
    }));

    const streamUrl = `${current.apiBaseUrl}${current.streamPath}`;
    attachSseStream(streamUrl, false);
  }, [attachSseStream]);

  const disconnectDeviceStream = useCallback(() => {
    closeActiveStream();
    setDeviceConfig((prev) => ({
      ...prev,
      status: prev.configured ? 'disconnected' : 'unconfigured',
    }));
  }, [closeActiveStream]);

  const resetDeviceConfig = useCallback(() => {
    closeActiveStream();
    previousConditionRef.current = null;
    fifoWindowRef.current = [];
    setFifoWindow([]);
    setReadingHistory([]);
    setAlerts([]);
    setBackendClassification(null);
    setDeviceConfig(INITIAL_DEVICE_CONFIG);
    attachSseStream('/api/sensor-stream', true);
  }, [attachSseStream, closeActiveStream]);

  const clearAlerts = useCallback(() => {
    setAlerts([]);
  }, []);

  const averages = useMemo(() => computeFifoAverages(fifoWindow), [fifoWindow]);
  const assessment = useMemo(
    () => buildRuleAssessment(averages, storageMode, backendClassification),
    [averages, storageMode, backendClassification]
  );
  const latestReading = fifoWindow.length > 0 ? fifoWindow[fifoWindow.length - 1] : null;

  const value: SmartVegContextValue = {
    activePage,
    setActivePage,
    storageMode,
    setStorageMode,
    fifoWindow,
    readingHistory,
    latestReading,
    averages,
    assessment,
    alerts,
    clearAlerts,
    deviceConfig,
    configureDevice,
    connectDeviceStream,
    disconnectDeviceStream,
    resetDeviceConfig,
    datasetAdded,
  };

  return <SmartVegContext.Provider value={value}>{children}</SmartVegContext.Provider>;
};

export function useSmartVeg(): SmartVegContextValue {
  const ctx = useContext(SmartVegContext);
  if (!ctx) {
    throw new Error('useSmartVeg must be used within a SmartVegProvider');
  }
  return ctx;
}
