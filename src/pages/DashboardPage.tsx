import React from 'react';
import {
  Activity,
  ArrowUpRight,
  Droplets,
  Layers,
  Thermometer,
  Wind,
} from 'lucide-react';
import { FreshnessRing } from '../components/FreshnessRing';
import { DualClimateChart, GasAreaChart } from '../components/SensorTrendChart';
import { FIFO_WINDOW_SIZE, STORAGE_MODES } from '../constants/storageModes';
import { useSmartVeg } from '../context/SmartVegContext';
import { FreshnessCondition } from '../types/smartveg';

export const DashboardPage: React.FC = () => {
  const {
    storageMode,
    latestReading,
    averages,
    assessment,
    readingHistory,
    alerts,
    setActivePage,
  } = useSmartVeg();

  const activeMode = STORAGE_MODES[storageMode];

  const conditionStates: {
    id: FreshnessCondition;
    label: string;
    detail: string;
    activeClass: string;
    dotClass: string;
  }[] = [
    {
      id: 'Fresh',
      label: 'Fresh',
      detail: 'Optimal volatile gas range',
      activeClass: 'border-[#3E5C43] bg-[#1D3223] text-[#D4F366]',
      dotClass: 'bg-[#D4F366]',
    },
    {
      id: 'Medium',
      label: 'Medium',
      detail: 'Early ripening or moderate gas',
      activeClass: 'border-amber-500/45 bg-amber-500/10 text-amber-300',
      dotClass: 'bg-amber-400',
    },
    {
      id: 'Spoiled',
      label: 'Spoiled',
      detail: 'Elevated spoilage gas detected',
      activeClass: 'border-rose-500/45 bg-rose-500/10 text-rose-300',
      dotClass: 'bg-rose-400',
    },
  ];

  const recentActivity = [
    ...alerts.slice(0, 3).map((a) => ({
      id: a.id,
      title: a.title,
      detail: a.message,
      time: a.timestamp,
      tone: a.severity,
    })),
    ...(alerts.length === 0 && latestReading
      ? [
          {
            id: latestReading.id,
            title: `Telemetry Received (${latestReading.device_id})`,
            detail: `Gas ${latestReading.gas} ADC · ${latestReading.temperature} °C · ${latestReading.humidity} %RH`,
            time: latestReading.timestamp,
            tone: 'info' as const,
          },
        ]
      : []),
  ].slice(0, 4);

  return (
    <div className="space-y-7">
      {/* 1. Large Photographic Produce Market Hero Section */}
      <section className="relative overflow-hidden rounded-3xl border border-[#253B2D] bg-[#112017] shadow-[0_24px_60px_rgba(0,0,0,0.35)]">
        {/* Background Market Photography */}
        <div className="absolute inset-0">
          <img
            src="/images/hero-produce.jpg"
            alt="Fresh vegetable market display"
            className="h-full w-full object-cover object-center opacity-55 brightness-90 contrast-105 saturate-110 transition-transform duration-700 hover:scale-[1.02]"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#0C1710] via-[#0E1B13]/92 to-[#0E1B13]/35" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0C1710] via-transparent to-[#0C1710]/30" />
        </div>

        <div className="relative z-10 flex min-h-[300px] flex-col justify-center p-7 sm:p-10">
          <div className="max-w-2xl">
            <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-[#385440] bg-[#16291D]/90 px-3.5 py-1 text-[11px] font-semibold uppercase tracking-[0.1em] text-[#D4F366] backdrop-blur-md">
              <span className="h-1.5 w-1.5 rounded-full bg-[#D4F366]" />
              <span>Welcome to SmartVeg</span>
            </div>

            <h1 className="text-[32px] font-bold leading-[1.08] tracking-tight text-white sm:text-[42px]">
              Intelligent produce freshness.
              <span className="font-serif-italic mt-1 block text-[36px] font-normal text-[#D4F366] sm:text-[46px]">
                Market to storage clarity.
              </span>
            </h1>

            <p className="mt-3.5 max-w-xl text-[14.5px] leading-relaxed text-[#BACBBF]">
              SmartVeg monitors volatile gas emissions and storage microclimates using ESP32
              hardware with MQ-135 and DHT22 sensors to track vegetable freshness in real time.
            </p>

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => setActivePage('live-monitoring')}
                className="inline-flex items-center gap-2 rounded-xl bg-[#D4F366] px-4.5 py-2.5 text-[13px] font-semibold text-[#0B150F] transition-all hover:-translate-y-0.5 hover:bg-[#c8eb52]"
              >
                <Activity className="h-4 w-4" />
                <span>Live Monitoring</span>
              </button>
              <button
                type="button"
                onClick={() => setActivePage('freshness-guide')}
                className="inline-flex items-center gap-2 rounded-xl border border-[#344F3C] bg-[#122218]/85 px-4 py-2.5 text-[13px] font-medium text-[#E8F0EA] backdrop-blur-md transition-all hover:border-[#D4F366]/50 hover:bg-[#192E21]"
              >
                <span>Explore Freshness Guide</span>
                <ArrowUpRight className="h-4 w-4 text-[#D4F366]" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Freshness Intelligence Band (Ring + Separate Condition Indicators + Storage Mode) */}
      <section className="grid gap-6 lg:grid-cols-[1.15fr_0.85fr]">
        {/* Overall Freshness Status & Ring */}
        <div className="flex flex-col justify-between rounded-2xl border border-[#23382A] bg-[#14231A]/90 p-6 sm:flex-row sm:items-center sm:gap-7">
          <div className="flex items-center justify-center sm:justify-start">
            <FreshnessRing
              percentage={assessment.freshnessPercentage}
              condition={assessment.condition}
              sampleCount={averages.sampleCount}
              requiredSamples={FIFO_WINDOW_SIZE}
            />
          </div>

          <div className="mt-5 flex-1 sm:mt-0">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11.5px] font-semibold uppercase tracking-[0.08em] text-[#839A8B]">
                Overall Freshness Status
              </span>
              <span className="rounded-full border border-[#2B4333] bg-[#0F1B14] px-2.5 py-0.5 text-[11px] font-medium text-[#9EB2A5]">
                {assessment.ready ? '5-Sample Validated' : 'Awaiting Data'}
              </span>
            </div>

            <h2 className="mt-2 text-[26px] font-bold tracking-tight text-white">
              {assessment.ready && assessment.condition
                ? `${assessment.condition} Condition`
                : 'Awaiting Valid Readings'}
            </h2>

            <p className="mt-1.5 text-[13px] leading-relaxed text-[#93A89A]">
              {assessment.ready && assessment.freshnessPercentage !== null
                ? averages.gas !== null
                  ? `Computed from the 5-sample MQ-135 gas average (${averages.gas} raw ADC) using ${activeMode.shortName} reference bounds.`
                  : latestReading
                  ? `Live assessment based on the latest MQ-135 reading (${latestReading.gas} raw ADC) under ${activeMode.shortName}.`
                  : `Live assessment active under ${activeMode.shortName}.`
                : `No fabricated percentage is shown. Collect ${FIFO_WINDOW_SIZE} valid ESP32 readings to compute the live freshness index.`}
            </p>

            {/* Separate Fresh, Medium, and Spoiled Condition Indicators */}
            <div className="mt-4 grid grid-cols-3 gap-2.5">
              {conditionStates.map((item) => {
                const isActive =
                  assessment.ready &&
                  (assessment.condition === item.id ||
                    (item.id === 'Spoiled' && assessment.condition === 'Not Fresh'));
                return (
                  <div
                    key={item.id}
                    className={`rounded-xl border px-3 py-2.5 transition-all ${
                      isActive
                        ? item.activeClass
                        : 'border-[#213528] bg-[#0F1B14]/75 text-[#7F9587]'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 text-[12.5px] font-semibold">
                      <span
                        className={`h-2 w-2 rounded-full ${
                          isActive ? item.dotClass : 'bg-[#364D3F]'
                        }`}
                      />
                      <span>{item.label}</span>
                    </div>
                    <div className="mt-0.5 truncate text-[10.5px] opacity-80">
                      {isActive ? 'Active state' : 'Standby'}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Gas, Temperature & Humidity Summary + Storage Mode Strip */}
        <div className="flex flex-col justify-between rounded-2xl border border-[#23382A] bg-[#14231A]/90 p-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-[15.5px] font-semibold text-white">Sensor &amp; Storage Summary</h2>
              <p className="text-[12px] text-[#839A8B]">
                {latestReading
                  ? `Latest sample at ${new Date(latestReading.timestamp).toLocaleTimeString()}`
                  : 'Device not configured.'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActivePage('storage-mode')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#2D4435] bg-[#0F1B14] px-3 py-1.5 text-[12px] font-medium text-[#D4F366] transition-colors hover:border-[#D4F366]/50"
            >
              <Layers className="h-3.5 w-3.5" />
              <span>Change Mode</span>
            </button>
          </div>

          {/* Unified Hairline-Divided Telemetry Strip */}
          <div className="my-5 grid grid-cols-3 divide-x divide-[#22372A] rounded-xl border border-[#22372A] bg-[#0E1A13] py-4 text-center">
            <div className="px-2">
              <div className="flex items-center justify-center gap-1 text-[11px] font-medium text-[#839A8B]">
                <Wind className="h-3.5 w-3.5 text-[#D4F366]" />
                <span>Gas (ADC)</span>
              </div>
              <div className="mt-1.5 text-[21px] font-bold text-white">
                {latestReading ? latestReading.gas : '—'}
              </div>
              <div className="mt-0.5 text-[10.5px] text-[#6F8678]">MQ-135 raw</div>
            </div>

            <div className="px-2">
              <div className="flex items-center justify-center gap-1 text-[11px] font-medium text-[#839A8B]">
                <Thermometer className="h-3.5 w-3.5 text-[#6EE7B7]" />
                <span>Temp</span>
              </div>
              <div className="mt-1.5 text-[21px] font-bold text-white">
                {latestReading ? `${latestReading.temperature}°C` : '—'}
              </div>
              <div className="mt-0.5 text-[10.5px] text-[#6F8678]">DHT22</div>
            </div>

            <div className="px-2">
              <div className="flex items-center justify-center gap-1 text-[11px] font-medium text-[#839A8B]">
                <Droplets className="h-3.5 w-3.5 text-[#7DD3FC]" />
                <span>Humidity</span>
              </div>
              <div className="mt-1.5 text-[21px] font-bold text-white">
                {latestReading ? `${latestReading.humidity}%` : '—'}
              </div>
              <div className="mt-0.5 text-[10.5px] text-[#6F8678]">Relative</div>
            </div>
          </div>

          <div className="flex items-center justify-between rounded-xl border border-[#22372A] bg-[#101E15] px-4 py-2.5 text-[12.5px]">
            <span className="text-[#8EA295]">Active Mode</span>
            <span className="font-semibold text-[#D4F366]">{activeMode.name}</span>
          </div>
        </div>
      </section>

      {/* 3. Two Interactive Graphs */}
      <section className="grid gap-6 lg:grid-cols-2">
        <GasAreaChart
          title="Gas Sensor Readings Over Time"
          subtitle="MQ-135 volatile organic gas index (uncalibrated raw ADC)"
          data={readingHistory}
        />
        <DualClimateChart
          title="Temperature & Humidity Trends"
          subtitle="DHT22 temperature (°C) and relative humidity (%RH) over time"
          data={readingHistory}
        />
      </section>

      {/* 4. Compact Recent Activity Section */}
      <section className="rounded-2xl border border-[#23382A] bg-[#14231A]/90 px-6 py-5">
        <div className="mb-3.5 flex items-center justify-between">
          <h2 className="text-[15.5px] font-semibold text-white">Recent Activity</h2>
          <button
            type="button"
            onClick={() => setActivePage('alerts')}
            className="text-[12.5px] font-medium text-[#D4F366] hover:underline"
          >
            View all alerts
          </button>
        </div>

        {recentActivity.length === 0 ? (
          <div className="flex flex-col items-start justify-between gap-2 rounded-xl border border-dashed border-[#273E2F] bg-[#0F1B14]/70 px-4 py-4 sm:flex-row sm:items-center">
            <div className="text-[13px] text-[#9BB0A2]">
              No sensor activity recorded yet. Connect an ESP32 device in Device Management when
              ready.
            </div>
            <span className="shrink-0 rounded-full border border-[#2A4032] bg-[#132219] px-3 py-1 text-[11px] font-medium text-[#8EA295]">
              Idle
            </span>
          </div>
        ) : (
          <div className="divide-y divide-[#203327]">
            {recentActivity.map((item) => (
              <div
                key={item.id}
                className="flex flex-col justify-between gap-1 py-2.5 text-[13px] sm:flex-row sm:items-center"
              >
                <div className="flex items-center gap-2.5">
                  <span
                    className={`h-2 w-2 shrink-0 rounded-full ${
                      item.tone === 'critical'
                        ? 'bg-rose-400'
                        : item.tone === 'warning'
                        ? 'bg-amber-400'
                        : 'bg-[#D4F366]'
                    }`}
                  />
                  <span className="font-medium text-white">{item.title}</span>
                  <span className="hidden text-[#8EA295] md:inline">— {item.detail}</span>
                </div>
                <span className="text-[12px] text-[#7E9486]">
                  {new Date(item.time).toLocaleTimeString()}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
