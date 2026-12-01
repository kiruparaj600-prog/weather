import React from 'react';
import { UnitSystem } from '../types/weather';
import { degreesToCardinal, formatSpeed } from '../services/weatherApi';

interface WindCompassProps {
  directionDeg: number;
  windSpeed: number;
  windGusts: number;
  unit: UnitSystem;
}

export const WindCompass: React.FC<WindCompassProps> = ({
  directionDeg,
  windSpeed,
  windGusts,
  unit,
}) => {
  const cardinal = degreesToCardinal(directionDeg);
  const gustRatio = windSpeed > 1 ? (windGusts / windSpeed).toFixed(2) : '1.00';

  return (
    <div className="flex flex-col justify-between bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5">
      <div className="flex items-baseline justify-between gap-2 mb-3">
        <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
          Wind Vector
        </span>
        <span className="font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
          {Math.round(directionDeg)}° {cardinal}
        </span>
      </div>

      <div className="flex items-center justify-center my-1">
        <svg
          viewBox="0 0 140 140"
          className="w-32 h-32 text-slate-300 dark:text-slate-700"
          role="img"
          aria-label={`Wind blowing from ${cardinal} at ${Math.round(directionDeg)} degrees`}
        >
          {/* Outer compass ring */}
          <circle
            cx="70"
            cy="70"
            r="56"
            fill="none"
            stroke="currentColor"
            strokeWidth="1"
          />
          <circle
            cx="70"
            cy="70"
            r="42"
            fill="none"
            stroke="currentColor"
            strokeWidth="0.75"
            strokeDasharray="2 3"
          />

          {/* Degree tick marks */}
          {Array.from({ length: 24 }).map((_, i) => {
            const angle = (i * 15 * Math.PI) / 180;
            const isMajor = i % 6 === 0;
            const r1 = isMajor ? 50 : 53;
            const r2 = 56;
            const x1 = 70 + r1 * Math.sin(angle);
            const y1 = 70 - r1 * Math.cos(angle);
            const x2 = 70 + r2 * Math.sin(angle);
            const y2 = 70 - r2 * Math.cos(angle);
            return (
              <line
                key={i}
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke="currentColor"
                strokeWidth={isMajor ? 1.5 : 0.75}
              />
            );
          })}

          {/* Cardinal Labels */}
          <text
            x="70"
            y="10"
            textAnchor="middle"
            className="fill-slate-600 dark:fill-slate-300 text-[9px] font-mono font-semibold"
          >
            N
          </text>
          <text
            x="133"
            y="73"
            textAnchor="middle"
            className="fill-slate-400 dark:fill-slate-500 text-[9px] font-mono"
          >
            E
          </text>
          <text
            x="70"
            y="136"
            textAnchor="middle"
            className="fill-slate-400 dark:fill-slate-500 text-[9px] font-mono"
          >
            S
          </text>
          <text
            x="7"
            y="73"
            textAnchor="middle"
            className="fill-slate-400 dark:fill-slate-500 text-[9px] font-mono"
          >
            W
          </text>

          {/* Rotating Bearing Needle (meteorological convention: points into origin direction) */}
          <g transform={`rotate(${directionDeg} 70 70)`}>
            <line
              x1="70"
              y1="22"
              x2="70"
              y2="112"
              className="stroke-sky-600 dark:stroke-sky-400"
              strokeWidth="1.75"
            />
            <polygon
              points="70,18 65.5,31 74.5,31"
              className="fill-sky-600 dark:fill-sky-400"
            />
            <circle
              cx="70"
              cy="112"
              r="3"
              className="fill-white dark:fill-slate-900 stroke-sky-600 dark:stroke-sky-400"
              strokeWidth="1.5"
            />
          </g>

          {/* Center Pivot */}
          <circle
            cx="70"
            cy="70"
            r="14"
            className="fill-slate-50 dark:fill-slate-950 stroke-slate-200 dark:stroke-slate-800"
            strokeWidth="1"
          />
          <text
            x="70"
            y="73"
            textAnchor="middle"
            className="fill-slate-900 dark:fill-slate-100 text-[10px] font-mono font-semibold"
          >
            {cardinal}
          </text>
        </svg>
      </div>

      <div className="grid grid-cols-3 gap-2 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs">
        <div>
          <div className="text-slate-500 dark:text-slate-400">Sustained</div>
          <div className="font-mono font-medium text-slate-900 dark:text-slate-100 tabular-nums mt-0.5">
            {formatSpeed(windSpeed, unit)}
          </div>
        </div>
        <div>
          <div className="text-slate-500 dark:text-slate-400">Gusts</div>
          <div className="font-mono font-medium text-slate-900 dark:text-slate-100 tabular-nums mt-0.5">
            {formatSpeed(windGusts, unit)}
          </div>
        </div>
        <div className="text-right">
          <div className="text-slate-500 dark:text-slate-400">Gust Factor</div>
          <div className="font-mono font-medium text-slate-900 dark:text-slate-100 tabular-nums mt-0.5">
            {gustRatio}×
          </div>
        </div>
      </div>
    </div>
  );
};
