import React from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { SensorReading } from '../types/smartveg';

interface GasAreaChartProps {
  title: string;
  subtitle: string;
  data: SensorReading[];
  emptyMessage?: string;
}

export const GasAreaChart: React.FC<GasAreaChartProps> = ({
  title,
  subtitle,
  data,
  emptyMessage = 'Awaiting valid ESP32 readings. Device not configured.',
}) => {
  const chartData = data.map((item) => ({
    time: new Date(item.timestamp).toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    }),
    gas: item.gas,
  }));

  return (
    <div className="rounded-2xl border border-[#23382A] bg-[#14231A]/90 p-5 transition-colors hover:border-[#324E3B]">
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <h3 className="text-[15px] font-semibold text-white">{title}</h3>
          <p className="mt-0.5 text-[12.5px] text-[#8EA295]">{subtitle}</p>
        </div>
        <span className="rounded-full border border-[#2C4434] bg-[#0F1B14] px-3 py-1 text-[11px] font-medium text-[#D4F366]">
          raw ADC
        </span>
      </div>

      {chartData.length === 0 ? (
        <div className="flex h-[225px] flex-col items-center justify-center rounded-xl border border-dashed border-[#273E2F] bg-[#0F1B14]/70 px-4 text-center">
          <div className="text-[13px] font-medium text-[#C8D4CC]">No Gas Telemetry Yet</div>
          <p className="mt-1 max-w-xs text-[12px] text-[#789080]">{emptyMessage}</p>
        </div>
      ) : (
        <div className="h-[225px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData} margin={{ top: 10, right: 12, left: -12, bottom: 0 }}>
              <defs>
                <linearGradient id="gasLimeFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#D4F366" stopOpacity={0.35} />
                  <stop offset="95%" stopColor="#D4F366" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke="#1F3226" strokeDasharray="3 3" vertical={false} />
              <XAxis
                dataKey="time"
                stroke="#6F8577"
                tick={{ fill: '#8EA295', fontSize: 11 }}
                tickLine={false}
                axisLine={{ stroke: '#23382A' }}
              />
              <YAxis
                stroke="#6F8577"
                tick={{ fill: '#8EA295', fontSize: 11 }}
                tickLine={false}
                axisLine={false}
                width={46}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#0B150F',
                  border: '1px solid #35503E',
                  borderRadius: '12px',
                  fontSize: '12px',
                  color: '#F2F6F3',
                }}
                formatter={(value: number) => [`${value} raw ADC`, 'MQ-135 Gas']}
              />
              <Area
                type="monotone"
                dataKey="gas"
                stroke="#D4F366"
                strokeWidth={2.4}
                fill="url(#gasLimeFill)"
                dot={{ r: 3, fill: '#D4F366', stroke: '#0F1B14', strokeWidth: 1.5 }}
                activeDot={{ r: 5.5, fill: '#D4F366' }}
                isAnimationActive={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
};

interface DualClimateChartProps {
  title: string;
  subtitle: string;
  data: SensorReading[];
  emptyMessage?: string;
}

export const DualClimateChart: React.FC<DualClimateChartProps> = ({
  title,
  subtitle,
  data,
  emptyMessage = 'Awaiting valid DHT22 readings. Device not configured.',
}) => {
  const chartData = data.map((item) => ({
    time: new Date(item.timestamp).toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    }),
    temperature: item.temperature,
    humidity: item.humidity,
  }));

  return (
    <div className="rounded-2xl border border-[#23382A] bg-[#14231A]/90 p-5 transition-colors hover:border-[#324E3B]">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-[15px] font-semibold text-white">{title}</h3>
          <p className="mt-0.5 text-[12.5px] text-[#8EA295]">{subtitle}</p>
        </div>
        <div className="flex items-center gap-2 text-[11px] font-medium">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#2C4434] bg-[#0F1B14] px-2.5 py-1 text-[#6EE7B7]">
            <span className="h-2 w-2 rounded-full bg-[#6EE7B7]" />
            Temp (°C)
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#2C4434] bg-[#0F1B14] px-2.5 py-1 text-[#7DD3FC]">
            <span className="h-2 w-2 rounded-full bg-[#7DD3FC]" />
            RH (%RH)
          </span>
        </div>
      </div>

      {chartData.length === 0 ? (
        <div className="flex h-[225px] flex-col items-center justify-center rounded-xl border border-dashed border-[#273E2F] bg-[#0F1B14]/70 px-4 text-center">
          <div className="text-[13px] font-medium text-[#C8D4CC]">No Climate Telemetry Yet</div>
          <p className="mt-1 max-w-xs text-[12px] text-[#789080]">{emptyMessage}</p>
        </div>
      ) : (
        <div className="h-[225px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData} margin={{ top: 10, right: 12, left: -12, bottom: 0 }}>
              <defs>
                <linearGradient id="tempFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#6EE7B7" stopOpacity={0.28} />
                  <stop offset="95%" stopColor="#6EE7B7" stopOpacity={0.02} />
                </linearGradient>
                <linearGradient id="humidityFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#7DD3FC" stopOpacity={0.25} />
                  <stop offset="95%" stopColor="#7DD3FC" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke="#1F3226" strokeDasharray="3 3" vertical={false} />
              <XAxis
                dataKey="time"
                stroke="#6F8577"
                tick={{ fill: '#8EA295', fontSize: 11 }}
                tickLine={false}
                axisLine={{ stroke: '#23382A' }}
              />
              <YAxis
                stroke="#6F8577"
                tick={{ fill: '#8EA295', fontSize: 11 }}
                tickLine={false}
                axisLine={false}
                width={42}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#0B150F',
                  border: '1px solid #35503E',
                  borderRadius: '12px',
                  fontSize: '12px',
                  color: '#F2F6F3',
                }}
                formatter={(value: number, name: string) =>
                  name === 'temperature'
                    ? [`${value} °C`, 'Temperature']
                    : [`${value} %RH`, 'Humidity']
                }
              />
              <Area
                type="monotone"
                dataKey="temperature"
                stroke="#6EE7B7"
                strokeWidth={2.2}
                fill="url(#tempFill)"
                dot={{ r: 2.5, fill: '#6EE7B7' }}
                isAnimationActive={false}
              />
              <Area
                type="monotone"
                dataKey="humidity"
                stroke="#7DD3FC"
                strokeWidth={2.2}
                fill="url(#humidityFill)"
                dot={{ r: 2.5, fill: '#7DD3FC' }}
                isAnimationActive={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
};
