/**
 * SmartVeg Refrigerator Mode Rule-Based Freshness Classifier
 * Evaluates Gas (primary), Humidity (supporting), and Temperature (supporting)
 * strictly against the predefined Refrigerator Mode thresholds.
 */

export const REFRIGERATOR_THRESHOLDS = {
  Fresh: {
    gas: { min: 128, max: 224 },
    humidity: { min: 52.3, max: 62.5 },
    temperature: { min: 27.0, max: 32.3 },
  },
  Medium: {
    gas: { min: 225, max: 390 },
    humidity: { min: 58.0, max: 70.0 },
    temperature: { min: 27.0, max: 32.5 },
  },
  Spoiled: {
    gas: { min: 391, max: 500 },
    humidity: { min: 65.0, max: 80.0 },
    temperature: { min: 27.0, max: 33.0 },
  },
};

function inRange(value, { min, max }) {
  return value >= min && value <= max;
}

function matchingLevels(value, metric) {
  return Object.entries(REFRIGERATOR_THRESHOLDS)
    .filter(([, spec]) => inRange(value, spec[metric]))
    .map(([level]) => level);
}

/**
 * Classifies a refrigerator sensor reading into 'Fresh', 'Medium', 'Spoiled', or 'Uncertain'.
 * @param {{ gas: number, humidity: number, temperature: number }} reading
 */
export function classifyRefrigeratorReading({ gas, humidity, temperature }) {
  const gasVal = Number(gas);
  const humidityVal = Number(humidity);
  const temperatureVal = Number(temperature);

  if (
    !Number.isFinite(gasVal) ||
    !Number.isFinite(humidityVal) ||
    !Number.isFinite(temperatureVal)
  ) {
    throw new Error('Invalid numeric sensor reading for refrigerator classification.');
  }

  const gasMatches = matchingLevels(gasVal, 'gas');
  const humidityMatches = matchingLevels(humidityVal, 'humidity');
  const temperatureMatches = matchingLevels(temperatureVal, 'temperature');

  // Gas is the primary parameter and its ranges are disjoint across Fresh, Medium, Spoiled.
  if (gasMatches.length !== 1) {
    return {
      freshnessLevel: 'Uncertain',
      primaryGasLevel: null,
      matchedAllParameters: false,
      parameterMatches: {
        gas: gasMatches,
        humidity: humidityMatches,
        temperature: temperatureMatches,
      },
      reason: `Gas reading (${gasVal}) falls outside all predefined Refrigerator Mode ranges (128–500).`,
    };
  }

  const primaryLevel = gasMatches[0];
  const targetSpec = REFRIGERATOR_THRESHOLDS[primaryLevel];
  const humidityOk = inRange(humidityVal, targetSpec.humidity);
  const temperatureOk = inRange(temperatureVal, targetSpec.temperature);

  if (humidityOk && temperatureOk) {
    return {
      freshnessLevel: primaryLevel,
      primaryGasLevel: primaryLevel,
      matchedAllParameters: true,
      parameterMatches: {
        gas: gasMatches,
        humidity: humidityMatches,
        temperature: temperatureMatches,
      },
      reason: `Gas (${gasVal}), Humidity (${humidityVal}%), and Temperature (${temperatureVal}°C) all match the ${primaryLevel} Refrigerator Mode threshold ranges.`,
    };
  }

  const mismatches = [];
  if (!humidityOk) {
    mismatches.push(
      `Humidity (${humidityVal}%) is outside ${primaryLevel} range (${targetSpec.humidity.min}–${targetSpec.humidity.max}%)`
    );
  }
  if (!temperatureOk) {
    mismatches.push(
      `Temperature (${temperatureVal}°C) is outside ${primaryLevel} range (${targetSpec.temperature.min}–${targetSpec.temperature.max}°C)`
    );
  }

  return {
    freshnessLevel: 'Uncertain',
    primaryGasLevel: primaryLevel,
    matchedAllParameters: false,
    parameterMatches: {
      gas: gasMatches,
      humidity: humidityMatches,
      temperature: temperatureMatches,
    },
    reason: `Primary gas indicates ${primaryLevel}, but supporting parameters conflict or are out of range: ${mismatches.join('; ')}.`,
  };
}
