import React, { useMemo, useState } from 'react';
import { AlertTriangle, Bell, Info, ShieldAlert, Trash2, WifiOff } from 'lucide-react';
import { STORAGE_MODES } from '../constants/storageModes';
import { useSmartVeg } from '../context/SmartVegContext';
import { AlertType } from '../types/smartveg';

export const AlertsPage: React.FC = () => {
  const { alerts, clearAlerts } = useSmartVeg();
  const [filterType, setFilterType] = useState<'all' | AlertType>('all');

  const filteredAlerts = useMemo(() => {
    if (filterType === 'all') return alerts;
    return alerts.filter((a) => a.type === filterType);
  }, [alerts, filterType]);

  const getAlertMeta = (type: AlertType, severity: 'info' | 'warning' | 'critical') => {
    const icon =
      type === 'freshness'
        ? ShieldAlert
        : type === 'gas_threshold'
        ? AlertTriangle
        : type === 'communication'
        ? WifiOff
        : Info;

    const nodeClass =
      severity === 'critical'
        ? 'border-rose-500/60 bg-rose-500/20 text-rose-300'
        : severity === 'warning'
        ? 'border-amber-500/60 bg-amber-500/20 text-amber-300'
        : 'border-[#3E5C43] bg-[#203526] text-[#D4F366]';

    const badgeClass =
      severity === 'critical'
        ? 'border-rose-500/40 bg-rose-500/10 text-rose-300'
        : severity === 'warning'
        ? 'border-amber-500/40 bg-amber-500/10 text-amber-300'
        : 'border-[#3E5C43] bg-[#1C3022] text-[#D4F366]';

    return { Icon: icon, nodeClass, badgeClass };
  };

  const filterButtons: { id: 'all' | AlertType; label: string }[] = [
    { id: 'all', label: 'All Events' },
    { id: 'freshness', label: 'Freshness Changes' },
    { id: 'gas_threshold', label: 'Gas Thresholds' },
    { id: 'storage_mode', label: 'Storage Changes' },
    { id: 'communication', label: 'Communication' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-[28px] font-bold tracking-tight text-white">Alerts</h1>
          <p className="mt-1 text-[14px] text-[#8EA295]">
            Chronological timeline of real freshness condition transitions, gas threshold events,
            and sensor communication alerts.
          </p>
        </div>

        {alerts.length > 0 && (
          <button
            type="button"
            onClick={clearAlerts}
            className="inline-flex items-center gap-2 self-start rounded-xl border border-[#2D4435] bg-[#14231A] px-3.5 py-2 text-[12.5px] font-medium text-[#C8D4CC] transition-colors hover:border-[#3F5D44] hover:text-white"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Clear Timeline</span>
          </button>
        )}
      </div>

      {/* Filter Pills */}
      <div className="flex flex-wrap gap-2">
        {filterButtons.map((btn) => {
          const active = filterType === btn.id;
          return (
            <button
              key={btn.id}
              type="button"
              onClick={() => setFilterType(btn.id)}
              className={`rounded-full border px-4 py-1.5 text-[12.5px] font-medium transition-colors ${
                active
                  ? 'border-[#3E5C43] bg-[#1D3123] text-[#D4F366]'
                  : 'border-[#23382A] bg-[#122017] text-[#9BB0A2] hover:text-white'
              }`}
            >
              {btn.label}
            </button>
          );
        })}
      </div>

      {/* Timeline Content */}
      {filteredAlerts.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-[#273E2F] bg-[#112017]/80 px-6 py-16 text-center">
          <div className="mb-4 flex h-13 w-13 items-center justify-center rounded-2xl border border-[#2C4434] bg-[#16261C] text-[#8EA295]">
            <Bell className="h-6 w-6" />
          </div>
          <h2 className="text-[16px] font-semibold text-white">No alerts recorded yet.</h2>
          <p className="mt-1.5 max-w-md text-[13px] leading-relaxed text-[#7E9486]">
            No dummy or placeholder alerts are generated. Events will appear along this timeline
            once live ESP32 sensor thresholds or condition transitions occur.
          </p>
        </div>
      ) : (
        <div className="relative pl-6 sm:pl-8">
          {/* Vertical Timeline Spine */}
          <div className="absolute bottom-3 left-[15px] top-3 w-px bg-[#263C2E] sm:left-[19px]" />

          <div className="space-y-5">
            {filteredAlerts.map((alert) => {
              const { Icon, nodeClass, badgeClass } = getAlertMeta(alert.type, alert.severity);
              return (
                <div key={alert.id} className="relative">
                  {/* Timeline Node */}
                  <div
                    className={`absolute -left-6 top-4 flex h-8 w-8 items-center justify-center rounded-full border sm:-left-8 sm:h-9 sm:w-9 ${nodeClass}`}
                  >
                    <Icon className="h-4 w-4" />
                  </div>

                  {/* Timeline Entry */}
                  <div className="ml-4 rounded-2xl border border-[#23382A] bg-[#14231A]/95 p-5 transition-colors hover:border-[#34503D]">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <h3 className="text-[15px] font-semibold text-white">{alert.title}</h3>
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-[10.5px] font-semibold uppercase ${badgeClass}`}
                        >
                          {alert.severity}
                        </span>
                      </div>
                      <span className="text-[12px] text-[#8EA295]">
                        {new Date(alert.timestamp).toLocaleString()}
                      </span>
                    </div>

                    <p className="mt-2 text-[13.5px] leading-relaxed text-[#A7B9AE]">
                      {alert.message}
                    </p>

                    <div className="mt-2.5 text-[11.5px] text-[#789080]">
                      Storage Context: {STORAGE_MODES[alert.storageMode].shortName}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
