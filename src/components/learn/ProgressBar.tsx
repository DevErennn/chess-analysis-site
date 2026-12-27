import React from 'react';
import { pct } from '../../i18n';

interface ProgressBarProps {
  label: string;
  percent: number;
}

export const ProgressBar: React.FC<ProgressBarProps> = ({ label, percent }) => (
  <div className="space-y-1.5">
    <div className="flex items-baseline justify-between gap-3 text-xs">
      <span className="text-gray-300">{label}</span>
      <strong className="text-white tabular-nums">{pct(percent)}</strong>
    </div>
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={percent}
      className="h-2 rounded-full bg-chess-border overflow-hidden"
    >
      <div className="h-full rounded-full bg-chess-accent transition-[width] duration-500" style={{ width: `${percent}%` }} />
    </div>
  </div>
);
