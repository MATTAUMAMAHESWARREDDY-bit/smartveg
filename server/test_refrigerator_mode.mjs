import assert from 'node:assert/strict';
import { classifyRefrigeratorReading } from './refrigeratorClassifier.js';

// 1. Unit tests for Refrigerator Mode rule-based classifier
const cases = [
  // Required sample cases
  { input: { gas: 180, humidity: 58, temperature: 29 }, expected: 'Fresh', desc: 'Sample Fresh' },
  { input: { gas: 300, humidity: 65, temperature: 30 }, expected: 'Medium', desc: 'Sample Medium' },
  { input: { gas: 450, humidity: 75, temperature: 31 }, expected: 'Spoiled', desc: 'Sample Spoiled' },

  // Exact boundary values
  { input: { gas: 128, humidity: 52.3, temperature: 27.0 }, expected: 'Fresh', desc: 'Fresh lower bounds' },
  { input: { gas: 224, humidity: 62.5, temperature: 32.3 }, expected: 'Fresh', desc: 'Fresh upper bounds' },
  { input: { gas: 225, humidity: 58.0, temperature: 27.0 }, expected: 'Medium', desc: 'Medium lower bounds' },
  { input: { gas: 390, humidity: 70.0, temperature: 32.5 }, expected: 'Medium', desc: 'Medium upper bounds' },
  { input: { gas: 391, humidity: 65.0, temperature: 27.0 }, expected: 'Spoiled', desc: 'Spoiled lower bounds' },
  { input: { gas: 500, humidity: 80.0, temperature: 33.0 }, expected: 'Spoiled', desc: 'Spoiled upper bounds' },

  // Out-of-range cases
  { input: { gas: 120, humidity: 58, temperature: 29 }, expected: 'Uncertain', desc: 'Gas below Fresh min (120 < 128)' },
  { input: { gas: 510, humidity: 75, temperature: 31 }, expected: 'Uncertain', desc: 'Gas above Spoiled max (510 > 500)' },
  { input: { gas: 180, humidity: 50.0, temperature: 29 }, expected: 'Uncertain', desc: 'Humidity below Fresh min' },
  { input: { gas: 300, humidity: 65, temperature: 26.5 }, expected: 'Uncertain', desc: 'Temperature below 27.0' },
  { input: { gas: 450, humidity: 75, temperature: 33.5 }, expected: 'Uncertain', desc: 'Temperature above 33.0' },

  // Conflicting parameter cases
  { input: { gas: 180, humidity: 75, temperature: 29 }, expected: 'Uncertain', desc: 'Conflict: Fresh gas (180) + Spoiled humidity (75)' },
  { input: { gas: 450, humidity: 55, temperature: 31 }, expected: 'Uncertain', desc: 'Conflict: Spoiled gas (450) + Fresh humidity (55)' },
  { input: { gas: 180, humidity: 58, temperature: 32.8 }, expected: 'Uncertain', desc: 'Conflict: Fresh gas+humidity + >32.3 temp' },
];

for (const c of cases) {
  const res = classifyRefrigeratorReading(c.input);
  assert.equal(res.freshnessLevel, c.expected, `${c.desc}: expected ${c.expected}, got ${res.freshnessLevel}`);
  console.log(`UNIT PASS [${c.desc}] -> ${res.freshnessLevel}`);
}

// 2. Live HTTP API verification (requires server/index.js running on port 3000)
const BASE = 'http://127.0.0.1:3000';

async function req(method, path, body) {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: res.status, data: await res.json() };
}

async function runApiTests() {
  // Check health & initial refrigerator empty state
  const health = await req('GET', '/api/health');
  assert.equal(health.status, 200);
  assert.equal(health.data.closedContainerModelLoaded, true);
  assert.equal(health.data.refrigeratorRuleClassifierReady, true);

  const refStatusBefore = await req('GET', '/api/refrigerator/device-status');
  assert.equal(refStatusBefore.data.connected, false);

  // Test invalid/missing reading handling
  const missingTemp = await req('POST', '/api/refrigerator/sensor-data', {
    device_id: 'SmartVeg_ESP32',
    gas: 180,
    humidity: 58,
  });
  assert.equal(missingTemp.status, 400);
  console.log('API PASS [Missing temperature] -> HTTP 400:', missingTemp.data.error);

  const invalidHumidity = await req('POST', '/api/refrigerator/sensor-data', {
    device_id: 'SmartVeg_ESP32',
    gas: 180,
    humidity: 120,
    temperature: 29,
  });
  assert.equal(invalidHumidity.status, 400);
  console.log('API PASS [Invalid humidity > 100] -> HTTP 400:', invalidHumidity.data.error);

  // Test Fresh, Medium, Spoiled, Conflicting, Out-of-range via /api/refrigerator/sensor-data
  const apiSamples = [
    { gas: 180, humidity: 58, temperature: 29, expected: 'Fresh' },
    { gas: 300, humidity: 65, temperature: 30, expected: 'Medium' },
    { gas: 450, humidity: 75, temperature: 31, expected: 'Spoiled' },
    { gas: 180, humidity: 75, temperature: 29, expected: 'Uncertain' },
    { gas: 100, humidity: 58, temperature: 29, expected: 'Uncertain' },
  ];

  for (const s of apiSamples) {
    const r = await req('POST', '/api/refrigerator/sensor-data', {
      device_id: 'SmartVeg_ESP32',
      gas: s.gas,
      humidity: s.humidity,
      temperature: s.temperature,
    });
    assert.equal(r.status, 200);
    assert.equal(r.data.storageMode, 'refrigerator');
    assert.equal(r.data.classificationMethod, 'rule_based');
    assert.equal(r.data.freshnessLevel, s.expected);
    console.log(
      `API PASS [Refrigerator gas=${s.gas}, hum=${s.humidity}, temp=${s.temperature}] -> ${r.data.freshnessLevel}`
    );
  }

  // Verify refrigerator history & latest endpoints
  const latestPred = await req('GET', '/api/refrigerator/latest-prediction');
  assert.equal(latestPred.data.available, true);
  assert.equal(latestPred.data.freshnessLevel, 'Uncertain');

  const refHistory = await req('GET', '/api/refrigerator/history');
  assert.equal(refHistory.data.totalCount, 5);
  console.log('API PASS [Refrigerator history count] ->', refHistory.data.totalCount);

  // Verify storage mode switching on /api/sensor-data keeps both modes independent
  const switchToRef = await req('POST', '/api/storage-mode', { storageMode: 'refrigerator' });
  assert.equal(switchToRef.data.activeStorageMode, 'refrigerator');

  const viaSharedRef = await req('POST', '/api/sensor-data', {
    device_id: 'SmartVeg_ESP32',
    gas: 180,
    humidity: 58,
    temperature: 29,
  });
  assert.equal(viaSharedRef.data.classificationMethod, 'rule_based');
  assert.equal(viaSharedRef.data.prediction, 'Fresh');
  console.log('API PASS [/api/sensor-data in refrigerator mode] -> rule_based Fresh');

  // Switch back to closed_container and confirm Random Forest ML model still runs
  const switchToClosed = await req('POST', '/api/storage-mode', { storageMode: 'closed_container' });
  assert.equal(switchToClosed.data.activeStorageMode, 'closed_container');

  const viaClosed = await req('POST', '/api/closed-container/sensor-data', {
    device_id: 'SmartVeg_ESP32',
    gas: 176,
    humidity: 74.5,
    temperature: 32.4,
  });
  assert.equal(viaClosed.status, 200);
  assert.equal(viaClosed.data.classificationMethod, 'random_forest_ml');
  assert.equal(viaClosed.data.prediction, 'Fresh');
  console.log('API PASS [Closed-Container Random Forest preserved] -> random_forest_ml', viaClosed.data.prediction);
}

runApiTests().catch((err) => {
  console.error('TEST FAILED:', err);
  process.exit(1);
});
