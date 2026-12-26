import React from 'react';
import { Activity, Cpu, Droplets, Thermometer, Wind } from 'lucide-react';
import { DualClimateChart, GasAreaChart } from '../components/SensorTrendChart';
import { useSmartVeg } from '../context/SmartVegContext';

export const LiveMonitoringPage: React.FC = () => {
  const { latestReading, readingHistory, deviceConfig, setActivePage } = useSmartVeg();

  const isConnected = deviceConfig.status === 'connected';

  const statusText = isConnected
    ? `Connected (${deviceConfig.deviceId})`
    : deviceConfig.status === 'connecting'
    ? 'Connecting to sensor stream...'
    : deviceConfig.status === 'error'
    ? 'Communication Error'
    : deviceConfig.status === 'disconnected'
    ? 'Device Disconnected'
    : 'Device not configured.';

  return (
    <div className="space-y-6">
      {/* Page Header & Actual Sensor Connection Status */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-[28px] font-bold tracking-tight text-white">Live Monitoring</h1>
          <p className="mt-1 text-[14px] text-[#8EA295]">
            Real-time ESP32 telemetry from MQ-135 and DHT22 sensors.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex items-center gap-2.5 rounded-full border border-[#283E2F] bg-[#14231A] px-4 py-2 text-[12.5px]">
            <span className="relative flex h-2.5 w-2.5">
              {isConnected && (
                <span className="animate-pulse-ring absolute inline-flex h-full w-full rounded-full bg-[#D4F366]" />
              )}
              <span
                className={`relative inline-flex h-2.5 w-2.5 rounded-full ${
                  isConnected
                    ? 'bg-[#D4F366]'
                    : deviceConfig.status === 'error'
                    ? 'bg-rose-400'
                    : 'bg-[#7E9486]'
                }`}
              />
            </span>
            <span className="font-medium text-[#DCE6DF]">{statusText}</span>
          </div>

          {!deviceConfig.configured && (
            <button
              type="button"
              onClick={() => setActivePage('device-management')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#3E5C43] bg-[#1D3123] px-3.5 py-2 text-[12.5px] font-medium text-[#D4F366] transition-colors hover:bg-[#26402D]"
            >
              <Cpu className="h-3.5 w-3.5" />
              <span>Configure Hardware</span>
            </button>
          )}
        </div>
      </div>

      {/* Animated Live Sensor Cards */}
      <section className="grid gap-5 md:grid-cols-3">
        {/* Gas Sensor Card */}
        <div className="group relative overflow-hidden rounded-2xl border border-[#23382A] bg-[#14231A]/95 p-6 transition-all duration-300 hover:-translate-y-0.5 hover:border-[#3D5E46]">
          <div className="flex items-center justify-between">
            <span className="text-[12.5px] font-medium text-[#8EA295]">MQ-135 Gas Sensor</span>
            <div className="relative flex h-10 w-10 items-center justify-center rounded-xl border border-[#334E3A] bg-[#1D3123] text-[#D4F366]">
              {isConnected && (
                <span className="animate-pulse-ring absolute inset-0 rounded-xl border border-[#D4F366]/50" />
              )}
              <Wind className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-4 flex items-baseline gap-2">
            <span className="text-[34px] font-bold tracking-tight text-white">
              {latestReading ? latestReading.gas : '—'}
            </span>
            <span className="text-[13px] font-medium text-[#8EA295]">raw ADC</span>
          </div>
          <div className="mt-2 text-[12px] text-[#789080]">
            {latestReading
              ? `Updated ${new Date(latestReading.timestamp).toLocaleTimeString()}`
              : 'Uncalibrated ADC value (no ppm conversion)'}
          </div>
        </div>

        {/* Temperature Sensor Card */}
        <div className="group relative overflow-hidden rounded-2xl border border-[#23382A] bg-[#14231A]/95 p-6 transition-all duration-300 hover:-translate-y-0.5 hover:border-[#3D5E46]">
          <div className="flex items-center justify-between">
            <span className="text-[12.5px] font-medium text-[#8EA295]">DHT22 Temperature</span>
            <div className="relative flex h-10 w-10 items-center justify-center rounded-xl border border-[#2A493D] bg-[#172E26] text-[#6EE7B7]">
              {isConnected && (
                <span className="animate-pulse-ring absolute inset-0 rounded-xl border border-[#6EE7B7]/50" />
              )}
              <Thermometer className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-4 flex items-baseline gap-1.5">
            <span className="text-[34px] font-bold tracking-tight text-white">
              {latestReading ? latestReading.temperature : '—'}
            </span>
            <span className="text-[13px] font-medium text-[#8EA295]">°C</span>
          </div>
          <div className="mt-2 text-[12px] text-[#789080]">
            {latestReading
              ? `Updated ${new Date(latestReading.timestamp).toLocaleTimeString()}`
              : 'Waiting for DHT22 stream'}
          </div>
        </div>

        {/* Humidity Sensor Card */}
        <div className="group relative overflow-hidden rounded-2xl border border-[#23382A] bg-[#14231A]/95 p-6 transition-all duration-300 hover:-translate-y-0.5 hover:border-[#3D5E46]">
          <div className="flex items-center justify-between">
            <span className="text-[12.5px] font-medium text-[#8EA295]">
              DHT22 Relative Humidity
            </span>
            <div className="relative flex h-10 w-10 items-center justify-center rounded-xl border border-[#294352] bg-[#162933] text-[#7DD3FC]">
              {isConnected && (
                <span className="animate-pulse-ring absolute inset-0 rounded-xl border border-[#7DD3FC]/50" />
              )}
              <Droplets className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-4 flex items-baseline gap-1.5">
            <span className="text-[34px] font-bold tracking-tight text-white">
              {latestReading ? latestReading.humidity : '—'}
            </span>
            <span className="text-[13px] font-medium text-[#8EA295]">%RH</span>
          </div>
          <div className="mt-2 text-[12px] text-[#789080]">
            {latestReading
              ? `Updated ${new Date(latestReading.timestamp).toLocaleTimeString()}`
              : 'Waiting for DHT22 stream'}
          </div>
        </div>
      </section>

      {/* Two Live-Updating Sensor Charts */}
      <section className="grid gap-6 lg:grid-cols-2">
        <GasAreaChart
          title="Live MQ-135 Gas Trend"
          subtitle="Continuous raw ADC readings from active ESP32 stream"
          data={readingHistory}
        />
        <DualClimateChart
          title="Live Temperature & Humidity Trend"
          subtitle="Continuous DHT22 temperature (°C) and relative humidity (%RH)"
          data={readingHistory}
        />
      </section>

      {/* Subtle footer note when stream is inactive */}
      {!isConnected && (
        <div className="flex items-center gap-2.5 text-[12.5px] text-[#7E9486]">
          <Activity className="h-4 w-4 text-[#D4F366]" />
          <span>
            Live Monitoring updates automatically when an actual ESP32 device streams valid readings
            to the configured API.
          </span>
        </div>
      )}
    </div>
  );
};
