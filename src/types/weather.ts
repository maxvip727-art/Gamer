export type TempUnit = 'C' | 'F';

export type WeatherCategory = 'clear' | 'cloudy' | 'fog' | 'rain' | 'snow' | 'storm';

export type DataSourceKind = 'observed' | 'forecast' | 'normal';

export type ViewMode = 'calendar' | 'rolling30';

export interface HourlyPoint {
  time: string; // ISO string YYYY-MM-DDTHH:MM
  hourLabel: string; // e.g. "09:00"
  tempC: number;
  precipProb: number;
  windKmh: number;
  humidity: number;
  weatherCode: number;
}

export interface DailyWeather {
  date: string; // YYYY-MM-DD
  weatherCode: number;
  tempMaxC: number;
  tempMinC: number;
  tempMeanC: number;
  apparentMaxC: number;
  apparentMinC: number;
  precipSumMm: number;
  precipProbMax: number;
  windMaxKmh: number;
  windGustsMaxKmh: number;
  uvIndexMax: number;
  sunrise: string; // HH:MM
  sunset: string; // HH:MM
  sunshineHours: number;
  source: DataSourceKind;
  isToday: boolean;
  hourly: HourlyPoint[];
}

export interface CurrentConditions {
  time: string;
  todayDate: string; // YYYY-MM-DD in Asia/Tashkent
  tempC: number;
  apparentTempC: number;
  humidity: number;
  windSpeedKmh: number;
  windDirectionDeg: number;
  pressureHpa: number;
  precipMm: number;
  weatherCode: number;
  isDay: boolean;
}

export interface MonthlySummary {
  meanTempC: number;
  maxTempC: number;
  maxTempDate: string;
  minTempC: number;
  minTempDate: string;
  totalPrecipMm: number;
  sunnyDays: number;
  rainSnowDays: number;
  frostDays: number;
  avgWindKmh: number;
}

export interface NamanganMonthResponse {
  days: DailyWeather[];
  current: CurrentConditions;
  summary: MonthlySummary;
  liveTodayDate: string;
  feedMode: 'live' | 'fallback';
  fetchedAt: string;
}
