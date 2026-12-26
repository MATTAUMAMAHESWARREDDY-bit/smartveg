import React from 'react';
import { Box, CheckCircle2, Droplets, Snowflake, Thermometer } from 'lucide-react';
import { STORAGE_MODES } from '../constants/storageModes';
import { useSmartVeg } from '../context/SmartVegContext';
import { StorageModeId } from '../types/smartveg';

export const StorageModePage: React.FC = () => {
  const { storageMode, setStorageMode } = useSmartVeg();

  const modes: {
    id: StorageModeId;
    title: string;
    subtitle: string;
    icon: React.ComponentType<{ className?: string }>;
    accentClass: string;
    glowClass: string;
  }[] = [
    {
      id: 'refrigerator',
      title: 'Refrigerator Storage',
      subtitle: 'Chilled compartment environment',
      icon: Snowflake,
      accentClass: 'text-[#7DD3FC] border-[#2C4E5E] bg-[#162C36]',
      glowClass: 'from-[#16303B]/45 to-transparent',
    },
    {
      id: 'room_closed',
      title: 'Room Temperature Storage',
      subtitle: 'Closed-container ambient environment',
      icon: Box,
      accentClass: 'text-[#D4F366] border-[#3E5C43] bg-[#203526]',
      glowClass: 'from-[#244029]/45 to-transparent',
    },
  ];

  const activeSpec = STORAGE_MODES[storageMode];

  return (
    <div className="space-y-7">
      <div>
        <h1 className="text-[28px] font-bold tracking-tight text-white">Storage Mode</h1>
        <p className="mt-1 text-[14px] text-[#8EA295]">
          Choose where your produce is stored. SmartVeg automatically applies the matching gas,
          temperature, and humidity reference ranges internally.
        </p>
      </div>

      {/* Two Attractive Selectable Storage Options */}
      <section className="grid gap-6 lg:grid-cols-2">
        {modes.map((mode) => {
          const spec = STORAGE_MODES[mode.id];
          const Icon = mode.icon;
          const isSelected = storageMode === mode.id;

          return (
            <button
              key={mode.id}
              type="button"
              onClick={() => setStorageMode(mode.id)}
              className={`group relative overflow-hidden rounded-3xl border p-7 text-left transition-all duration-300 ${
                isSelected
                  ? 'border-[#D4F366] bg-[#16291D] shadow-[0_0_32px_rgba(212,243,102,0.12)]'
                  : 'border-[#23382A] bg-[#122017] hover:-translate-y-0.5 hover:border-[#3A5943] hover:bg-[#15251B]'
              }`}
            >
              <div
                className={`pointer-events-none absolute inset-x-0 top-0 h-32 bg-gradient-to-b ${mode.glowClass} opacity-75`}
              />

              <div className="relative z-10 flex h-full flex-col justify-between gap-6">
                <div>
                  <div className="flex items-start justify-between gap-4">
                    <div
                      className={`flex h-13 w-13 items-center justify-center rounded-2xl border ${mode.accentClass}`}
                    >
                      <Icon className="h-6 w-6" />
                    </div>

                    {isSelected ? (
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-[#D4F366] px-3.5 py-1 text-[12px] font-semibold text-[#0B150F]">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Selected Mode
                      </span>
                    ) : (
                      <span className="rounded-full border border-[#2A4232] bg-[#0E1A13] px-3 py-1 text-[12px] font-medium text-[#8EA295] transition-colors group-hover:text-white">
                        Click to Select
                      </span>
                    )}
                  </div>

                  <h2 className="mt-5 text-[22px] font-bold tracking-tight text-white">
                    {mode.title}
                  </h2>
                  <p className="mt-1 text-[12.5px] font-medium text-[#D4F366]">{mode.subtitle}</p>
                  <p className="mt-3 text-[13.5px] leading-relaxed text-[#9BB0A2]">
                    {spec.description}
                  </p>
                </div>

                {/* Compact Environment Pill Summary (No lengthy threshold tables) */}
                <div className="flex flex-wrap items-center gap-3 border-t border-[#22372A] pt-4 text-[12.5px]">
                  <span className="inline-flex items-center gap-1.5 rounded-xl border border-[#253C2D] bg-[#0E1A13] px-3 py-1.5 text-[#DCE6DF]">
                    <Thermometer className="h-3.5 w-3.5 text-[#6EE7B7]" />
                    <span>{spec.environmentRanges.temperatureLabel}</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-xl border border-[#253C2D] bg-[#0E1A13] px-3 py-1.5 text-[#DCE6DF]">
                    <Droplets className="h-3.5 w-3.5 text-[#7DD3FC]" />
                    <span>{spec.environmentRanges.humidityLabel}</span>
                  </span>
                </div>
              </div>
            </button>
          );
        })}
      </section>

      {/* Minimal Active Mode Confirmation Strip */}
      <div className="flex flex-col justify-between gap-2 rounded-2xl border border-[#23382A] bg-[#112017] px-6 py-4 sm:flex-row sm:items-center">
        <div className="text-[13.5px] text-[#B6C6BC]">
          Active internal calibration:{' '}
          <span className="font-semibold text-[#D4F366]">{activeSpec.name}</span>
        </div>
        <div className="text-[12px] text-[#7E9486]">
          Reference thresholds are applied automatically to freshness assessment and alerts.
        </div>
      </div>
    </div>
  );
};
