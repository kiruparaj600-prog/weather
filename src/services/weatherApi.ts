import {
  DerivedAnalysis,
  GeoLocation,
  UnitSystem,
  WeatherDataset,
} from '../types/weather';

export const PRESET_STATIONS: GeoLocation[] = [
  {
    id: 'sf',
    name: 'San Francisco',
    region: 'California',
    country: 'United States',
    latitude: 37.7749,
    longitude: -122.4194,
  },
  {
    id: 'tokyo',
    name: 'Tokyo',
    region: 'Tokyo',
    country: 'Japan',
    latitude: 35.6762,
    longitude: 139.6503,
  },
  {
    id: 'london',
    name: 'London',
    region: 'England',
    country: 'United Kingdom',
    latitude: 51.5072,
    longitude: -0.1276,
  },
  {
    id: 'reykjavik',
    name: 'Reykjavik',
    region: 'Capital Region',
    country: 'Iceland',
    latitude: 64.1466,
    longitude: -21.9426,
  },
  {
    id: 'singapore',
    name: 'Singapore',
    region: 'Central Singapore',
    country: 'Singapore',
    latitude: 1.3521,
    longitude: 103.8198,
  },
  {
    id: 'zurich',
    name: 'Zurich',
    region: 'Zurich',
    country: 'Switzerland',
    latitude: 47.3769,
    longitude: 8.5417,
  },
];

export interface WmoCondition {
  label: string;
  category: 'clear' | 'cloudy' | 'fog' | 'rain' | 'snow' | 'storm';
}

export function describeWmoCode(code: number): WmoCondition {
  if (code === 0) return { label: 'Clear Sky', category: 'clear' };
  if (code === 1) return { label: 'Mainly Clear', category: 'clear' };
  if (code === 2) return { label: 'Partly Cloudy', category: 'cloudy' };
  if (code === 3) return { label: 'Overcast', category: 'cloudy' };
  if (code === 45 || code === 48) return { label: 'Fog / Rime', category: 'fog' };
  if (code === 51 || code === 53 || code === 55) return { label: 'Drizzle', category: 'rain' };
  if (code === 56 || code === 57) return { label: 'Freezing Drizzle', category: 'rain' };
  if (code === 61 || code === 63 || code === 65) return { label: 'Rain', category: 'rain' };
  if (code === 66 || code === 67) return { label: 'Freezing Rain', category: 'rain' };
  if (code === 71 || code === 73 || code === 75 || code === 77) return { label: 'Snowfall', category: 'snow' };
  if (code === 80 || code === 81 || code === 82) return { label: 'Rain Showers', category: 'rain' };
  if (code === 85 || code === 86) return { label: 'Snow Showers', category: 'snow' };
  if (code === 95 || code === 96 || code === 99) return { label: 'Thunderstorm', category: 'storm' };
  return { label: 'Variable Conditions', category: 'cloudy' };
}

export function degreesToCardinal(deg: number): string {
  const dirs = [
    'N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE',
    'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW',
  ];
  const idx = Math.round(((deg % 360) + 360) % 360 / 22.5) % 16;
  return dirs[idx];
}

export function formatTemp(c: number, unit: UnitSystem, decimals = 1): string {
  const val = unit === 'metric' ? c : (c * 9) / 5 + 32;
  return `${val.toFixed(decimals)}°${unit === 'metric' ? 'C' : 'F'}`;
}

export function convertTempValue(c: number, unit: UnitSystem): number {
  return unit === 'metric' ? c : (c * 9) / 5 + 32;
}

export function formatSpeed(kmh: number, unit: UnitSystem, decimals = 0): string {
  const val = unit === 'metric' ? kmh : kmh * 0.621371;
  return `${val.toFixed(decimals)} ${unit === 'metric' ? 'km/h' : 'mph'}`;
}

export function convertSpeedValue(kmh: number, unit: UnitSystem): number {
  return unit === 'metric' ? kmh : kmh * 0.621371;
}

export function formatPrecip(mm: number, unit: UnitSystem): string {
  if (unit === 'metric') {
    return `${mm.toFixed(1)} mm`;
  }
  return `${(mm * 0.0393701).toFixed(2)} in`;
}

export function formatPressure(hpa: number, unit: UnitSystem): string {
  if (unit === 'metric') {
    return `${hpa.toFixed(0)} hPa`;
  }
  return `${(hpa * 0.02953).toFixed(2)} inHg`;
}

export function formatVisibility(meters: number, unit: UnitSystem): string {
  if (unit === 'metric') {
    return `${(meters / 1000).toFixed(1)} km`;
  }
  return `${((meters / 1000) * 0.621371).toFixed(1)} mi`;
}

export async function searchLocations(query: string): Promise<GeoLocation[]> {
  const trimmed = query.trim();
  if (trimmed.length < 2) return [];
  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(
    trimmed
  )}&count=6&language=en&format=json`;
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error('Location lookup failed');
  }
  const data = await res.json();
  if (!Array.isArray(data.results)) return [];
  return data.results.map((r: any) => ({
    id: `${r.id ?? `${r.latitude}_${r.longitude}`}`,
    name: r.name,
    region: r.admin1,
    country: r.country || r.country_code || '',
    latitude: r.latitude,
    longitude: r.longitude,
    elevation: r.elevation,
    timezone: r.timezone,
  }));
}

export async function reverseGeocodeHint(lat: number, lon: number): Promise<GeoLocation> {
  // Open-Meteo doesn't provide reverse geocoding directly; use Nominatim-free fallback or crisp coordinate station name
  return {
    id: `gps_${lat.toFixed(2)}_${lon.toFixed(2)}`,
    name: 'Local Station',
    region: `${Math.abs(lat).toFixed(2)}°${lat >= 0 ? 'N' : 'S'}`,
    country: `${Math.abs(lon).toFixed(2)}°${lon >= 0 ? 'E' : 'W'}`,
    latitude: lat,
    longitude: lon,
  };
}

export async function fetchWeatherForLocation(
  latitude: number,
  longitude: number
): Promise<WeatherDataset> {
  const params = new URLSearchParams({
    latitude: latitude.toString(),
    longitude: longitude.toString(),
    current: [
      'temperature_2m',
      'relative_humidity_2m',
      'apparent_temperature',
      'dew_point_2m',
      'precipitation',
      'weather_code',
      'cloud_cover',
      'surface_pressure',
      'wind_speed_10m',
      'wind_direction_10m',
      'wind_gusts_10m',
      'uv_index',
      'visibility',
      'is_day',
    ].join(','),
    hourly: [
      'temperature_2m',
      'relative_humidity_2m',
      'dew_point_2m',
      'apparent_temperature',
      'precipitation_probability',
      'precipitation',
      'surface_pressure',
      'cloud_cover',
      'wind_speed_10m',
      'wind_gusts_10m',
      'wind_direction_10m',
      'uv_index',
      'shortwave_radiation',
      'visibility',
      'weather_code',
    ].join(','),
    daily: [
      'weather_code',
      'temperature_2m_max',
      'temperature_2m_min',
      'apparent_temperature_max',
      'apparent_temperature_min',
      'sunrise',
      'sunset',
      'uv_index_max',
      'precipitation_sum',
      'precipitation_probability_max',
      'wind_speed_10m_max',
      'wind_gusts_10m_max',
      'wind_direction_10m_dominant',
    ].join(','),
    forecast_days: '7',
    timezone: 'auto',
  });

  const url = `https://api.open-meteo.com/v1/forecast?${params.toString()}`;
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Meteorological telemetry request failed (${res.status})`);
  }
  const raw = await res.json();

  const c = raw.current;
  const h = raw.hourly;
  const d = raw.daily;

  const hourly = (h.time as string[]).map((time, idx) => ({
    time,
    temperature: h.temperature_2m[idx] ?? 0,
    relativeHumidity: h.relative_humidity_2m[idx] ?? 0,
    dewPoint: h.dew_point_2m[idx] ?? 0,
    apparentTemperature: h.apparent_temperature[idx] ?? 0,
    precipitationProbability: h.precipitation_probability[idx] ?? 0,
    precipitation: h.precipitation[idx] ?? 0,
    surfacePressure: h.surface_pressure[idx] ?? 1013,
    cloudCover: h.cloud_cover[idx] ?? 0,
    windSpeed: h.wind_speed_10m[idx] ?? 0,
    windGusts: h.wind_gusts_10m[idx] ?? 0,
    windDirection: h.wind_direction_10m[idx] ?? 0,
    uvIndex: h.uv_index[idx] ?? 0,
    shortwaveRadiation: h.shortwave_radiation[idx] ?? 0,
    visibility: h.visibility[idx] ?? 10000,
    weatherCode: h.weather_code[idx] ?? 0,
  }));

  const daily = (d.time as string[]).map((date, idx) => ({
    date,
    weatherCode: d.weather_code[idx] ?? 0,
    tempMax: d.temperature_2m_max[idx] ?? 0,
    tempMin: d.temperature_2m_min[idx] ?? 0,
    apparentTempMax: d.apparent_temperature_max[idx] ?? 0,
    apparentTempMin: d.apparent_temperature_min[idx] ?? 0,
    sunrise: d.sunrise[idx] ?? '',
    sunset: d.sunset[idx] ?? '',
    uvIndexMax: d.uv_index_max[idx] ?? 0,
    precipitationSum: d.precipitation_sum[idx] ?? 0,
    precipitationProbabilityMax: d.precipitation_probability_max[idx] ?? 0,
    windSpeedMax: d.wind_speed_10m_max[idx] ?? 0,
    windGustsMax: d.wind_gusts_10m_max[idx] ?? 0,
    windDirectionDominant: d.wind_direction_10m_dominant[idx] ?? 0,
  }));

  return {
    timezone: raw.timezone ?? 'UTC',
    utcOffsetSeconds: raw.utc_offset_seconds ?? 0,
    elevation: raw.elevation ?? 0,
    fetchedAt: new Date().toISOString(),
    current: {
      time: c.time,
      temperature: c.temperature_2m,
      relativeHumidity: c.relative_humidity_2m,
      apparentTemperature: c.apparent_temperature,
      dewPoint: c.dew_point_2m ?? c.temperature_2m - (100 - c.relative_humidity_2m) / 5,
      precipitation: c.precipitation,
      weatherCode: c.weather_code,
      cloudCover: c.cloud_cover,
      surfacePressure: c.surface_pressure,
      windSpeed: c.wind_speed_10m,
      windDirection: c.wind_direction_10m,
      windGusts: c.wind_gusts_10m,
      uvIndex: c.uv_index ?? 0,
      visibility: c.visibility ?? 10000,
      isDay: Boolean(c.is_day),
    },
    hourly,
    daily,
  };
}

export function computeWeatherAnalysis(dataset: WeatherDataset): DerivedAnalysis {
  const { current, hourly, daily } = dataset;

  // Find current hour index in hourly array
  const currentHourPrefix = current.time.slice(0, 13);
  const startIdx = Math.max(
    0,
    hourly.findIndex((p) => p.time.startsWith(currentHourPrefix))
  );
  const next48 = hourly.slice(startIdx, startIdx + 48);
  const next24 = hourly.slice(startIdx, startIdx + 24);

  // Dew point comfort diagnostics
  const dewPointSpread = Math.max(0, current.temperature - current.dewPoint);
  let comfortLabel: DerivedAnalysis['comfortLabel'] = 'Comfortable';
  let comfortDetail = 'Balanced atmospheric moisture with low evaporative stress.';
  if (current.dewPoint < 8) {
    comfortLabel = 'Dry';
    comfortDetail = 'Low moisture vapor pressure; rapid evaporative cooling.';
  } else if (current.dewPoint >= 8 && current.dewPoint < 16) {
    comfortLabel = 'Comfortable';
    comfortDetail = 'Optimal dew point band for outdoor and thermal comfort.';
  } else if (current.dewPoint >= 16 && current.dewPoint < 21) {
    comfortLabel = 'Humid';
    comfortDetail = 'Elevated latent moisture; perspiration cools less efficiently.';
  } else {
    comfortLabel = 'Oppressive';
    comfortDetail = 'Tropical moisture load; high heat-index amplification.';
  }

  // Barometric pressure 6h tendency
  const pressureAhead = next48[6]?.surfacePressure ?? current.surfacePressure;
  const pressureDelta6h = pressureAhead - current.surfacePressure;
  let pressureTendency: DerivedAnalysis['pressureTendency'] = 'Steady';
  if (pressureDelta6h >= 1.5) pressureTendency = 'Rising';
  else if (pressureDelta6h <= -1.5) pressureTendency = 'Falling';

  // Diurnal range today & weekly spread
  const today = daily[0];
  const diurnalRangeToday = today ? today.tempMax - today.tempMin : 0;
  const weeklyMin = daily.length ? Math.min(...daily.map((d) => d.tempMin)) : current.temperature;
  const weeklyMax = daily.length ? Math.max(...daily.map((d) => d.tempMax)) : current.temperature;
  const weeklyAvgTemp = daily.length
    ? daily.reduce((acc, d) => acc + (d.tempMax + d.tempMin) / 2, 0) / daily.length
    : current.temperature;

  // Precipitation risk window over next 48h
  let peakProb = 0;
  let peakTime: string | null = null;
  let total48hMm = 0;
  for (const pt of next48) {
    total48hMm += pt.precipitation;
    if (pt.precipitationProbability > peakProb) {
      peakProb = pt.precipitationProbability;
      peakTime = pt.time;
    }
  }

  // Wind profile
  const gustFactor =
    current.windSpeed > 1 ? current.windGusts / current.windSpeed : 1;
  const maxGust48h = next48.length
    ? Math.max(...next48.map((p) => p.windGusts))
    : current.windGusts;
  let regime: DerivedAnalysis['windProfile']['regime'] = 'Calm';
  if (current.windSpeed >= 38 || current.windGusts >= 55) regime = 'Strong / Gusty';
  else if (current.windSpeed >= 20) regime = 'Fresh Wind';
  else if (current.windSpeed >= 8) regime = 'Moderate Breeze';

  // Optimal outdoor window in next 24h (daylight or low precip, low wind, mild)
  const candidates = next24.filter(
    (p) =>
      p.precipitationProbability < 25 &&
      p.windSpeed < 24 &&
      p.temperature >= 10 &&
      p.temperature <= 29
  );
  let optimalWindow: DerivedAnalysis['optimalWindow'] = {
    found: false,
    label: 'No clear calm window',
    detail: 'Elevated wind, precipitation risk, or temperature extremes across the next 24 hours.',
  };
  if (candidates.length >= 2) {
    const first = candidates[0].time.slice(11, 16);
    const last = candidates[candidates.length - 1].time.slice(11, 16);
    optimalWindow = {
      found: true,
      label: `${first} – ${last}`,
      detail: `${candidates.length} hours with <25% rain risk and gentle wind (<24 km/h).`,
    };
  }

  return {
    dewPointSpread,
    comfortLabel,
    comfortDetail,
    pressureTendency,
    pressureDelta6h,
    diurnalRangeToday,
    weeklyAvgTemp,
    weeklyTempSpread: { min: weeklyMin, max: weeklyMax },
    peakPrecipWindow: {
      hasRisk: peakProb >= 30 || total48hMm >= 0.5,
      peakProb,
      peakTime,
      total48hMm,
    },
    windProfile: {
      gustFactor,
      maxGust48h,
      cardinal: degreesToCardinal(current.windDirection),
      regime,
    },
    optimalWindow,
  };
}

export function exportWeatherCsv(
  location: GeoLocation,
  dataset: WeatherDataset,
  unit: UnitSystem
): void {
  const tempUnit = unit === 'metric' ? 'C' : 'F';
  const speedUnit = unit === 'metric' ? 'km/h' : 'mph';
  const precipUnit = unit === 'metric' ? 'mm' : 'in';
  const pressureUnit = unit === 'metric' ? 'hPa' : 'inHg';

  const header = [
    'Timestamp',
    `Temperature (${tempUnit})`,
    `Apparent Temp (${tempUnit})`,
    `Dew Point (${tempUnit})`,
    'Humidity (%)',
    'Precip Prob (%)',
    `Precipitation (${precipUnit})`,
    `Pressure (${pressureUnit})`,
    `Wind Speed (${speedUnit})`,
    `Wind Gusts (${speedUnit})`,
    'Wind Dir (deg)',
    'Cloud Cover (%)',
    'UV Index',
    'Solar Radiation (W/m2)',
  ];

  const rows = dataset.hourly.slice(0, 72).map((h) => [
    h.time,
    convertTempValue(h.temperature, unit).toFixed(1),
    convertTempValue(h.apparentTemperature, unit).toFixed(1),
    convertTempValue(h.dewPoint, unit).toFixed(1),
    h.relativeHumidity.toFixed(0),
    h.precipitationProbability.toFixed(0),
    unit === 'metric' ? h.precipitation.toFixed(2) : (h.precipitation * 0.0393701).toFixed(3),
    unit === 'metric' ? h.surfacePressure.toFixed(1) : (h.surfacePressure * 0.02953).toFixed(2),
    convertSpeedValue(h.windSpeed, unit).toFixed(1),
    convertSpeedValue(h.windGusts, unit).toFixed(1),
    h.windDirection.toFixed(0),
    h.cloudCover.toFixed(0),
    h.uvIndex.toFixed(1),
    h.shortwaveRadiation.toFixed(0),
  ]);

  const csvContent = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const slug = location.name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  a.href = url;
  a.download = `stratamet-${slug}-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
