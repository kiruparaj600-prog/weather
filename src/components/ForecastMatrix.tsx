import React from 'react';
import { DailyPoint, UnitSystem } from '../types/weather';
import {
  degreesToCardinal,
  describeWmoCode,
  formatPrecip,
  formatSpeed,
  formatTemp,
} from '../services/weatherApi';

interface ForecastMatrixProps {
  daily: DailyPoint[];
  unit: UnitSystem;
  selectedDate: string | null;
  onSelectDate: (date: string) => void;
}

export const ForecastMatrix: React.FC<ForecastMatrixProps> = ({
  daily,
  unit,
  selectedDate,
  onSelectDate,
}) => {
  if (!daily.length) return null;

  const globalMin = Math.min(...daily.map((d) => d.tempMin));
  const globalMax = Math.max(...daily.map((d) => d.tempMax));
  const totalSpan = Math.max(1, globalMax - globalMin);

  return (
    <section
      id="matrix"
      className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-6 py-5 border-b border-slate-100 dark:border-slate-800">
        <div>
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100 tracking-tight">
            7-Day Comparative Matrix
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Select any day row to isolate its 24-hour curve in the Time-Series Analyzer above.
          </p>
        </div>
        <span className="font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
          Weekly Spread: {formatTemp(globalMin, unit, 0)} to {formatTemp(globalMax, unit, 0)}
        </span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 text-xs font-medium text-slate-500 dark:text-slate-400">
              <th className="py-3 pl-6 pr-3 whitespace-nowrap">Date</th>
              <th className="py-3 px-3 whitespace-nowrap">Condition</th>
              <th className="py-3 px-3 whitespace-nowrap">Thermal Span</th>
              <th className="py-3 px-3 text-right whitespace-nowrap">Diurnal ΔT</th>
              <th className="py-3 px-3 text-right whitespace-nowrap">Precip Risk</th>
              <th className="py-3 px-3 text-right whitespace-nowrap">Wind / Gust</th>
              <th className="py-3 px-3 text-right whitespace-nowrap">UV Peak</th>
              <th className="py-3 pl-3 pr-6 text-right whitespace-nowrap">Daylight</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
            {daily.map((day, idx) => {
              const cond = describeWmoCode(day.weatherCode);
              const leftPct = ((day.tempMin - globalMin) / totalSpan) * 100;
              const widthPct = Math.max(
                4,
                ((day.tempMax - day.tempMin) / totalSpan) * 100
              );
              const diurnal =
                unit === 'metric'
                  ? day.tempMax - day.tempMin
                  : (day.tempMax - day.tempMin) * 1.8;
              const isSelected = selectedDate === day.date;
              const dateLabel =
                idx === 0
                  ? 'Today'
                  : new Date(`${day.date}T12:00:00`).toLocaleDateString(undefined, {
                      weekday: 'short',
                      month: 'short',
                      day: 'numeric',
                    });

              return (
                <tr
                  key={day.date}
                  onClick={() => onSelectDate(day.date)}
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSelectDate(day.date);
                    }
                  }}
                  className={`cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-sky-600 ${
                    isSelected
                      ? 'bg-sky-50/70 dark:bg-sky-950/30'
                      : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                  }`}
                >
                  <td className="py-3.5 pl-6 pr-3 whitespace-nowrap">
                    <div className="font-medium text-slate-900 dark:text-slate-100">
                      {dateLabel}
                    </div>
                    <div className="font-mono text-xs text-slate-400 dark:text-slate-500 tabular-nums">
                      {day.date}
                    </div>
                  </td>
                  <td className="py-3.5 px-3 whitespace-nowrap text-slate-700 dark:text-slate-300">
                    {cond.label}
                  </td>
                  <td className="py-3.5 px-3 min-w-[200px]">
                    <div className="flex items-center gap-2.5 font-mono text-xs tabular-nums">
                      <span className="w-11 text-right text-slate-500 dark:text-slate-400">
                        {formatTemp(day.tempMin, unit, 0)}
                      </span>
                      <div className="relative flex-1 h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                        <div
                          className="absolute top-0 bottom-0 rounded-full bg-gradient-to-r from-sky-500 to-amber-500"
                          style={{
                            left: `${leftPct}%`,
                            width: `${widthPct}%`,
                          }}
                        />
                      </div>
                      <span className="w-11 text-slate-900 dark:text-slate-100 font-medium">
                        {formatTemp(day.tempMax, unit, 0)}
                      </span>
                    </div>
                  </td>
                  <td className="py-3.5 px-3 text-right font-mono text-xs text-slate-600 dark:text-slate-300 tabular-nums whitespace-nowrap">
                    ±{diurnal.toFixed(1)}°
                  </td>
                  <td className="py-3.5 px-3 text-right font-mono text-xs tabular-nums whitespace-nowrap">
                    <span
                      className={
                        day.precipitationProbabilityMax >= 60
                          ? 'text-sky-600 dark:text-sky-400 font-medium'
                          : 'text-slate-600 dark:text-slate-400'
                      }
                    >
                      {day.precipitationProbabilityMax}%
                    </span>
                    <span className="text-slate-400 dark:text-slate-500 ml-1.5">
                      ({formatPrecip(day.precipitationSum, unit)})
                    </span>
                  </td>
                  <td className="py-3.5 px-3 text-right font-mono text-xs text-slate-600 dark:text-slate-300 tabular-nums whitespace-nowrap">
                    {formatSpeed(day.windSpeedMax, unit)} /{' '}
                    <span className="text-slate-400 dark:text-slate-500">
                      {formatSpeed(day.windGustsMax, unit)}
                    </span>{' '}
                    <span className="text-slate-400 dark:text-slate-500">
                      {degreesToCardinal(day.windDirectionDominant)}
                    </span>
                  </td>
                  <td className="py-3.5 px-3 text-right font-mono text-xs tabular-nums whitespace-nowrap">
                    <span
                      className={
                        day.uvIndexMax >= 8
                          ? 'text-rose-600 dark:text-rose-400 font-medium'
                          : day.uvIndexMax >= 6
                          ? 'text-amber-600 dark:text-amber-400 font-medium'
                          : 'text-slate-600 dark:text-slate-300'
                      }
                    >
                      {day.uvIndexMax.toFixed(1)}
                    </span>
                  </td>
                  <td className="py-3.5 pl-3 pr-6 text-right font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap">
                    {day.sunrise.slice(11, 16)} – {day.sunset.slice(11, 16)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
};
