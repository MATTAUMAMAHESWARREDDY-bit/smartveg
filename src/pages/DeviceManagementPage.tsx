import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Cpu,
  Link2,
  Power,
  RotateCcw,
  Server,
  Thermometer,
  Wind,
} from 'lucide-react';
import { useSmartVeg } from '../context/SmartVegContext';

export const DeviceManagementPage: React.FC = () => {
  const {
    deviceConfig,
    configureDevice,
    connectDeviceStream,
    disconnectDeviceStream,
    resetDeviceConfig,
  } = useSmartVeg();

  const [deviceIdInput, setDeviceIdInput] = useState(deviceConfig.deviceId);
  const [apiBaseUrlInput, setApiBaseUrlInput] = useState(deviceConfig.apiBaseUrl);

  const handleSaveConfig = (e: React.FormEvent) => {
    e.preventDefault();
    if (!deviceIdInput.trim() || !apiBaseUrlInput.trim()) return;
    configureDevice({
      deviceId: deviceIdInput,
      apiBaseUrl: apiBaseUrlInput,
    });
  };

  const handleReset = () => {
    setDeviceIdInput('');
    setApiBaseUrlInput('');
    resetDeviceConfig();
  };

  const getStatusLabel = () => {
    switch (deviceConfig.status) {
      case 'connected':
        return { text: 'Connected', badgeClass: 'border-[#3E5C43] bg-[#1D3123] text-[#D4F366]' };
      case 'connecting':
        return {
          text: 'Connecting...',
          badgeClass: 'border-amber-500/40 bg-amber-500/10 text-amber-300',
        };
      case 'error':
        return {
          text: 'Communication Error',
          badgeClass: 'border-rose-500/40 bg-rose-500/10 text-rose-300',
        };
      case 'disconnected':
        return {
          text: 'Configured (Disconnected)',
          badgeClass: 'border-[#2D4435] bg-[#0E1A13] text-[#C8D4CC]',
        };
      case 'unconfigured':
      default:
        return {
          text: 'Device not configured.',
          badgeClass: 'border-[#263C2E] bg-[#0E1A13] text-[#9BB0A2]',
        };
    }
  };

  const statusUI = getStatusLabel();

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-[28px] font-bold tracking-tight text-white">Device Management</h1>
          <p className="mt-1 text-[14px] text-[#8EA295]">
            ESP32 hardware identification, sensor status, and future API stream configuration.
          </p>
        </div>

        <span
          className={`inline-flex items-center gap-2 self-start rounded-full border px-3.5 py-1.5 text-[12px] font-semibold ${statusUI.badgeClass}`}
        >
          <span
            className={`h-2 w-2 rounded-full ${
              deviceConfig.status === 'connected'
                ? 'bg-[#D4F366]'
                : deviceConfig.status === 'error'
                ? 'bg-rose-400'
                : 'bg-[#8EA295]'
            }`}
          />
          <span>{statusUI.text}</span>
        </span>
      </div>

      {/* Device Information & API Configuration */}
      <section className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-[#23382A] bg-[#14231A]/95 p-6">
          <div className="mb-4 flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#2D4435] bg-[#0E1A13] text-[#D4F366]">
              <Cpu className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-[16px] font-semibold text-white">ESP32 Device Information</h2>
              <p className="text-[12.5px] text-[#8EA295]">
                Fields remain empty until actual hardware configuration is provided
              </p>
            </div>
          </div>

          <div className="space-y-2.5 text-[13px]">
            <div className="flex items-center justify-between rounded-xl border border-[#22372A] bg-[#0E1A13] px-4 py-2.5">
              <span className="text-[#8EA295]">Connection Status</span>
              <span className="font-semibold text-[#E2ECE5]">{statusUI.text}</span>
            </div>
            <div className="flex items-center justify-between rounded-xl border border-[#22372A] bg-[#0E1A13] px-4 py-2.5">
              <span className="text-[#8EA295]">Device Identification</span>
              <span className="font-medium text-white">
                {deviceConfig.configured ? deviceConfig.deviceId : '—'}
              </span>
            </div>
            <div className="flex items-center justify-between rounded-xl border border-[#22372A] bg-[#0E1A13] px-4 py-2.5">
              <span className="text-[#8EA295]">API Base Endpoint</span>
              <span className="font-medium text-white">
                {deviceConfig.configured ? deviceConfig.apiBaseUrl : '—'}
              </span>
            </div>
            <div className="flex items-center justify-between rounded-xl border border-[#22372A] bg-[#0E1A13] px-4 py-2.5">
              <span className="text-[#8EA295]">Last Communication Time</span>
              <span className="font-medium text-white">
                {deviceConfig.lastCommunication
                  ? new Date(deviceConfig.lastCommunication).toLocaleString()
                  : '—'}
              </span>
            </div>
            <div className="flex items-center justify-between rounded-xl border border-[#22372A] bg-[#0E1A13] px-4 py-2.5">
              <span className="text-[#8EA295]">API Communication Status</span>
              <span className="font-medium text-[#C8D4CC]">
                {deviceConfig.status === 'connected'
                  ? 'Streaming active'
                  : deviceConfig.configured
                  ? 'Inactive (not connected)'
                  : 'Not configured'}
              </span>
            </div>
          </div>

          {deviceConfig.lastError && (
            <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3.5 text-[12.5px] text-rose-200">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-300" />
              <span>{deviceConfig.lastError}</span>
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-[#23382A] bg-[#14231A]/95 p-6">
          <div className="mb-4 flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#2D4435] bg-[#0E1A13] text-[#D4F366]">
              <Link2 className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-[16px] font-semibold text-white">
                Future Hardware Integration
              </h2>
              <p className="text-[12.5px] text-[#8EA295]">
                No automatic connection runs on startup. Configure only when hardware is ready.
              </p>
            </div>
          </div>

          <form onSubmit={handleSaveConfig} className="space-y-4">
            <div>
              <label
                htmlFor="device-id-input"
                className="mb-1.5 block text-[12.5px] font-medium text-[#C8D4CC]"
              >
                Device ID
              </label>
              <input
                id="device-id-input"
                type="text"
                value={deviceIdInput}
                onChange={(e) => setDeviceIdInput(e.target.value)}
                placeholder="e.g. SmartVeg_ESP32"
                className="w-full rounded-xl border border-[#23382A] bg-[#0E1A13] px-3.5 py-2.5 text-[13px] text-white placeholder-[#667B6E] focus:border-[#3E5C43] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="api-base-url-input"
                className="mb-1.5 block text-[12.5px] font-medium text-[#C8D4CC]"
              >
                Backend API Server URL
              </label>
              <input
                id="api-base-url-input"
                type="url"
                value={apiBaseUrlInput}
                onChange={(e) => setApiBaseUrlInput(e.target.value)}
                placeholder="e.g. http://localhost:3000"
                className="w-full rounded-xl border border-[#23382A] bg-[#0E1A13] px-3.5 py-2.5 text-[13px] text-white placeholder-[#667B6E] focus:border-[#3E5C43] focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <button
                type="submit"
                disabled={!deviceIdInput.trim() || !apiBaseUrlInput.trim()}
                className="rounded-xl bg-[#D4F366] px-4 py-2 text-[13px] font-semibold text-[#0B150F] transition-colors hover:bg-[#c5e653] disabled:cursor-not-allowed disabled:opacity-45"
              >
                Save Configuration
              </button>

              {deviceConfig.configured && deviceConfig.status !== 'connected' && (
                <button
                  type="button"
                  onClick={connectDeviceStream}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#3E5C43] bg-[#1D3123] px-4 py-2 text-[13px] font-medium text-[#D4F366] hover:bg-[#26402D]"
                >
                  <Power className="h-3.5 w-3.5" />
                  <span>Connect Stream</span>
                </button>
              )}

              {deviceConfig.status === 'connected' && (
                <button
                  type="button"
                  onClick={disconnectDeviceStream}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-2 text-[13px] font-medium text-amber-300"
                >
                  <Power className="h-3.5 w-3.5" />
                  <span>Disconnect</span>
                </button>
              )}

              {(deviceConfig.configured || deviceIdInput || apiBaseUrlInput) && (
                <button
                  type="button"
                  onClick={handleReset}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#2D4435] bg-[#0E1A13] px-3.5 py-2 text-[12.5px] font-medium text-[#9BB0A2] hover:text-white"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Reset</span>
                </button>
              )}
            </div>
          </form>
        </div>
      </section>

      {/* Sensor Modules & Troubleshooting */}
      <section className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-[#23382A] bg-[#14231A]/95 p-6">
          <h2 className="mb-4 text-[16px] font-semibold text-white">Connected Sensor Modules</h2>
          <div className="space-y-3">
            <div className="rounded-xl border border-[#22372A] bg-[#0E1A13] p-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5 text-[14px] font-semibold text-white">
                  <Wind className="h-4 w-4 text-[#D4F366]" />
                  <span>MQ-135 Gas Sensor</span>
                </div>
                <span className="text-[11.5px] text-[#8EA295]">
                  {deviceConfig.status === 'connected' ? 'Active' : 'Inactive'}
                </span>
              </div>
              <p className="mt-1.5 text-[12.5px] text-[#8EA295]">
                Measures volatile organic gas levels as uncalibrated ESP32 raw ADC values (0–4095).
                Values are never converted to ppm without sensor calibration.
              </p>
            </div>

            <div className="rounded-xl border border-[#22372A] bg-[#0E1A13] p-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5 text-[14px] font-semibold text-white">
                  <Thermometer className="h-4 w-4 text-[#6EE7B7]" />
                  <span>DHT22 Temperature &amp; Humidity Sensor</span>
                </div>
                <span className="text-[11.5px] text-[#8EA295]">
                  {deviceConfig.status === 'connected' ? 'Active' : 'Inactive'}
                </span>
              </div>
              <p className="mt-1.5 text-[12.5px] text-[#8EA295]">
                Digital environmental sensor reporting ambient temperature (°C) and relative
                humidity (%RH) alongside each MQ-135 reading.
              </p>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-[#23382A] bg-[#14231A]/95 p-6">
          <div className="mb-4 flex items-center gap-2.5">
            <Server className="h-4 w-4 text-[#D4F366]" />
            <h2 className="text-[16px] font-semibold text-white">
              API Integration &amp; Troubleshooting
            </h2>
          </div>

          <div className="rounded-xl border border-[#22372A] bg-[#0E1A13] p-4">
            <div className="text-[12px] font-medium text-[#8EA295]">
              Expected ESP32 JSON Payload (`POST /api/sensor-data` on port `3000`)
            </div>
            <pre className="mt-2 overflow-x-auto text-[12px] leading-relaxed text-[#D4F366]">
{`{
  "device_id": "SmartVeg_ESP32",
  "gas": 185,
  "temperature": 29.5,
  "humidity": 68.2
}`}
            </pre>
          </div>

          <ul className="mt-4 space-y-2 text-[12.5px] text-[#9EB2A5]">
            <li className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#D4F366]" />
              <span>Allow the MQ-135 sensor to preheat cleanly before sending production readings.</span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#D4F366]" />
              <span>Confirm the ESP32 and backend host share the same local network and port 3000 is reachable.</span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#D4F366]" />
              <span>Ensure SSE stream endpoint <code>/api/sensor-stream</code> is running when connecting live monitoring.</span>
            </li>
          </ul>
        </div>
      </section>
    </div>
  );
};
