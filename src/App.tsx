import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Download,
  LocateFixed,
  Moon,
  RefreshCw,
  Search,
  Sun,
} from 'lucide-react';
import {
  computeWeatherAnalysis,
  describeWmoCode,
  exportWeatherCsv,
  fetchWeatherForLocation,
  formatPrecip,
  formatPressure,
  formatSpeed,
  formatTemp,
  formatVisibility,
  PRESET_STATIONS,
  reverseGeocodeHint,
  searchLocations,
} from './services/weatherApi';
import { GeoLocation, UnitSystem, WeatherDataset } from './types/weather';
import { WeatherCharts } from './components/WeatherCharts';
import { WindCompass } from './components/WindCompass';
import { ForecastMatrix } from './components/ForecastMatrix';

export default function App() {
  const [station, setStation] = useState<GeoLocation>(PRESET_STATIONS[0]);
  const [dataset, setDataset] = useState<WeatherDataset | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const [unit, setUnit] = useState<UnitSystem>('metric');
  const [darkMode, setDarkMode] = useState<boolean>(false);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);

  // Location search state
  const [query, setQuery] = useState<string>('');
  const [results, setResults] = useState<GeoLocation[]>([]);
  const [searching, setSearching] = useState<boolean>(false);
  const [dropdownOpen, setDropdownOpen] = useState<boolean>(false);
  const [geoMessage, setGeoMessage] = useState<string | null>(null);
  const searchBoxRef = useRef<HTMLDivElement | null>(null);

  // Sync dark class on document root
  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [darkMode]);

  // Close search dropdown on outside click
  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  // Load weather dataset when active station changes
  const loadWeather = useCallback(async (target: GeoLocation) => {
    setLoading(true);
    setError(null);
    setSelectedDate(null);
    try {
      const data = await fetchWeatherForLocation(target.latitude, target.longitude);
      setDataset(data);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to retrieve meteorological data.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadWeather(station);
  }, [station, loadWeather]);

  // Debounced geocoding search
  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setResults([]);
      setSearching(false);
      return;
    }
    setSearching(true);
    const timer = window.setTimeout(async () => {
      try {
        const matches = await searchLocations(trimmed);
        setResults(matches);
        setDropdownOpen(true);
      } catch {
        setResults([]);
      } finally {
        setSearching(false);
      }
    }, 280);
    return () => window.clearTimeout(timer);
  }, [query]);

  const handleSelectStation = (loc: GeoLocation) => {
    setStation(loc);
    setQuery('');
    setResults([]);
    setDropdownOpen(false);
    setGeoMessage(null);
  };

  const handleGeolocate = () => {
    if (!navigator.geolocation) {
      setGeoMessage('Geolocation is unavailable in this browser.');
      return;
    }
    setGeoMessage('Acquiring coordinates...');
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const loc = await reverseGeocodeHint(
          pos.coords.latitude,
          pos.coords.longitude
        );
        setStation(loc);
        setGeoMessage(null);
      },
      () => {
        setGeoMessage('Location permission denied. Select a station below.');
      },
      { timeout: 8000 }
    );
  };

  const analysis = useMemo(
    () => (dataset ? computeWeatherAnalysis(dataset) : null),
    [dataset]
  );

  const currentCond = dataset ? describeWmoCode(dataset.current.weatherCode) : null;

  const formatCoord = (lat: number, lon: number) => {
    const latStr = `${Math.abs(lat).toFixed(2)}°${lat >= 0 ? 'N' : 'S'}`;
    const lonStr = `${Math.abs(lon).toFixed(2)}°${lon >= 0 ? 'E' : 'W'}`;
    return `${latStr}, ${lonStr}`;
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors">
      {/* Top Bar Contract: 3 zones separated by gap-8 */}
      <header className="sticky top-0 z-30 bg-white/95 dark:bg-slate-950/95 backdrop-blur-xs border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-[1320px] mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-8">
          <a
            href="#overview"
            className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap shrink-0"
          >
            StrataMet
          </a>

          <nav
            aria-label="Primary sections"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600 dark:text-slate-400"
          >
            <a
              href="#overview"
              className="hover:text-slate-900 dark:hover:text-slate-100 transition-colors whitespace-nowrap shrink-0"
            >
              Overview
            </a>
            <a
              href="#time-series"
              className="hover:text-slate-900 dark:hover:text-slate-100 transition-colors whitespace-nowrap shrink-0"
            >
              Time-Series
            </a>
            <a
              href="#diagnostics"
              className="hover:text-slate-900 dark:hover:text-slate-100 transition-colors whitespace-nowrap shrink-0"
            >
              Diagnostics
            </a>
            <a
              href="#matrix"
              className="hover:text-slate-900 dark:hover:text-slate-100 transition-colors whitespace-nowrap shrink-0"
            >
              7-Day Matrix
            </a>
          </nav>

          <div className="shrink-0">
            <button
              type="button"
              disabled={!dataset}
              onClick={() => dataset && exportWeatherCsv(station, dataset, unit)}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-lg bg-slate-900 text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-slate-200 disabled:opacity-40 transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Export CSV</span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-[1320px] w-full mx-auto px-4 sm:px-6 py-6 space-y-6">
        {/* Workspace Toolbar: Search, Presets, Units, Theme */}
        <section
          aria-label="Station controls"
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4 space-y-3"
        >
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            {/* Search Input */}
            <div ref={searchBoxRef} className="relative flex-1 max-w-md">
              <label htmlFor="station-search" className="sr-only">
                Search city or weather station
              </label>
              <div className="relative flex items-center">
                <Search
                  className="w-4 h-4 text-slate-400 absolute left-3 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  id="station-search"
                  type="text"
                  value={query}
                  onFocus={() => results.length > 0 && setDropdownOpen(true)}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search city or region worldwide..."
                  className="w-full h-10 pl-9 pr-20 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-600/30 focus:border-sky-600"
                />
                {searching && (
                  <span className="absolute right-3 text-xs text-slate-400">
                    Searching...
                  </span>
                )}
              </div>

              {dropdownOpen && results.length > 0 && (
                <ul
                  role="listbox"
                  className="absolute left-0 right-0 mt-1.5 z-20 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg shadow-lg divide-y divide-slate-100 dark:divide-slate-800 overflow-hidden"
                >
                  {results.map((item) => (
                    <li key={item.id}>
                      <button
                        type="button"
                        onClick={() => handleSelectStation(item)}
                        className="w-full px-3.5 py-2.5 text-left hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center justify-between gap-3 transition-colors"
                      >
                        <div className="min-w-0">
                          <div className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                            {item.name}
                          </div>
                          <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                            {[item.region, item.country].filter(Boolean).join(', ')}
                          </div>
                        </div>
                        <span className="font-mono text-xs text-slate-400 dark:text-slate-500 tabular-nums shrink-0">
                          {formatCoord(item.latitude, item.longitude)}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Right Controls: Locate, Refresh, Units, Theme */}
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={handleGeolocate}
                className="inline-flex items-center gap-1.5 h-10 px-3 text-xs font-medium border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
              >
                <LocateFixed className="w-3.5 h-3.5" aria-hidden="true" />
                <span>My Location</span>
              </button>

              <button
                type="button"
                onClick={() => loadWeather(station)}
                disabled={loading}
                aria-label="Refresh meteorological telemetry"
                className="inline-flex items-center gap-1.5 h-10 px-3 text-xs font-medium border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
                <span>Refresh</span>
              </button>

              {/* Unit Switcher */}
              <div
                role="group"
                aria-label="Measurement units"
                className="flex items-center p-1 bg-slate-100 dark:bg-slate-800 rounded-lg h-10"
              >
                <button
                  type="button"
                  onClick={() => setUnit('metric')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    unit === 'metric'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  °C Metric
                </button>
                <button
                  type="button"
                  onClick={() => setUnit('imperial')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    unit === 'imperial'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  °F Imperial
                </button>
              </div>

              {/* Theme Switcher */}
              <button
                type="button"
                onClick={() => setDarkMode((prev) => !prev)}
                aria-label={darkMode ? 'Switch to light theme' : 'Switch to dark theme'}
                className="inline-flex items-center justify-center w-10 h-10 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors shrink-0"
              >
                {darkMode ? (
                  <Sun className="w-4 h-4" aria-hidden="true" />
                ) : (
                  <Moon className="w-4 h-4" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          {/* Benchmark Station Presets */}
          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
            <span className="text-xs text-slate-500 dark:text-slate-400 mr-1">
              Stations:
            </span>
            {PRESET_STATIONS.map((preset) => {
              const active = station.id === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => handleSelectStation(preset)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-sky-600 text-white dark:bg-sky-500 dark:text-slate-950'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  {preset.name}
                </button>
              );
            })}
            {geoMessage && (
              <span className="text-xs text-amber-600 dark:text-amber-400 ml-auto">
                {geoMessage}
              </span>
            )}
          </div>
        </section>

        {/* Error State */}
        {error && (
          <div
            role="alert"
            className="bg-white dark:bg-slate-900 border border-rose-300 dark:border-rose-800 rounded-lg p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
          >
            <div>
              <h2 className="text-base font-semibold text-rose-700 dark:text-rose-400">
                Telemetry Retrieval Error
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
                {error}
              </p>
            </div>
            <button
              type="button"
              onClick={() => loadWeather(station)}
              className="px-4 py-2 text-xs font-medium rounded-lg bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900 whitespace-nowrap shrink-0"
            >
              Retry Connection
            </button>
          </div>
        )}

        {/* Loading Skeleton */}
        {loading && !dataset && (
          <div className="space-y-6 animate-pulse">
            <div className="h-56 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg" />
            <div className="h-80 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg" />
          </div>
        )}

        {/* Active Meteorological Dashboard */}
        {dataset && analysis && currentCond && (
          <>
            {/* Section 1: Overview & Telemetry Strip */}
            <section id="overview" className="space-y-4">
              {/* Station Header Metadata (Zero-Pill Rule) */}
              <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2">
                <div>
                  <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
                    {station.name}
                    {station.country ? `, ${station.country}` : ''}
                  </h1>
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums mt-1">
                    <span>{formatCoord(station.latitude, station.longitude)}</span>
                    <span aria-hidden="true">·</span>
                    <span>Elev. {Math.round(dataset.elevation)} m</span>
                    <span aria-hidden="true">·</span>
                    <span>{dataset.timezone}</span>
                    <span aria-hidden="true">·</span>
                    <span>Observed {dataset.current.time.slice(11, 16)} Local</span>
                  </div>
                </div>
                <div className="text-xs font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                  7-Day Mean: {formatTemp(analysis.weeklyAvgTemp, unit)}
                </div>
              </div>

              {/* Current Telemetry Split: 9 cols primary metrics + 3 cols Wind Compass */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
                <div className="lg:col-span-9 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg flex flex-col justify-between">
                  {/* Primary Hero Thermal Readout */}
                  <div className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800">
                    <div>
                      <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                        Current Surface Condition
                      </div>
                      <div className="flex items-baseline gap-4 mt-1">
                        <span className="font-display text-5xl sm:text-6xl font-bold tracking-tight text-slate-900 dark:text-slate-100 tabular-nums">
                          {formatTemp(dataset.current.temperature, unit)}
                        </span>
                        <span className="text-lg font-medium text-slate-700 dark:text-slate-300">
                          {currentCond.label}
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 sm:text-right gap-x-6 gap-y-2 text-xs">
                      <div>
                        <div className="text-slate-500 dark:text-slate-400">Today High / Low</div>
                        <div className="font-mono font-medium text-slate-900 dark:text-slate-100 tabular-nums mt-0.5">
                          {dataset.daily[0]
                            ? `${formatTemp(dataset.daily[0].tempMax, unit, 0)} / ${formatTemp(
                                dataset.daily[0].tempMin,
                                unit,
                                0
                              )}`
                            : '—'}
                        </div>
                      </div>
                      <div>
                        <div className="text-slate-500 dark:text-slate-400">6h Pressure Trend</div>
                        <div className="font-mono font-medium text-slate-900 dark:text-slate-100 tabular-nums mt-0.5">
                          {analysis.pressureTendency} (
                          {analysis.pressureDelta6h >= 0 ? '+' : ''}
                          {analysis.pressureDelta6h.toFixed(1)} hPa)
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* 6-Cell Precision Telemetry Grid (Hairline Dividers, No Nested Cards) */}
                  <div className="grid grid-cols-2 sm:grid-cols-3 divide-y sm:divide-y-0 divide-x divide-slate-100 dark:divide-slate-800">
                    <div className="p-4 sm:p-5">
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        Apparent Temp
                      </div>
                      <div className="font-mono text-xl font-semibold text-slate-900 dark:text-slate-100 tabular-nums mt-1">
                        {formatTemp(dataset.current.apparentTemperature, unit)}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                        Delta:{' '}
                        {(
                          dataset.current.apparentTemperature -
                          dataset.current.temperature
                        ) >= 0
                          ? '+'
                          : ''}
                        {(
                          (unit === 'metric' ? 1 : 1.8) *
                          (dataset.current.apparentTemperature -
                            dataset.current.temperature)
                        ).toFixed(1)}
                        °
                      </div>
                    </div>

                    <div className="p-4 sm:p-5">
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        Dew Point & Spread
                      </div>
                      <div className="font-mono text-xl font-semibold text-slate-900 dark:text-slate-100 tabular-nums mt-1">
                        {formatTemp(dataset.current.dewPoint, unit)}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                        {analysis.comfortLabel} · Spread{' '}
                        {((unit === 'metric' ? 1 : 1.8) * analysis.dewPointSpread).toFixed(1)}°
                      </div>
                    </div>

                    <div className="p-4 sm:p-5">
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        Barometric Pressure
                      </div>
                      <div className="font-mono text-xl font-semibold text-slate-900 dark:text-slate-100 tabular-nums mt-1">
                        {formatPressure(dataset.current.surfacePressure, unit)}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                        Tendency: {analysis.pressureTendency}
                      </div>
                    </div>

                    <div className="p-4 sm:p-5 sm:border-t border-slate-100 dark:border-slate-800">
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        Relative Humidity
                      </div>
                      <div className="font-mono text-xl font-semibold text-slate-900 dark:text-slate-100 tabular-nums mt-1">
                        {dataset.current.relativeHumidity}%
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                        Cloud Cover {dataset.current.cloudCover}%
                      </div>
                    </div>

                    <div className="p-4 sm:p-5 sm:border-t border-slate-100 dark:border-slate-800">
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        UV Index & Visibility
                      </div>
                      <div className="font-mono text-xl font-semibold text-slate-900 dark:text-slate-100 tabular-nums mt-1">
                        UV {dataset.current.uvIndex.toFixed(1)}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                        Visibility {formatVisibility(dataset.current.visibility, unit)}
                      </div>
                    </div>

                    <div className="p-4 sm:p-5 sm:border-t border-slate-100 dark:border-slate-800">
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        Current Precipitation
                      </div>
                      <div className="font-mono text-xl font-semibold text-slate-900 dark:text-slate-100 tabular-nums mt-1">
                        {formatPrecip(dataset.current.precipitation, unit)}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                        48h Total {formatPrecip(analysis.peakPrecipWindow.total48hMm, unit)}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Right 3 Columns: Wind Vector Compass */}
                <div className="lg:col-span-3 flex">
                  <div className="w-full flex [&>div]:w-full">
                    <WindCompass
                      directionDeg={dataset.current.windDirection}
                      windSpeed={dataset.current.windSpeed}
                      windGusts={dataset.current.windGusts}
                      unit={unit}
                    />
                  </div>
                </div>
              </div>
            </section>

            {/* Section 2: Interactive Multi-Variable Time-Series Analyzer */}
            <WeatherCharts
              hourly={dataset.hourly}
              currentTime={dataset.current.time}
              unit={unit}
              selectedDate={selectedDate}
              onClearSelectedDate={() => setSelectedDate(null)}
            />

            {/* Section 3: Derived Atmospheric Diagnostics */}
            <section
              id="diagnostics"
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-6"
            >
              <div className="pb-4 border-b border-slate-100 dark:border-slate-800">
                <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100 tracking-tight">
                  Derived Atmospheric Diagnostics
                </h2>
                <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                  Computed from real-time surface observations and 48-hour boundary layer projections.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-6 pt-5">
                <div>
                  <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Thermal Comfort Regime
                  </div>
                  <div className="text-base font-semibold text-slate-900 dark:text-slate-100 mt-1">
                    {analysis.comfortLabel} · Dew Pt {formatTemp(dataset.current.dewPoint, unit)}
                  </div>
                  <p className="text-sm text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
                    {analysis.comfortDetail}
                  </p>
                </div>

                <div>
                  <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Barometric Tendency (6h)
                  </div>
                  <div className="text-base font-semibold text-slate-900 dark:text-slate-100 mt-1 font-mono tabular-nums">
                    {analysis.pressureTendency} ({analysis.pressureDelta6h >= 0 ? '+' : ''}
                    {analysis.pressureDelta6h.toFixed(1)} hPa)
                  </div>
                  <p className="text-sm text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
                    {analysis.pressureTendency === 'Falling'
                      ? 'Falling surface pressure often precedes frontal passage or increased cloudiness.'
                      : analysis.pressureTendency === 'Rising'
                      ? 'Rising barometric pressure signals stabilizing air mass and clearing skies.'
                      : 'Minimal barometric gradient over the next 6 hours; steady synoptic pattern.'}
                  </p>
                </div>

                <div>
                  <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Diurnal Temperature Swing
                  </div>
                  <div className="text-base font-semibold text-slate-900 dark:text-slate-100 mt-1 font-mono tabular-nums">
                    ΔT{' '}
                    {((unit === 'metric' ? 1 : 1.8) * analysis.diurnalRangeToday).toFixed(1)}°
                    {unit === 'metric' ? 'C' : 'F'} Today
                  </div>
                  <p className="text-sm text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
                    {analysis.diurnalRangeToday >= 10
                      ? 'Wide day-to-night thermal amplitude driven by clear radiational cooling.'
                      : 'Moderated diurnal range due to marine moisture or persistent cloud cover.'}
                  </p>
                </div>

                <div>
                  <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    48-Hour Precipitation Window
                  </div>
                  <div className="text-base font-semibold text-slate-900 dark:text-slate-100 mt-1 font-mono tabular-nums">
                    Peak {analysis.peakPrecipWindow.peakProb}% · Total{' '}
                    {formatPrecip(analysis.peakPrecipWindow.total48hMm, unit)}
                  </div>
                  <p className="text-sm text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
                    {analysis.peakPrecipWindow.hasRisk && analysis.peakPrecipWindow.peakTime
                      ? `Highest moisture probability arrives around ${analysis.peakPrecipWindow.peakTime.slice(
                          5,
                          10
                        )} at ${analysis.peakPrecipWindow.peakTime.slice(11, 16)}.`
                      : 'Dry atmospheric column projected with minimal measurable rainfall.'}
                  </p>
                </div>

                <div>
                  <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Boundary Layer Wind Profile
                  </div>
                  <div className="text-base font-semibold text-slate-900 dark:text-slate-100 mt-1 font-mono tabular-nums">
                    {analysis.windProfile.regime} ({analysis.windProfile.cardinal})
                  </div>
                  <p className="text-sm text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
                    Gust factor {analysis.windProfile.gustFactor.toFixed(2)}× with peak 48h
                    gusts reaching {formatSpeed(analysis.windProfile.maxGust48h, unit)}.
                  </p>
                </div>

                <div>
                  <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Optimal Outdoor Window (24h)
                  </div>
                  <div className="text-base font-semibold text-slate-900 dark:text-slate-100 mt-1 font-mono tabular-nums">
                    {analysis.optimalWindow.label}
                  </div>
                  <p className="text-sm text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
                    {analysis.optimalWindow.detail}
                  </p>
                </div>
              </div>
            </section>

            {/* Section 4: 7-Day Comparative Matrix */}
            <ForecastMatrix
              daily={dataset.daily}
              unit={unit}
              selectedDate={selectedDate}
              onSelectDate={(date) => {
                setSelectedDate((prev) => (prev === date ? null : date));
                document
                  .getElementById('time-series')
                  ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
              }}
            />
          </>
        )}
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 mt-8">
        <div className="max-w-[1320px] mx-auto px-4 sm:px-6 py-5 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400">
          <span>StrataMet Meteorological Analyzer</span>
          <span>Live forecast & surface telemetry powered by Open-Meteo</span>
        </div>
      </footer>
    </div>
  );
}
