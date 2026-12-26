import { StorageModeId, StorageModeSpec } from '../types/smartveg';

export const FIFO_WINDOW_SIZE = 5;

export const STORAGE_MODES: Record<StorageModeId, StorageModeSpec> = {
  room_closed: {
    id: 'room_closed',
    name: 'Closed-container / Room Temperature Storage',
    shortName: 'Closed-container / Room Temp',
    description:
      'Ambient room-temperature monitoring inside a closed produce container where volatile gas accumulates faster during ripening and spoilage.',
    gasReferenceRanges: {
      fresh: { min: 139, max: 202, label: '139–202 (raw ADC)' },
      medium: { min: 320, max: 426, label: '320–426 (raw ADC)' },
      spoiled: { min: 369, max: 534, label: '369–534 (raw ADC)' },
    },
    gasThresholds: {
      freshMax: 260,
      mediumMin: 261,
      mediumMax: 426,
      spoiledMinExclusive: 426,
      freshLabel: '≤ 260',
      mediumLabel: '261–426',
      spoiledLabel: '> 426',
    },
    environmentRanges: {
      temperatureLabel: '22–32 °C',
      temperatureMin: 22,
      temperatureMax: 32,
      humidityLabel: '55–85 %RH',
      humidityMin: 55,
      humidityMax: 85,
      notes:
        'Closed-container ambient storage generally runs near room temperature with moderate-to-high enclosed humidity.',
    },
  },
  refrigerator: {
    id: 'refrigerator',
    name: 'Refrigerator Storage',
    shortName: 'Refrigerator Storage',
    description:
      'Cold-storage monitoring inside a refrigerated compartment where lower temperatures slow microbial decay and volatile gas emission.',
    gasReferenceRanges: {
      fresh: { min: 128, max: 224, label: '128–224 (raw ADC)' },
      medium: { min: 225, max: 390, label: '225–390 (raw ADC)' },
      spoiled: { min: 391, max: 500, label: '391–500 (raw ADC)' },
    },
    gasThresholds: {
      freshMax: 224,
      mediumMin: 225,
      mediumMax: 390,
      spoiledMinExclusive: 390,
      freshLabel: '≤ 224',
      mediumLabel: '225–390',
      spoiledLabel: '> 390',
    },
    environmentRanges: {
      temperatureLabel: '2–8 °C',
      temperatureMin: 2,
      temperatureMax: 8,
      humidityLabel: '80–95 %RH',
      humidityMin: 80,
      humidityMax: 95,
      notes:
        'Refrigerated storage keeps vegetables chilled between 2–8 °C with higher relative humidity to limit moisture loss.',
    },
  },
};
