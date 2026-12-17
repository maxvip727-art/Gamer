import { WeatherCategory } from '../types/weather';

export interface WeatherCodeInfo {
  label: string;
  shortLabel: string;
  category: WeatherCategory;
}

export function describeWeatherCode(code: number): WeatherCodeInfo {
  if (code === 0) {
    return { label: 'Clear Sky', shortLabel: 'Clear', category: 'clear' };
  }
  if (code === 1) {
    return { label: 'Mainly Clear', shortLabel: 'Mainly Clear', category: 'clear' };
  }
  if (code === 2) {
    return { label: 'Partly Cloudy', shortLabel: 'Partly Cloudy', category: 'cloudy' };
  }
  if (code === 3) {
    return { label: 'Overcast', shortLabel: 'Overcast', category: 'cloudy' };
  }
  if (code === 45 || code === 48) {
    return { label: 'Valley Fog', shortLabel: 'Fog', category: 'fog' };
  }
  if ([51, 53, 55, 56, 57].includes(code)) {
    return { label: 'Light Drizzle', shortLabel: 'Drizzle', category: 'rain' };
  }
  if ([61, 63, 65, 66, 67, 80, 81, 82].includes(code)) {
    if (code === 65 || code === 82) {
      return { label: 'Heavy Rain', shortLabel: 'Heavy Rain', category: 'rain' };
    }
    if (code === 61 || code === 80) {
      return { label: 'Light Rain', shortLabel: 'Light Rain', category: 'rain' };
    }
    return { label: 'Moderate Rain', shortLabel: 'Rain', category: 'rain' };
  }
  if ([71, 73, 75, 77, 85, 86].includes(code)) {
    if (code === 75 || code === 86) {
      return { label: 'Heavy Snow', shortLabel: 'Heavy Snow', category: 'snow' };
    }
    if (code === 71 || code === 85) {
      return { label: 'Light Snow', shortLabel: 'Light Snow', category: 'snow' };
    }
    return { label: 'Snowfall', shortLabel: 'Snow', category: 'snow' };
  }
  if ([95, 96, 99].includes(code)) {
    return { label: 'Thunderstorm', shortLabel: 'Storm', category: 'storm' };
  }
  return { label: 'Variable Clouds', shortLabel: 'Cloudy', category: 'cloudy' };
}

export function formatTemp(tempC: number, unit: 'C' | 'F', decimals = 0): string {
  const val = unit === 'C' ? tempC : (tempC * 9) / 5 + 32;
  return `${val.toFixed(decimals)}°`;
}

export function convertTempValue(tempC: number, unit: 'C' | 'F'): number {
  return unit === 'C' ? tempC : (tempC * 9) / 5 + 32;
}

export function formatWind(kmh: number): string {
  return `${Math.round(kmh)} km/h`;
}

export function compassDirection(deg: number): string {
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  const idx = Math.round(((deg % 360) + 360) % 360 / 45) % 8;
  return dirs[idx];
}
