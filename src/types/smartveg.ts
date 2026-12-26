export type PageId =
  | 'dashboard'
  | 'live-monitoring'
  | 'storage-mode'
  | 'alerts'
  | 'freshness-guide'
  | 'freshness-prediction'
  | 'device-management';

export type StorageModeId = 'room_closed' | 'refrigerator';

export type FreshnessCondition = 'Fresh' | 'Medium' | 'Spoiled' | 'Not Fresh' | 'Uncertain';

export interface BackendSensorClassification {
  storageMode: 'closed_container' | 'refrigerator';
  classificationMethod: 'random_forest_ml' | 'rule_based';
  prediction: FreshnessCondition;
  probabilities?: Record<string, number> | null;
  reason?: string | null;
  timestamp: string;
}

export interface SensorReading {
  id: string;
  device_id: string;
  gas: number;
  temperature: number;
  humidity: number;
  timestamp: string;
}

export interface FifoAverages {
  gas: number | null;
  temperature: number | null;
  humidity: number | null;
  sampleCount: number;
  ready: boolean;
}

export interface StorageModeSpec {
  id: StorageModeId;
  name: string;
  shortName: string;
  description: string;
  gasReferenceRanges: {
    fresh: { min: number; max: number; label: string };
    medium: { min: number; max: number; label: string };
    spoiled: { min: number; max: number; label: string };
  };
  gasThresholds: {
    freshMax: number;
    mediumMin: number;
    mediumMax: number;
    spoiledMinExclusive: number;
    freshLabel: string;
    mediumLabel: string;
    spoiledLabel: string;
  };
  environmentRanges: {
    temperatureLabel: string;
    temperatureMin: number;
    temperatureMax: number;
    humidityLabel: string;
    humidityMin: number;
    humidityMax: number;
    notes: string;
  };
}

export type AlertType =
  | 'freshness'
  | 'gas_threshold'
  | 'storage_mode'
  | 'communication';

export type AlertSeverity = 'info' | 'warning' | 'critical';

export interface AlertItem {
  id: string;
  type: AlertType;
  severity: AlertSeverity;
  title: string;
  message: string;
  timestamp: string;
  storageMode: StorageModeId;
}

export type DeviceConnectionStatus =
  | 'unconfigured'
  | 'disconnected'
  | 'connecting'
  | 'connected'
  | 'error';

export interface DeviceConfig {
  configured: boolean;
  deviceId: string;
  apiBaseUrl: string;
  streamPath: string;
  ingestPath: string;
  status: DeviceConnectionStatus;
  lastCommunication: string | null;
  lastError: string | null;
}

export interface ProduceGuideItem {
  id: string;
  name: string;
  category: 'Fruits' | 'Vegetables';
  image: string;
  summary: string;
  freshnessSigns: string[];
  spoilageSigns: string[];
  storageMethod: string;
  storageTips: string[];
  recommendedMode: string;
}

export interface RuleAssessment {
  ready: boolean;
  condition: FreshnessCondition | null;
  freshnessPercentage: number | null;
  storageMode: StorageModeSpec;
  factors: string[];
}
