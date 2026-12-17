import {
  Cloud,
  CloudDrizzle,
  CloudFog,
  CloudLightning,
  CloudRain,
  CloudSnow,
  CloudSun,
  Sun,
} from 'lucide-react';
import { describeWeatherCode } from '../utils/weatherCodes';

interface WeatherIconProps {
  code: number;
  className?: string;
}

export function WeatherIcon({ code, className = 'w-5 h-5' }: WeatherIconProps) {
  const info = describeWeatherCode(code);

  if (code === 0) {
    return <Sun className={`${className} text-amber-500`} aria-hidden="true" />;
  }
  if (code === 1) {
    return <CloudSun className={`${className} text-amber-500`} aria-hidden="true" />;
  }
  if (code === 2) {
    return <CloudSun className={`${className} text-slate-500`} aria-hidden="true" />;
  }
  if (info.category === 'fog') {
    return <CloudFog className={`${className} text-slate-400`} aria-hidden="true" />;
  }
  if (info.category === 'snow') {
    return <CloudSnow className={`${className} text-cyan-600`} aria-hidden="true" />;
  }
  if (info.category === 'storm') {
    return <CloudLightning className={`${className} text-indigo-600`} aria-hidden="true" />;
  }
  if ([51, 53, 55, 56, 57].includes(code)) {
    return <CloudDrizzle className={`${className} text-blue-500`} aria-hidden="true" />;
  }
  if (info.category === 'rain') {
    return <CloudRain className={`${className} text-blue-600`} aria-hidden="true" />;
  }
  return <Cloud className={`${className} text-slate-500`} aria-hidden="true" />;
}
