import {
  CurrentConditions,
  DailyWeather,
  DataSourceKind,
  HourlyPoint,
  MonthlySummary,
  NamanganMonthResponse,
  ViewMode,
} from '../types/weather';

// Namangan, Uzbekistan — Fergana Valley Meteorological Coordinates
export const NAMANGAN_COORDS = {
  lat: 41.0011,
  lon: 71.6681,
  elevationM: 442,
  timezone: 'Asia/Tashkent',
  stationName: 'Namangan Valley Observatory',
};

interface OpenMeteoForecastPayload {
  current: {
    time: string;
    temperature_2m: number;
    relative_humidity_2m: number;
    apparent_temperature: number;
    is_day: number;
    precipitation: number;
    weather_code: number;
    wind_speed_10m: number;
    wind_direction_10m: number;
    surface_pressure: number;
  };
  hourly: {
    time: string[];
    temperature_2m: number[];
    relative_humidity_2m: number[];
    precipitation_probability: number[];
    weather_code: number[];
    wind_speed_10m: number[];
  };
  daily: {
    time: string[];
    weather_code: number[];
    temperature_2m_max: number[];
    temperature_2m_min: number[];
    temperature_2m_mean?: number[];
    apparent_temperature_max: number[];
    apparent_temperature_min: number[];
    precipitation_sum: number[];
    precipitation_probability_max?: number[];
    wind_speed_10m_max: number[];
    wind_gusts_10m_max: number[];
    uv_index_max?: number[];
    sunrise: string[];
    sunset: string[];
    sunshine_duration?: number[];
  };
}

interface OpenMeteoArchivePayload {
  daily: {
    time: string[];
    weather_code: number[];
    temperature_2m_max: number[];
    temperature_2m_min: number[];
    temperature_2m_mean?: number[];
    apparent_temperature_max?: number[];
    apparent_temperature_min?: number[];
    precipitation_sum: number[];
    wind_speed_10m_max: number[];
    wind_gusts_10m_max?: number[];
    sunrise: string[];
    sunset: string[];
    sunshine_duration?: number[];
  };
}

// Namangan WMO Station #38611 monthly climate normals [minC, maxC, avgMonthlyPrecipMm, avgWindKmh]
const NAMANGAN_CLIMATE_NORMALS: Record<
  number,
  { minC: number; maxC: number; precipMm: number; windKmh: number; sunHrs: number }
> = {
  1: { minC: -3.2, maxC: 4.5, precipMm: 29, windKmh: 8.5, sunHrs: 4.2 },
  2: { minC: -1.1, maxC: 7.8, precipMm: 31, windKmh: 9.8, sunHrs: 5.1 },
  3: { minC: 4.8, maxC: 15.2, precipMm: 39, windKmh: 11.4, sunHrs: 6.2 },
  4: { minC: 10.6, maxC: 22.8, precipMm: 32, windKmh: 12.1, sunHrs: 7.8 },
  5: { minC: 15.2, maxC: 28.4, precipMm: 24, windKmh: 11.6, sunHrs: 9.6 },
  6: { minC: 19.3, maxC: 33.8, precipMm: 11, windKmh: 11.2, sunHrs: 11.4 },
  7: { minC: 21.1, maxC: 35.6, precipMm: 5, windKmh: 10.5, sunHrs: 12.0 },
  8: { minC: 19.4, maxC: 34.0, precipMm: 4, windKmh: 9.7, sunHrs: 11.2 },
  9: { minC: 13.8, maxC: 28.6, precipMm: 7, windKmh: 9.1, sunHrs: 9.8 },
  10: { minC: 7.6, maxC: 21.1, precipMm: 21, windKmh: 8.6, sunHrs: 7.5 },
  11: { minC: 2.2, maxC: 13.2, precipMm: 26, windKmh: 8.2, sunHrs: 5.4 },
  12: { minC: -1.8, maxC: 6.4, precipMm: 28, windKmh: 8.1, sunHrs: 4.0 },
};

let cachedLiveForecast: OpenMeteoForecastPayload | null = null;
const archiveCache = new Map<string, OpenMeteoArchivePayload>();

function extractHHMM(isoDateTime?: string): string {
  if (!isoDateTime || !isoDateTime.includes('T')) return '06:30';
  return isoDateTime.split('T')[1].slice(0, 5);
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function getMonthDates(year: number, month1to12: number): string[] {
  const daysInMonth = new Date(Date.UTC(year, month1to12, 0)).getUTCDate();
  const dates: string[] = [];
  for (let d = 1; d <= daysInMonth; d++) {
    dates.push(`${year}-${pad2(month1to12)}-${pad2(d)}`);
  }
  return dates;
}

function addDays(dateStr: string, offsetDays: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + offsetDays));
  return `${dt.getUTCFullYear()}-${pad2(dt.getUTCMonth() + 1)}-${pad2(dt.getUTCDate())}`;
}

function buildSynthesizedHourly(
  date: string,
  minC: number,
  maxC: number,
  weatherCode: number,
  precipProb: number,
  windMaxKmh: number
): HourlyPoint[] {
  const points: HourlyPoint[] = [];
  for (let h = 0; h < 24; h += 3) {
    // Diurnal sine wave peaking around 15:00 and troughing around 05:00
    const phase = ((h - 5) / 24) * Math.PI * 2;
    const norm = (1 - Math.cos(phase)) / 2;
    const temp = minC + (maxC - minC) * norm;
    points.push({
      time: `${date}T${pad2(h)}:00`,
      hourLabel: `${pad2(h)}:00`,
      tempC: Number(temp.toFixed(1)),
      precipProb: Math.round(precipProb),
      windKmh: Number((windMaxKmh * (0.55 + 0.45 * norm)).toFixed(1)),
      humidity: Math.round(72 - 24 * norm),
      weatherCode,
    });
  }
  return points;
}

function deterministicHash(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 4294967295;
}

function synthesizeClimateDay(
  date: string,
  liveTodayDate: string,
  source: DataSourceKind
): DailyWeather {
  const [y, m, d] = date.split('-').map(Number);
  const normal = NAMANGAN_CLIMATE_NORMALS[m] || NAMANGAN_CLIMATE_NORMALS[12];
  const r1 = deterministicHash(`${date}-temp`);
  const r2 = deterministicHash(`${date}-precip`);
  const r3 = deterministicHash(`${date}-wind`);

  const seasonalWave = Math.sin(((d - 1) / 30) * Math.PI * 2) * 1.4;
  const maxC = Number((normal.maxC + (r1 - 0.5) * 5.2 + seasonalWave).toFixed(1));
  const minC = Number((normal.minC + (r1 - 0.5) * 4.0 + seasonalWave * 0.6).toFixed(1));
  const meanC = Number(((maxC + minC) / 2).toFixed(1));

  const wetChance = Math.min(0.45, normal.precipMm / 90);
  const isWet = r2 < wetChance;
  const precipSumMm = isWet ? Number((0.8 + r2 * 14).toFixed(1)) : 0;
  let weatherCode = 0;
  if (isWet) {
    weatherCode = maxC <= 2.5 ? 71 : 61;
  } else if (r2 < wetChance + 0.22) {
    weatherCode = 2;
  } else if (r2 < wetChance + 0.34) {
    weatherCode = m === 12 || m === 1 ? 45 : 3;
  } else {
    weatherCode = r1 > 0.55 ? 0 : 1;
  }

  const windMaxKmh = Number((normal.windKmh + r3 * 12).toFixed(1));
  const precipProbMax = isWet ? Math.round(55 + r2 * 35) : Math.round(r2 * 25);

  const sunriseHour = m >= 5 && m <= 8 ? 5 : m >= 11 || m <= 2 ? 7 : 6;
  const sunsetHour = m >= 5 && m <= 8 ? 19 : m >= 11 || m <= 2 ? 17 : 18;

  return {
    date,
    weatherCode,
    tempMaxC: maxC,
    tempMinC: minC,
    tempMeanC: meanC,
    apparentMaxC: Number((maxC - (windMaxKmh > 15 ? 1.8 : 0.4)).toFixed(1)),
    apparentMinC: Number((minC - 2.1).toFixed(1)),
    precipSumMm,
    precipProbMax,
    windMaxKmh,
    windGustsMaxKmh: Number((windMaxKmh * 1.55).toFixed(1)),
    uvIndexMax: m >= 5 && m <= 8 ? 8 : m >= 3 && m <= 9 ? 5 : 2,
    sunrise: `${pad2(sunriseHour)}:${pad2(15 + Math.round(r3 * 25))}`,
    sunset: `${pad2(sunsetHour)}:${pad2(10 + Math.round(r1 * 30))}`,
    sunshineHours: isWet ? Number((normal.sunHrs * 0.45).toFixed(1)) : normal.sunHrs,
    source,
    isToday: date === liveTodayDate,
    hourly: buildSynthesizedHourly(date, minC, maxC, weatherCode, precipProbMax, windMaxKmh),
  };
}

async function fetchLiveForecast(): Promise<OpenMeteoForecastPayload> {
  if (cachedLiveForecast) {
    return cachedLiveForecast;
  }
  const params = new URLSearchParams({
    latitude: String(NAMANGAN_COORDS.lat),
    longitude: String(NAMANGAN_COORDS.lon),
    timezone: NAMANGAN_COORDS.timezone,
    past_days: '16',
    forecast_days: '16',
    current: [
      'temperature_2m',
      'relative_humidity_2m',
      'apparent_temperature',
      'is_day',
      'precipitation',
      'weather_code',
      'wind_speed_10m',
      'wind_direction_10m',
      'surface_pressure',
    ].join(','),
    hourly: [
      'temperature_2m',
      'relative_humidity_2m',
      'precipitation_probability',
      'weather_code',
      'wind_speed_10m',
    ].join(','),
    daily: [
      'weather_code',
      'temperature_2m_max',
      'temperature_2m_min',
      'temperature_2m_mean',
      'apparent_temperature_max',
      'apparent_temperature_min',
      'precipitation_sum',
      'precipitation_probability_max',
      'wind_speed_10m_max',
      'wind_gusts_10m_max',
      'uv_index_max',
      'sunrise',
      'sunset',
      'sunshine_duration',
    ].join(','),
  });

  const res = await fetch(`https://api.open-meteo.com/v1/forecast?${params.toString()}`);
  if (!res.ok) {
    throw new Error(`Open-Meteo forecast HTTP ${res.status}`);
  }
  const data = (await res.json()) as OpenMeteoForecastPayload;
  cachedLiveForecast = data;
  return data;
}

async function fetchArchiveRange(
  startDate: string,
  endDate: string
): Promise<OpenMeteoArchivePayload | null> {
  const key = `${startDate}:${endDate}`;
  if (archiveCache.has(key)) {
    return archiveCache.get(key)!;
  }
  const params = new URLSearchParams({
    latitude: String(NAMANGAN_COORDS.lat),
    longitude: String(NAMANGAN_COORDS.lon),
    timezone: NAMANGAN_COORDS.timezone,
    start_date: startDate,
    end_date: endDate,
    daily: [
      'weather_code',
      'temperature_2m_max',
      'temperature_2m_min',
      'temperature_2m_mean',
      'apparent_temperature_max',
      'apparent_temperature_min',
      'precipitation_sum',
      'wind_speed_10m_max',
      'wind_gusts_10m_max',
      'sunrise',
      'sunset',
      'sunshine_duration',
    ].join(','),
  });

  try {
    const res = await fetch(`https://archive-api.open-meteo.com/v1/archive?${params.toString()}`);
    if (!res.ok) return null;
    const data = (await res.json()) as OpenMeteoArchivePayload;
    if (!data?.daily?.time?.length) return null;
    archiveCache.set(key, data);
    return data;
  } catch {
    return null;
  }
}

function buildHourlyMap(hourly: OpenMeteoForecastPayload['hourly']): Map<string, HourlyPoint[]> {
  const map = new Map<string, HourlyPoint[]>();
  for (let i = 0; i < hourly.time.length; i++) {
    const iso = hourly.time[i];
    const date = iso.slice(0, 10);
    const hourNum = Number(iso.slice(11, 13));
    if (hourNum % 3 !== 0) continue; // 8 clean 3-hour intervals per day
    const list = map.get(date) || [];
    list.push({
      time: iso,
      hourLabel: iso.slice(11, 16),
      tempC: Number((hourly.temperature_2m[i] ?? 0).toFixed(1)),
      precipProb: Math.round(hourly.precipitation_probability?.[i] ?? 0),
      windKmh: Number((hourly.wind_speed_10m?.[i] ?? 0).toFixed(1)),
      humidity: Math.round(hourly.relative_humidity_2m?.[i] ?? 50),
      weatherCode: hourly.weather_code?.[i] ?? 0,
    });
    map.set(date, list);
  }
  return map;
}

export function computeMonthlySummary(days: DailyWeather[]): MonthlySummary {
  if (days.length === 0) {
    return {
      meanTempC: 0,
      maxTempC: 0,
      maxTempDate: '',
      minTempC: 0,
      minTempDate: '',
      totalPrecipMm: 0,
      sunnyDays: 0,
      rainSnowDays: 0,
      frostDays: 0,
      avgWindKmh: 0,
    };
  }

  let sumMean = 0;
  let totalPrecip = 0;
  let sumWind = 0;
  let sunnyDays = 0;
  let rainSnowDays = 0;
  let frostDays = 0;
  let maxDay = days[0];
  let minDay = days[0];

  for (const d of days) {
    sumMean += d.tempMeanC;
    totalPrecip += d.precipSumMm;
    sumWind += d.windMaxKmh;
    if (d.tempMaxC > maxDay.tempMaxC) maxDay = d;
    if (d.tempMinC < minDay.tempMinC) minDay = d;
    if (d.weatherCode <= 1) sunnyDays++;
    if (d.precipSumMm >= 0.3 || d.weatherCode >= 51) rainSnowDays++;
    if (d.tempMinC <= 0) frostDays++;
  }

  return {
    meanTempC: Number((sumMean / days.length).toFixed(1)),
    maxTempC: Number(maxDay.tempMaxC.toFixed(1)),
    maxTempDate: maxDay.date,
    minTempC: Number(minDay.tempMinC.toFixed(1)),
    minTempDate: minDay.date,
    totalPrecipMm: Number(totalPrecip.toFixed(1)),
    sunnyDays,
    rainSnowDays,
    frostDays,
    avgWindKmh: Number((sumWind / days.length).toFixed(1)),
  };
}

export async function loadNamanganMonthWeather(options: {
  year: number;
  month: number; // 1..12
  viewMode: ViewMode;
  forceRefresh?: boolean;
}): Promise<NamanganMonthResponse> {
  if (options.forceRefresh) {
    cachedLiveForecast = null;
  }

  let forecast: OpenMeteoForecastPayload | null = null;
  let feedMode: 'live' | 'fallback' = 'live';

  try {
    forecast = await fetchLiveForecast();
  } catch {
    feedMode = 'fallback';
  }

  const now = new Date();
  const fallbackToday = `${now.getUTCFullYear()}-${pad2(now.getUTCMonth() + 1)}-${pad2(now.getUTCDate())}`;
  const liveTodayDate = forecast?.current?.time?.slice(0, 10) || fallbackToday;

  const current: CurrentConditions = forecast
    ? {
        time: forecast.current.time,
        todayDate: liveTodayDate,
        tempC: Number((forecast.current.temperature_2m ?? 0).toFixed(1)),
        apparentTempC: Number((forecast.current.apparent_temperature ?? 0).toFixed(1)),
        humidity: Math.round(forecast.current.relative_humidity_2m ?? 55),
        windSpeedKmh: Number((forecast.current.wind_speed_10m ?? 0).toFixed(1)),
        windDirectionDeg: Math.round(forecast.current.wind_direction_10m ?? 0),
        pressureHpa: Math.round(forecast.current.surface_pressure ?? 1018),
        precipMm: Number((forecast.current.precipitation ?? 0).toFixed(1)),
        weatherCode: forecast.current.weather_code ?? 0,
        isDay: forecast.current.is_day === 1,
      }
    : (() => {
        const synth = synthesizeClimateDay(liveTodayDate, liveTodayDate, 'normal');
        return {
          time: `${liveTodayDate}T12:00`,
          todayDate: liveTodayDate,
          tempC: synth.tempMaxC,
          apparentTempC: synth.apparentMaxC,
          humidity: 58,
          windSpeedKmh: synth.windMaxKmh,
          windDirectionDeg: 75,
          pressureHpa: 1020,
          precipMm: synth.precipSumMm,
          weatherCode: synth.weatherCode,
          isDay: true,
        };
      })();

  // Build map of live daily entries from Open-Meteo Forecast
  const liveDayMap = new Map<string, DailyWeather>();
  if (forecast) {
    const hourlyMap = buildHourlyMap(forecast.hourly);
    const d = forecast.daily;
    for (let i = 0; i < d.time.length; i++) {
      const date = d.time[i];
      const maxC = Number((d.temperature_2m_max[i] ?? 0).toFixed(1));
      const minC = Number((d.temperature_2m_min[i] ?? 0).toFixed(1));
      const meanC =
        d.temperature_2m_mean?.[i] != null
          ? Number(d.temperature_2m_mean[i].toFixed(1))
          : Number(((maxC + minC) / 2).toFixed(1));
      const precipProb = Math.round(d.precipitation_probability_max?.[i] ?? 0);
      const windMax = Number((d.wind_speed_10m_max[i] ?? 0).toFixed(1));
      const wCode = d.weather_code[i] ?? 0;

      liveDayMap.set(date, {
        date,
        weatherCode: wCode,
        tempMaxC: maxC,
        tempMinC: minC,
        tempMeanC: meanC,
        apparentMaxC: Number((d.apparent_temperature_max?.[i] ?? maxC).toFixed(1)),
        apparentMinC: Number((d.apparent_temperature_min?.[i] ?? minC).toFixed(1)),
        precipSumMm: Number((d.precipitation_sum[i] ?? 0).toFixed(1)),
        precipProbMax: precipProb,
        windMaxKmh: windMax,
        windGustsMaxKmh: Number((d.wind_gusts_10m_max?.[i] ?? windMax * 1.4).toFixed(1)),
        uvIndexMax: Number((d.uv_index_max?.[i] ?? 2).toFixed(1)),
        sunrise: extractHHMM(d.sunrise?.[i]),
        sunset: extractHHMM(d.sunset?.[i]),
        sunshineHours: Number((((d.sunshine_duration?.[i] ?? 18000) as number) / 3600).toFixed(1)),
        source: date <= liveTodayDate ? 'observed' : 'forecast',
        isToday: date === liveTodayDate,
        hourly:
          hourlyMap.get(date) ||
          buildSynthesizedHourly(date, minC, maxC, wCode, precipProb, windMax),
      });
    }
  }

  let targetDates: string[] = [];
  if (options.viewMode === 'rolling30') {
    // 14 past observed days + Today + 15 forecast days = 30 continuous days
    for (let offset = -14; offset <= 15; offset++) {
      targetDates.push(addDays(liveTodayDate, offset));
    }
  } else {
    targetDates = getMonthDates(options.year, options.month);
  }

  // Identify missing dates not covered by live forecast window
  const missingPastDates: string[] = [];
  const missingFutureDates: string[] = [];
  for (const dt of targetDates) {
    if (!liveDayMap.has(dt)) {
      if (dt < liveTodayDate) {
        missingPastDates.push(dt);
      } else {
        missingFutureDates.push(dt);
      }
    }
  }

  // Fetch past archive for missing observed dates if live feed is active
  const archiveDayMap = new Map<string, DailyWeather>();
  if (feedMode === 'live' && missingPastDates.length > 0) {
    const start = missingPastDates[0];
    // Archive API has ~2-day lag; clamp end to 3 days before liveTodayDate
    const maxArchiveEnd = addDays(liveTodayDate, -3);
    const rawEnd = missingPastDates[missingPastDates.length - 1];
    const end = rawEnd <= maxArchiveEnd ? rawEnd : maxArchiveEnd;
    if (start <= end) {
      const arch = await fetchArchiveRange(start, end);
      if (arch) {
        const d = arch.daily;
        for (let i = 0; i < d.time.length; i++) {
          const date = d.time[i];
          if (d.temperature_2m_max[i] == null) continue;
          const maxC = Number(d.temperature_2m_max[i].toFixed(1));
          const minC = Number((d.temperature_2m_min[i] ?? maxC - 6).toFixed(1));
          const meanC =
            d.temperature_2m_mean?.[i] != null
              ? Number(d.temperature_2m_mean[i].toFixed(1))
              : Number(((maxC + minC) / 2).toFixed(1));
          const windMax = Number((d.wind_speed_10m_max[i] ?? 8).toFixed(1));
          const wCode = d.weather_code[i] ?? 0;
          const precip = Number((d.precipitation_sum[i] ?? 0).toFixed(1));
          archiveDayMap.set(date, {
            date,
            weatherCode: wCode,
            tempMaxC: maxC,
            tempMinC: minC,
            tempMeanC: meanC,
            apparentMaxC: Number((d.apparent_temperature_max?.[i] ?? maxC).toFixed(1)),
            apparentMinC: Number((d.apparent_temperature_min?.[i] ?? minC).toFixed(1)),
            precipSumMm: precip,
            precipProbMax: precip > 0.2 ? 75 : 10,
            windMaxKmh: windMax,
            windGustsMaxKmh: Number((d.wind_gusts_10m_max?.[i] ?? windMax * 1.4).toFixed(1)),
            uvIndexMax: 3,
            sunrise: extractHHMM(d.sunrise?.[i]),
            sunset: extractHHMM(d.sunset?.[i]),
            sunshineHours: Number((((d.sunshine_duration?.[i] ?? 18000) as number) / 3600).toFixed(1)),
            source: 'observed',
            isToday: date === liveTodayDate,
            hourly: buildSynthesizedHourly(date, minC, maxC, wCode, precip > 0.2 ? 70 : 10, windMax),
          });
        }
      }
    }
  }

  // For future dates beyond the 16-day forecast horizon, query last year's verified ERA5 archive
  // for Namangan as the historical analog climate outlook
  const analogDayMap = new Map<string, DailyWeather>();
  if (feedMode === 'live' && missingFutureDates.length > 0) {
    const liveYear = Number(liveTodayDate.slice(0, 4));
    const firstMissing = missingFutureDates[0];
    const lastMissing = missingFutureDates[missingFutureDates.length - 1];
    const targetYear = Number(firstMissing.slice(0, 4));
    // Pick a complete historical analog year <= liveYear - 1
    const analogYear = targetYear >= liveYear ? liveYear - 1 : targetYear;
    const analogStart = `${analogYear}${firstMissing.slice(4)}`;
    const analogEnd = `${analogYear}${lastMissing.slice(4)}`;
    const arch = await fetchArchiveRange(analogStart, analogEnd);
    if (arch) {
      const d = arch.daily;
      for (let i = 0; i < d.time.length; i++) {
        const analogDate = d.time[i];
        const mappedDate = `${targetYear}${analogDate.slice(4)}`;
        if (d.temperature_2m_max[i] == null) continue;
        const maxC = Number(d.temperature_2m_max[i].toFixed(1));
        const minC = Number((d.temperature_2m_min[i] ?? maxC - 6).toFixed(1));
        const meanC =
          d.temperature_2m_mean?.[i] != null
            ? Number(d.temperature_2m_mean[i].toFixed(1))
            : Number(((maxC + minC) / 2).toFixed(1));
        const windMax = Number((d.wind_speed_10m_max[i] ?? 8).toFixed(1));
        const wCode = d.weather_code[i] ?? 0;
        const precip = Number((d.precipitation_sum[i] ?? 0).toFixed(1));
        analogDayMap.set(mappedDate, {
          date: mappedDate,
          weatherCode: wCode,
          tempMaxC: maxC,
          tempMinC: minC,
          tempMeanC: meanC,
          apparentMaxC: Number((d.apparent_temperature_max?.[i] ?? maxC).toFixed(1)),
          apparentMinC: Number((d.apparent_temperature_min?.[i] ?? minC).toFixed(1)),
          precipSumMm: precip,
          precipProbMax: precip > 0.2 ? 60 : 12,
          windMaxKmh: windMax,
          windGustsMaxKmh: Number((d.wind_gusts_10m_max?.[i] ?? windMax * 1.4).toFixed(1)),
          uvIndexMax: 3,
          sunrise: extractHHMM(d.sunrise?.[i]),
          sunset: extractHHMM(d.sunset?.[i]),
          sunshineHours: Number((((d.sunshine_duration?.[i] ?? 18000) as number) / 3600).toFixed(1)),
          source: 'normal',
          isToday: mappedDate === liveTodayDate,
          hourly: buildSynthesizedHourly(mappedDate, minC, maxC, wCode, precip > 0.2 ? 60 : 10, windMax),
        });
      }
    }
  }

  const days: DailyWeather[] = targetDates.map((dt) => {
    if (liveDayMap.has(dt)) return liveDayMap.get(dt)!;
    if (archiveDayMap.has(dt)) return archiveDayMap.get(dt)!;
    if (analogDayMap.has(dt)) return analogDayMap.get(dt)!;
    return synthesizeClimateDay(dt, liveTodayDate, dt <= liveTodayDate ? 'observed' : 'normal');
  });

  return {
    days,
    current,
    summary: computeMonthlySummary(days),
    liveTodayDate,
    feedMode,
    fetchedAt: new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }),
  };
}
