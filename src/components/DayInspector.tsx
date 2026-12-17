import { Droplets, Sun, Sunrise, Sunset, Thermometer, Wind } from 'lucide-react';
import { DailyWeather, TempUnit } from '../types/weather';
import { convertTempValue, describeWeatherCode, formatTemp } from '../utils/weatherCodes';
import { WeatherIcon } from './WeatherIcon';

interface DayInspectorProps {
  day: DailyWeather | null;
  unit: TempUnit;
}

export function DayInspector({ day, unit }: DayInspectorProps) {
  if (!day) {
    return (
      <aside className="bg-white border border-slate-200 rounded-lg p-6 text-sm text-slate-500">
        Select any day on the calendar or trend chart to inspect hourly telemetry.
      </aside>
    );
  }

  const [y, m, d] = day.date.split('-').map(Number);
  const fullDateLabel = new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });

  const codeInfo = describeWeatherCode(day.weatherCode);
  const sourceLabel =
    day.source === 'observed'
      ? 'Station Observed'
      : day.source === 'forecast'
        ? '16-Day Model Forecast'
        : 'Historical Climate Analog';

  // Build miniature 24h diurnal curve SVG
  const hourly = day.hourly;
  const temps = hourly.map((h) => convertTempValue(h.tempC, unit));
  const minT = Math.min(...temps);
  const maxT = Math.max(...temps);
  const spanT = Math.max(2, maxT - minT);

  const svgW = 320;
  const svgH = 92;
  const padX = 14;
  const padY = 16;

  const points = hourly.map((h, i) => {
    const x = hourly.length === 1 ? svgW / 2 : padX + (i / (hourly.length - 1)) * (svgW - padX * 2);
    const yPos =
      padY +
      (svgH - padY * 2) -
      ((convertTempValue(h.tempC, unit) - minT) / spanT) * (svgH - padY * 2);
    return { x, y: yPos, h };
  });

  const linePath = points
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ');

  return (
    <aside
      className="bg-white border border-slate-200 rounded-lg p-5 sm:p-6 lg:sticky lg:top-6"
      aria-label="Selected day detailed telemetry"
    >
      <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-100">
        <div>
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <span>{sourceLabel}</span>
            {day.isToday && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-semibold text-blue-700">Today</span>
              </>
            )}
          </div>
          <h3 className="text-lg font-semibold text-slate-900 mt-1">{fullDateLabel}</h3>
          <p className="text-sm text-slate-600 mt-0.5">{codeInfo.label}</p>
        </div>
        <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-lg shrink-0">
          <WeatherIcon code={day.weatherCode} className="w-7 h-7" />
        </div>
      </div>

      {/* Primary High / Low / Mean Row */}
      <div className="grid grid-cols-3 gap-3 py-4 border-b border-slate-100">
        <div>
          <div className="text-xs text-slate-500">Day High</div>
          <div className="text-2xl font-mono font-semibold tabular-nums text-slate-900 mt-0.5">
            {formatTemp(day.tempMaxC, unit, 1)}
          </div>
        </div>
        <div>
          <div className="text-xs text-slate-500">Night Low</div>
          <div className="text-2xl font-mono font-semibold tabular-nums text-cyan-700 mt-0.5">
            {formatTemp(day.tempMinC, unit, 1)}
          </div>
        </div>
        <div>
          <div className="text-xs text-slate-500">Daily Mean</div>
          <div className="text-2xl font-mono font-semibold tabular-nums text-slate-700 mt-0.5">
            {formatTemp(day.tempMeanC, unit, 1)}
          </div>
        </div>
      </div>

      {/* Key Meteorological Metrics */}
      <dl className="grid grid-cols-2 gap-x-4 gap-y-3 py-4 border-b border-slate-100 text-xs">
        <div className="flex items-center justify-between">
          <dt className="flex items-center gap-1.5 text-slate-500">
            <Thermometer className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
            <span>Feels Like</span>
          </dt>
          <dd className="font-mono tabular-nums font-medium text-slate-800">
            {formatTemp(day.apparentMinC, unit)} / {formatTemp(day.apparentMaxC, unit)}
          </dd>
        </div>

        <div className="flex items-center justify-between">
          <dt className="flex items-center gap-1.5 text-slate-500">
            <Droplets className="w-3.5 h-3.5 text-blue-500" aria-hidden="true" />
            <span>Precip</span>
          </dt>
          <dd className="font-mono tabular-nums font-medium text-slate-800">
            {day.precipSumMm.toFixed(1)} mm ({day.precipProbMax}%)
          </dd>
        </div>

        <div className="flex items-center justify-between">
          <dt className="flex items-center gap-1.5 text-slate-500">
            <Wind className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
            <span>Max Wind</span>
          </dt>
          <dd className="font-mono tabular-nums font-medium text-slate-800">
            {Math.round(day.windMaxKmh)} km/h
          </dd>
        </div>

        <div className="flex items-center justify-between">
          <dt className="flex items-center gap-1.5 text-slate-500">
            <Wind className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
            <span>Peak Gusts</span>
          </dt>
          <dd className="font-mono tabular-nums font-medium text-slate-800">
            {Math.round(day.windGustsMaxKmh)} km/h
          </dd>
        </div>

        <div className="flex items-center justify-between">
          <dt className="flex items-center gap-1.5 text-slate-500">
            <Sun className="w-3.5 h-3.5 text-amber-500" aria-hidden="true" />
            <span>Sunshine</span>
          </dt>
          <dd className="font-mono tabular-nums font-medium text-slate-800">
            {day.sunshineHours.toFixed(1)} hrs · UV {day.uvIndexMax.toFixed(0)}
          </dd>
        </div>

        <div className="flex items-center justify-between">
          <dt className="flex items-center gap-1.5 text-slate-500">
            <Sunrise className="w-3.5 h-3.5 text-amber-500" aria-hidden="true" />
            <span>Sun Cycle</span>
          </dt>
          <dd className="font-mono tabular-nums font-medium text-slate-800 flex items-center gap-1">
            <span>{day.sunrise}</span>
            <span className="text-slate-300">/</span>
            <Sunset className="w-3 h-3 text-slate-400" aria-hidden="true" />
            <span>{day.sunset}</span>
          </dd>
        </div>
      </dl>

      {/* 3-Hour Diurnal Temperature Curve */}
      <div className="pt-4">
        <div className="flex items-center justify-between text-xs text-slate-500 mb-2">
          <span className="font-medium text-slate-700">24-Hour Diurnal Curve</span>
          <span className="font-mono">Asia/Tashkent</span>
        </div>

        <svg viewBox={`0 0 ${svgW} ${svgH}`} className="w-full h-auto bg-slate-50 rounded-md border border-slate-100">
          <path d={linePath} fill="none" stroke="#2563eb" strokeWidth="2" />
          {points.map((p) => (
            <g key={p.h.hourLabel}>
              <circle cx={p.x} cy={p.y} r="3" fill="#2563eb" stroke="#ffffff" strokeWidth="1.5" />
            </g>
          ))}
        </svg>

        {/* Compact 3-hour tabular strip */}
        <div className="grid grid-cols-4 gap-2 mt-3">
          {hourly.map((slot) => (
            <div
              key={slot.hourLabel}
              className="bg-slate-50 border border-slate-100 rounded px-2 py-1.5 text-center"
            >
              <div className="text-[11px] font-mono text-slate-500">{slot.hourLabel}</div>
              <div className="text-xs font-mono font-semibold tabular-nums text-slate-900 mt-0.5">
                {formatTemp(slot.tempC, unit)}
              </div>
              <div className="text-[10px] font-mono tabular-nums text-blue-600">
                {slot.precipProb}%
              </div>
            </div>
          ))}
        </div>
      </div>
    </aside>
  );
}
