export type UnitSystem = 'metric' | 'imperial';

export type AnalysisLens = 'thermal' | 'moisture' | 'dynamics' | 'radiation';

export interface GeoLocation {
  id: string;
  name: string;
  region?: string;
  country: string;
  latitude: number;
  longitude: number;
  elevation?: number;
  timezone?: string;
}

export interface CurrentWeather {
  time: string;
  temperature: number;
  apparentTemperature: number;
  relativeHumidity: number;
  dewPoint: number;
  precipitation: number;
  weatherCode: number;
  cloudCover: number;
  surfacePressure: number;
  windSpeed: number;
  windDirection: number;
  windGusts: number;
  uvIndex: number;
  visibility: number;
  isDay: boolean;
}

export interface HourlyPoint {
  time: string;
  temperature: number;
  apparentTemperature: number;
  relativeHumidity: number;
  dewPoint: number;
  precipitationProbability: number;
  precipitation: number;
  surfacePressure: number;
  cloudCover: number;
  windSpeed: number;
  windGusts: number;
  windDirection: number;
  uvIndex: number;
  shortwaveRadiation: number;
  visibility: number;
  weatherCode: number;
}

export interface DailyPoint {
  date: string;
  weatherCode: number;
  tempMax: number;
  tempMin: number;
  apparentTempMax: number;
  apparentTempMin: number;
  sunrise: string;
  sunset: string;
  uvIndexMax: number;
  precipitationSum: number;
  precipitationProbabilityMax: number;
  windSpeedMax: number;
  windGustsMax: number;
  windDirectionDominant: number;
}

export interface WeatherDataset {
  timezone: string;
  utcOffsetSeconds: number;
  elevation: number;
  fetchedAt: string;
  current: CurrentWeather;
  hourly: HourlyPoint[];
  daily: DailyPoint[];
}

export interface DerivedAnalysis {
  dewPointSpread: number;
  comfortLabel: 'Dry' | 'Comfortable' | 'Humid' | 'Oppressive';
  comfortDetail: string;
  pressureTendency: 'Rising' | 'Steady' | 'Falling';
  pressureDelta6h: number;
  diurnalRangeToday: number;
  weeklyAvgTemp: number;
  weeklyTempSpread: { min: number; max: number };
  peakPrecipWindow: {
    hasRisk: boolean;
    peakProb: number;
    peakTime: string | null;
    total48hMm: number;
  };
  windProfile: {
    gustFactor: number;
    maxGust48h: number;
    cardinal: string;
    regime: 'Calm' | 'Moderate Breeze' | 'Fresh Wind' | 'Strong / Gusty';
  };
  optimalWindow: {
    found: boolean;
    label: string;
    detail: string;
  };
}
