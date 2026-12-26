import React from 'react';
import { FreshnessCondition } from '../types/smartveg';

interface FreshnessRingProps {
  percentage: number | null;
  condition: FreshnessCondition | null;
  sampleCount: number;
  requiredSamples: number;
}

export const FreshnessRing: React.FC<FreshnessRingProps> = ({
  percentage,
  condition,
  sampleCount,
  requiredSamples,
}) => {
  const radius = 58;
  const strokeWidth = 10;
  const circumference = 2 * Math.PI * radius;
  const hasScore = percentage !== null && condition !== null;
  const clamped = hasScore ? Math.max(0, Math.min(100, percentage)) : 0;
  const dashOffset = circumference - (clamped / 100) * circumference;

  const strokeColor = !hasScore
    ? '#2A4032'
    : condition === 'Fresh'
    ? '#D4F366'
    : condition === 'Medium'
    ? '#FBBF24'
    : '#FB7185';

  const glowColor = !hasScore
    ? 'transparent'
    : condition === 'Fresh'
    ? 'rgba(212, 243, 102, 0.35)'
    : condition === 'Medium'
    ? 'rgba(251, 191, 36, 0.3)'
    : 'rgba(251, 113, 133, 0.3)';

  return (
    <div className="relative flex h-[156px] w-[156px] shrink-0 items-center justify-center">
      <svg className="h-full w-full -rotate-90" viewBox="0 0 144 144" aria-hidden="true">
        <circle
          cx="72"
          cy="72"
          r={radius}
          fill="none"
          stroke="#1D3024"
          strokeWidth={strokeWidth}
        />
        {hasScore && (
          <circle
            cx="72"
            cy="72"
            r={radius}
            fill="none"
            stroke={strokeColor}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
            style={{
              transition: 'stroke-dashoffset 0.7s cubic-bezier(0.22, 1, 0.36, 1)',
              filter: `drop-shadow(0 0 8px ${glowColor})`,
            }}
          />
        )}
      </svg>

      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        {hasScore ? (
          <>
            <span className="text-[30px] font-bold leading-none tracking-tight text-white">
              {percentage}%
            </span>
            <span
              className="mt-1 text-[11px] font-semibold uppercase tracking-[0.08em]"
              style={{ color: strokeColor }}
            >
              {condition}
            </span>
          </>
        ) : (
          <>
            <span className="text-[24px] font-bold leading-none text-[#7E9486]">—</span>
            <span className="mt-1.5 text-[11px] font-medium text-[#8EA295]">
              {sampleCount}/{requiredSamples} samples
            </span>
          </>
        )}
      </div>
    </div>
  );
};
