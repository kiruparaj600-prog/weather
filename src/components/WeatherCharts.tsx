import React, { useMemo, useRef, useState } from 'react';
import { AnalysisLens, HourlyPoint, UnitSystem } from '../types/weather';
import {
  convertSpeedValue,
  convertTempValue,
  formatPrecip,
  formatPressure,
  formatSpeed,
  formatTemp,
} from '../services/weatherApi';

interface WeatherChartsProps {
  hourly: HourlyPoint[];
  currentTime: string;
  unit: UnitSystem;
  selectedDate: string | null;
  onClearSelectedDate: () => void;
}

type Horizon = '24h' | '48h' | '72h';

interface ChartTick {
  y: number;
  label: string;
}

interface ChartPath {
  d: string;
  stroke: string;
  strokeWidth: number;
  dashed: boolean;
  area?: string;
}

interface ChartBar {
  x: number;
  y: number;
  w: number;
  h: number;
  color: string;
}

interface ChartModel {
  primaryLabel: string;
  secondaryLabel: string;
  ticksLeft: ChartTick[];
  ticksRight: ChartTick[];
  paths: ChartPath[];
  bars: ChartBar[];
  getX: (i: number) => number;
  legend: { name: string; color: string; dashed: boolean }[];
}

const LENS_OPTIONS: { id: AnalysisLens; label: string }[] = [
  { id: 'thermal', label: 'Thermal & Dew Point' },
  { id: 'moisture', label: 'Moisture & Precip' },
  { id: 'dynamics', label: 'Wind & Pressure' },
  { id: 'radiation', label: 'Solar & UV Profile' },
];

export const WeatherCharts: React.FC<WeatherChartsProps> = ({
  hourly,
  currentTime,
  unit,
  selectedDate,
  onClearSelectedDate,
}) => {
  const [lens, setLens] = useState<AnalysisLens>('thermal');
  const [horizon, setHorizon] = useState<Horizon>('48h');
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);

  const visiblePoints = useMemo(() => {
    if (!hourly.length) return [];
    if (selectedDate) {
      const daySlice = hourly.filter((h) => h.time.startsWith(selectedDate));
      if (daySlice.length) return daySlice;
    }
    const prefix = currentTime.slice(0, 13);
    const startIdx = Math.max(
      0,
      hourly.findIndex((p) => p.time.startsWith(prefix))
    );
    const count = horizon === '24h' ? 24 : horizon === '48h' ? 48 : 72;
    return hourly.slice(startIdx, startIdx + count);
  }, [hourly, currentTime, horizon, selectedDate]);

  // SVG Layout dimensions
  const width = 920;
  const height = 310;
  const padLeft = 52;
  const padRight = 52;
  const padTop = 24;
  const padBottom = 38;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const chartModel = useMemo<ChartModel | null>(() => {
    if (visiblePoints.length < 2) return null;
    const n = visiblePoints.length;
    const getX = (i: number) => padLeft + (i / (n - 1)) * plotW;

    if (lens === 'thermal') {
      const temps = visiblePoints.map((p) => convertTempValue(p.temperature, unit));
      const apparent = visiblePoints.map((p) =>
        convertTempValue(p.apparentTemperature, unit)
      );
      const dews = visiblePoints.map((p) => convertTempValue(p.dewPoint, unit));
      const allVals = [...temps, ...apparent, ...dews];
      const rawMin = Math.min(...allVals);
      const rawMax = Math.max(...allVals);
      const pad = Math.max(2, (rawMax - rawMin) * 0.14);
      const minY = Math.floor(rawMin - pad);
      const maxY = Math.ceil(rawMax + pad);
      const span = Math.max(1, maxY - minY);
      const getY = (v: number) => padTop + ((maxY - v) / span) * plotH;

      const makePath = (arr: number[]) =>
        arr
          .map((v, i) => `${i === 0 ? 'M' : 'L'} ${getX(i).toFixed(1)} ${getY(v).toFixed(1)}`)
          .join(' ');

      const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => ({
        val: minY + span * t,
        y: getY(minY + span * t),
      }));

      return {
        primaryLabel: `Temp (${unit === 'metric' ? '°C' : '°F'})`,
        secondaryLabel: 'Dew Point',
        ticksLeft: ticks.map((t) => ({
          y: t.y,
          label: `${t.val.toFixed(0)}°`,
        })),
        ticksRight: [],
        paths: [
          {
            d: makePath(temps),
            stroke: '#0284C7',
            strokeWidth: 2.25,
            dashed: false,
            area: `${makePath(temps)} L ${getX(n - 1).toFixed(1)} ${padTop + plotH} L ${getX(0).toFixed(1)} ${padTop + plotH} Z`,
          },
          {
            d: makePath(apparent),
            stroke: '#D97706',
            strokeWidth: 1.5,
            dashed: true,
          },
          {
            d: makePath(dews),
            stroke: '#0D9488',
            strokeWidth: 1.75,
            dashed: false,
          },
        ],
        bars: [],
        getX,
        legend: [
          { name: 'Air Temperature', color: '#0284C7', dashed: false },
          { name: 'Apparent (Feels Like)', color: '#D97706', dashed: true },
          { name: 'Dew Point', color: '#0D9488', dashed: false },
        ],
      };
    }

    if (lens === 'moisture') {
      const probs = visiblePoints.map((p) => p.precipitationProbability);
      const hums = visiblePoints.map((p) => p.relativeHumidity);
      const precips = visiblePoints.map((p) =>
        unit === 'metric' ? p.precipitation : p.precipitation * 0.0393701
      );
      const maxPrecip = Math.max(unit === 'metric' ? 5 : 0.2, ...precips) * 1.25;

      const getYPercent = (v: number) => padTop + ((100 - v) / 100) * plotH;
      const getYPrecip = (v: number) =>
        padTop + ((maxPrecip - v) / maxPrecip) * plotH;

      const makePath = (arr: number[], fn: (v: number) => number) =>
        arr
          .map((v, i) => `${i === 0 ? 'M' : 'L'} ${getX(i).toFixed(1)} ${fn(v).toFixed(1)}`)
          .join(' ');

      const barW = Math.max(2, plotW / n - 2);

      return {
        primaryLabel: 'Percent (%)',
        secondaryLabel: unit === 'metric' ? 'Rain (mm)' : 'Rain (in)',
        ticksLeft: [0, 25, 50, 75, 100].map((v) => ({
          y: getYPercent(v),
          label: `${v}%`,
        })),
        ticksRight: [0, 0.5, 1].map((t) => ({
          y: getYPrecip(maxPrecip * t),
          label: `${(maxPrecip * t).toFixed(unit === 'metric' ? 1 : 2)}`,
        })),
        paths: [
          {
            d: makePath(probs, getYPercent),
            stroke: '#0284C7',
            strokeWidth: 2,
            dashed: false,
          },
          {
            d: makePath(hums, getYPercent),
            stroke: '#64748B',
            strokeWidth: 1.5,
            dashed: true,
          },
        ],
        bars: precips.map((val, i) => {
          const y = getYPrecip(val);
          return {
            x: getX(i) - barW / 2,
            y,
            w: barW,
            h: Math.max(0, padTop + plotH - y),
            color: 'rgba(14, 165, 233, 0.35)',
          };
        }),
        getX,
        legend: [
          { name: 'Precip Probability (%)', color: '#0284C7', dashed: false },
          { name: 'Relative Humidity (%)', color: '#64748B', dashed: true },
          { name: `Accumulation (${unit === 'metric' ? 'mm' : 'in'})`, color: '#38BDF8', dashed: false },
        ],
      };
    }

    if (lens === 'dynamics') {
      const winds = visiblePoints.map((p) => convertSpeedValue(p.windSpeed, unit));
      const gusts = visiblePoints.map((p) => convertSpeedValue(p.windGusts, unit));
      const pressures = visiblePoints.map((p) =>
        unit === 'metric' ? p.surfacePressure : p.surfacePressure * 0.02953
      );

      const maxWind = Math.ceil(Math.max(20, ...winds, ...gusts) * 1.15);
      const minPres = Math.min(...pressures);
      const maxPres = Math.max(...pressures);
      const presPad = unit === 'metric' ? 3 : 0.1;
      const pMin = minPres - presPad;
      const pMax = maxPres + presPad;
      const pSpan = Math.max(0.05, pMax - pMin);

      const getYWind = (v: number) => padTop + ((maxWind - v) / maxWind) * plotH;
      const getYPres = (v: number) => padTop + ((pMax - v) / pSpan) * plotH;

      const makePath = (arr: number[], fn: (v: number) => number) =>
        arr
          .map((v, i) => `${i === 0 ? 'M' : 'L'} ${getX(i).toFixed(1)} ${fn(v).toFixed(1)}`)
          .join(' ');

      return {
        primaryLabel: unit === 'metric' ? 'Wind (km/h)' : 'Wind (mph)',
        secondaryLabel: unit === 'metric' ? 'Pressure (hPa)' : 'Pressure (inHg)',
        ticksLeft: [0, 0.25, 0.5, 0.75, 1].map((t) => ({
          y: getYWind(maxWind * t),
          label: `${(maxWind * t).toFixed(0)}`,
        })),
        ticksRight: [0, 0.5, 1].map((t) => ({
          y: getYPres(pMin + pSpan * t),
          label: `${(pMin + pSpan * t).toFixed(unit === 'metric' ? 0 : 2)}`,
        })),
        paths: [
          {
            d: makePath(winds, getYWind),
            stroke: '#0284C7',
            strokeWidth: 2,
            dashed: false,
          },
          {
            d: makePath(gusts, getYWind),
            stroke: '#0EA5E9',
            strokeWidth: 1.5,
            dashed: true,
          },
          {
            d: makePath(pressures, getYPres),
            stroke: '#D97706',
            strokeWidth: 2,
            dashed: false,
          },
        ],
        bars: [],
        getX,
        legend: [
          { name: 'Wind Speed', color: '#0284C7', dashed: false },
          { name: 'Wind Gusts', color: '#0EA5E9', dashed: true },
          { name: 'Surface Pressure', color: '#D97706', dashed: false },
        ],
      };
    }

    // Radiation lens
    const solar = visiblePoints.map((p) => p.shortwaveRadiation);
    const uv = visiblePoints.map((p) => p.uvIndex);
    const clouds = visiblePoints.map((p) => p.cloudCover);
    const maxSolar = Math.max(400, ...solar) * 1.1;
    const maxUv = Math.max(8, ...uv) * 1.15;

    const getYSolar = (v: number) => padTop + ((maxSolar - v) / maxSolar) * plotH;
    const getYUv = (v: number) => padTop + ((maxUv - v) / maxUv) * plotH;
    const getYCloud = (v: number) => padTop + ((100 - v) / 100) * plotH;

    const makePath = (arr: number[], fn: (v: number) => number) =>
      arr
        .map((v, i) => `${i === 0 ? 'M' : 'L'} ${getX(i).toFixed(1)} ${fn(v).toFixed(1)}`)
        .join(' ');

    return {
      primaryLabel: 'Solar (W/m²)',
      secondaryLabel: 'UV / Cloud',
      ticksLeft: [0, 0.25, 0.5, 0.75, 1].map((t) => ({
        y: getYSolar(maxSolar * t),
        label: `${(maxSolar * t).toFixed(0)}`,
      })),
      ticksRight: [0, 0.5, 1].map((t) => ({
        y: getYUv(maxUv * t),
        label: `UV ${(maxUv * t).toFixed(0)}`,
      })),
      paths: [
        {
          d: makePath(solar, getYSolar),
          stroke: '#D97706',
          strokeWidth: 2.25,
          dashed: false,
          area: `${makePath(solar, getYSolar)} L ${getX(n - 1).toFixed(1)} ${padTop + plotH} L ${getX(0).toFixed(1)} ${padTop + plotH} Z`,
        },
        {
          d: makePath(uv, getYUv),
          stroke: '#E11D48',
          strokeWidth: 1.75,
          dashed: false,
        },
        {
          d: makePath(clouds, getYCloud),
          stroke: '#64748B',
          strokeWidth: 1.5,
          dashed: true,
        },
      ],
      bars: [],
      getX,
      legend: [
        { name: 'Shortwave Solar (W/m²)', color: '#D97706', dashed: false },
        { name: 'UV Index', color: '#E11D48', dashed: false },
        { name: 'Cloud Cover (%)', color: '#64748B', dashed: true },
      ],
    };
  }, [visiblePoints, lens, unit, plotW, plotH]);

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!svgRef.current || visiblePoints.length < 2) return;
    const rect = svgRef.current.getBoundingClientRect();
    const relX = ((e.clientX - rect.left) / rect.width) * width;
    const clamped = Math.max(padLeft, Math.min(padLeft + plotW, relX));
    const ratio = (clamped - padLeft) / plotW;
    const idx = Math.round(ratio * (visiblePoints.length - 1));
    setHoverIdx(Math.max(0, Math.min(visiblePoints.length - 1, idx)));
  };

  const activeIndex = hoverIdx !== null && visiblePoints[hoverIdx] ? hoverIdx : 0;
  const activePoint = visiblePoints[activeIndex];

  // X-axis tick indices (around 6-8 evenly spaced timestamps)
  const xTickIndices = useMemo(() => {
    const n = visiblePoints.length;
    if (n <= 1) return [];
    const step = Math.max(1, Math.floor(n / 6));
    const indices: number[] = [];
    for (let i = 0; i < n; i += step) {
      indices.push(i);
    }
    if (indices[indices.length - 1] !== n - 1 && n - 1 - indices[indices.length - 1] > 2) {
      indices.push(n - 1);
    }
    return indices;
  }, [visiblePoints]);

  return (
    <section
      id="time-series"
      className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-6"
    >
      {/* Chart Header & Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-slate-100 dark:border-slate-800">
        <div>
          <div className="flex items-center gap-3">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100 tracking-tight">
              Multi-Variable Time-Series Analyzer
            </h2>
            {selectedDate && (
              <button
                type="button"
                onClick={onClearSelectedDate}
                className="text-xs font-medium text-sky-600 dark:text-sky-400 hover:underline whitespace-nowrap shrink-0"
              >
                Inspecting {selectedDate} · Reset to Rolling Horizon
              </button>
            )}
          </div>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Scrub across hourly intervals to inspect atmospheric coupling and diurnal shifts.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Lens Selector */}
          <div
            role="tablist"
            aria-label="Analysis lens"
            className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg overflow-x-auto"
          >
            {LENS_OPTIONS.map((item) => (
              <button
                key={item.id}
                role="tab"
                type="button"
                aria-selected={lens === item.id}
                onClick={() => setLens(item.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  lens === item.id
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          {/* Horizon Selector */}
          {!selectedDate && (
            <div
              role="group"
              aria-label="Time horizon"
              className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg"
            >
              {(['24h', '48h', '72h'] as Horizon[]).map((h) => (
                <button
                  key={h}
                  type="button"
                  onClick={() => setHorizon(h)}
                  className={`px-2.5 py-1.5 text-xs font-mono font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    horizon === h
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  {h}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Live Probe Readout Strip */}
      {activePoint && (
        <div className="flex flex-wrap items-center justify-between gap-4 py-3.5 border-b border-slate-100 dark:border-slate-800 text-xs">
          <div className="flex items-center gap-2 font-mono text-slate-700 dark:text-slate-200 tabular-nums">
            <span className="font-semibold">
              {activePoint.time.slice(0, 10)} {activePoint.time.slice(11, 16)}
            </span>
            <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">
              ·
            </span>
            <span className="text-slate-500 dark:text-slate-400">
              {hoverIdx === null ? 'Current Interval' : 'Crosshair Probe'}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 font-mono tabular-nums">
            {lens === 'thermal' && (
              <>
                <span className="text-sky-600 dark:text-sky-400 font-medium">
                  Temp {formatTemp(activePoint.temperature, unit)}
                </span>
                <span className="text-amber-600 dark:text-amber-400">
                  Feels {formatTemp(activePoint.apparentTemperature, unit)}
                </span>
                <span className="text-teal-600 dark:text-teal-400">
                  Dew Pt {formatTemp(activePoint.dewPoint, unit)}
                </span>
              </>
            )}
            {lens === 'moisture' && (
              <>
                <span className="text-sky-600 dark:text-sky-400 font-medium">
                  Precip Prob {activePoint.precipitationProbability}%
                </span>
                <span className="text-slate-700 dark:text-slate-300">
                  Rain {formatPrecip(activePoint.precipitation, unit)}
                </span>
                <span className="text-slate-500 dark:text-slate-400">
                  RH {activePoint.relativeHumidity}%
                </span>
              </>
            )}
            {lens === 'dynamics' && (
              <>
                <span className="text-sky-600 dark:text-sky-400 font-medium">
                  Wind {formatSpeed(activePoint.windSpeed, unit)}
                </span>
                <span className="text-sky-500 dark:text-sky-300">
                  Gusts {formatSpeed(activePoint.windGusts, unit)}
                </span>
                <span className="text-amber-600 dark:text-amber-400">
                  Pressure {formatPressure(activePoint.surfacePressure, unit)}
                </span>
              </>
            )}
            {lens === 'radiation' && (
              <>
                <span className="text-amber-600 dark:text-amber-400 font-medium">
                  Solar {Math.round(activePoint.shortwaveRadiation)} W/m²
                </span>
                <span className="text-rose-600 dark:text-rose-400">
                  UV {activePoint.uvIndex.toFixed(1)}
                </span>
                <span className="text-slate-500 dark:text-slate-400">
                  Cloud {activePoint.cloudCover}%
                </span>
              </>
            )}
          </div>
        </div>
      )}

      {/* SVG Canvas */}
      {chartModel && (
        <div className="mt-4">
          <svg
            ref={svgRef}
            viewBox={`0 0 ${width} ${height}`}
            className="w-full h-auto select-none cursor-crosshair overflow-visible"
            onPointerMove={handlePointerMove}
            onPointerLeave={() => setHoverIdx(null)}
            role="img"
            aria-label="Meteorological time-series chart"
          >
            {/* Horizontal grid lines & Left Y labels */}
            {chartModel.ticksLeft.map((tick, idx) => (
              <g key={idx}>
                <line
                  x1={padLeft}
                  y1={tick.y}
                  x2={padLeft + plotW}
                  y2={tick.y}
                  className="stroke-slate-100 dark:stroke-slate-800"
                  strokeWidth="1"
                />
                <text
                  x={padLeft - 8}
                  y={tick.y + 3.5}
                  textAnchor="end"
                  className="fill-slate-400 dark:fill-slate-500 text-[10px] font-mono tabular-nums"
                >
                  {tick.label}
                </text>
              </g>
            ))}

            {/* Right Y labels */}
            {chartModel.ticksRight.map((tick, idx) => (
              <text
                key={idx}
                x={padLeft + plotW + 8}
                y={tick.y + 3.5}
                textAnchor="start"
                className="fill-slate-400 dark:fill-slate-500 text-[10px] font-mono tabular-nums"
              >
                {tick.label}
              </text>
            ))}

            {/* Axis Unit Captions */}
            <text
              x={padLeft}
              y={12}
              className="fill-slate-400 dark:fill-slate-500 text-[10px] font-mono"
            >
              {chartModel.primaryLabel}
            </text>
            {chartModel.ticksRight.length > 0 && (
              <text
                x={padLeft + plotW}
                y={12}
                textAnchor="end"
                className="fill-slate-400 dark:fill-slate-500 text-[10px] font-mono"
              >
                {chartModel.secondaryLabel}
              </text>
            )}

            {/* Precipitation Bars (if any) */}
            {chartModel.bars.map((b, i) => (
              <rect
                key={i}
                x={b.x}
                y={b.y}
                width={b.w}
                height={b.h}
                fill={b.color}
                rx="1"
              />
            ))}

            {/* Line Series */}
            {chartModel.paths.map((p, idx) => (
              <g key={idx}>
                {p.area && (
                  <path
                    d={p.area}
                    fill={p.stroke}
                    fillOpacity="0.08"
                  />
                )}
                <path
                  d={p.d}
                  fill="none"
                  stroke={p.stroke}
                  strokeWidth={p.strokeWidth}
                  strokeDasharray={p.dashed ? '4 3' : undefined}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </g>
            ))}

            {/* Midnight Vertical Separators */}
            {visiblePoints.map((pt, i) =>
              pt.time.endsWith('00:00') && i > 0 ? (
                <line
                  key={pt.time}
                  x1={chartModel.getX(i)}
                  y1={padTop}
                  x2={chartModel.getX(i)}
                  y2={padTop + plotH}
                  className="stroke-slate-200 dark:stroke-slate-800"
                  strokeWidth="1"
                  strokeDasharray="2 3"
                />
              ) : null
            )}

            {/* X-Axis Timestamps */}
            {xTickIndices.map((idx) => {
              const pt = visiblePoints[idx];
              const x = chartModel.getX(idx);
              const dayLabel = new Date(pt.time).toLocaleDateString(undefined, {
                weekday: 'short',
              });
              const hourLabel = pt.time.slice(11, 16);
              return (
                <text
                  key={pt.time}
                  x={x}
                  y={padTop + plotH + 20}
                  textAnchor="middle"
                  className="fill-slate-400 dark:fill-slate-500 text-[10px] font-mono tabular-nums"
                >
                  {dayLabel} {hourLabel}
                </text>
              );
            })}

            {/* Interactive Crosshair */}
            {hoverIdx !== null && activePoint && (
              <g>
                <line
                  x1={chartModel.getX(activeIndex)}
                  y1={padTop}
                  x2={chartModel.getX(activeIndex)}
                  y2={padTop + plotH}
                  className="stroke-slate-400 dark:stroke-slate-500"
                  strokeWidth="1"
                />
                <circle
                  cx={chartModel.getX(activeIndex)}
                  cy={padTop + plotH}
                  r="3"
                  className="fill-slate-900 dark:fill-slate-100"
                />
              </g>
            )}
          </svg>

          {/* Legend */}
          <div className="flex flex-wrap items-center gap-6 pt-3 mt-1 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-400">
            {chartModel.legend.map((item) => (
              <div key={item.name} className="flex items-center gap-2">
                <svg width="18" height="6" aria-hidden="true">
                  <line
                    x1="0"
                    y1="3"
                    x2="18"
                    y2="3"
                    stroke={item.color}
                    strokeWidth="2"
                    strokeDasharray={item.dashed ? '4 2' : undefined}
                  />
                </svg>
                <span>{item.name}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
};
