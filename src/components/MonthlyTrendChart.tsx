import React, { useMemo, useState } from 'react';
import { DailyWeather, TempUnit } from '../types/weather';
import { convertTempValue, describeWeatherCode, formatTemp } from '../utils/weatherCodes';

interface MonthlyTrendChartProps {
  days: DailyWeather[];
  unit: TempUnit;
  selectedDate: string;
  onSelectDate: (date: string) => void;
}

export function MonthlyTrendChart({
  days,
  unit,
  selectedDate,
  onSelectDate,
}: MonthlyTrendChartProps) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const chartGeom = useMemo(() => {
    const width = 920;
    const height = 280;
    const padLeft = 46;
    const padRight = 24;
    const padTop = 24;
    const padBottom = 38;
    const innerW = width - padLeft - padRight;
    const innerH = height - padTop - padBottom;

    if (days.length === 0) {
      return null;
    }

    const highs = days.map((d) => convertTempValue(d.tempMaxC, unit));
    const lows = days.map((d) => convertTempValue(d.tempMinC, unit));
    const rawMin = Math.min(...lows);
    const rawMax = Math.max(...highs);
    const tempSpan = Math.max(6, rawMax - rawMin);
    const yMin = Math.floor((rawMin - tempSpan * 0.14) / 2) * 2;
    const yMax = Math.ceil((rawMax + tempSpan * 0.14) / 2) * 2;

    const maxPrecip = Math.max(10, ...days.map((d) => d.precipSumMm));

    const xAt = (idx: number) =>
      days.length === 1 ? padLeft + innerW / 2 : padLeft + (idx / (days.length - 1)) * innerW;

    const yTemp = (val: number) =>
      padTop + innerH - ((val - yMin) / Math.max(1, yMax - yMin)) * innerH;

    const highPoints = days.map((d, i) => ({
      x: xAt(i),
      y: yTemp(convertTempValue(d.tempMaxC, unit)),
    }));
    const lowPoints = days.map((d, i) => ({
      x: xAt(i),
      y: yTemp(convertTempValue(d.tempMinC, unit)),
    }));

    const highPath = highPoints
      .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
      .join(' ');
    const lowPath = lowPoints
      .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
      .join(' ');

    const areaPath = [
      ...highPoints.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`),
      ...[...lowPoints].reverse().map((p) => `L ${p.x.toFixed(1)} ${p.y.toFixed(1)}`),
      'Z',
    ].join(' ');

    // 4 horizontal grid ticks
    const yTicks: number[] = [];
    const step = (yMax - yMin) / 4;
    for (let t = 0; t <= 4; t++) {
      yTicks.push(Math.round(yMin + step * t));
    }

    const freezingVal = unit === 'C' ? 0 : 32;
    const showZeroLine = freezingVal >= yMin && freezingVal <= yMax;
    const zeroY = yTemp(freezingVal);

    return {
      width,
      height,
      padLeft,
      padRight,
      padTop,
      padBottom,
      innerW,
      innerH,
      yMin,
      yMax,
      maxPrecip,
      xAt,
      yTemp,
      highPoints,
      lowPoints,
      highPath,
      lowPath,
      areaPath,
      yTicks,
      showZeroLine,
      zeroY,
    };
  }, [days, unit]);

  if (!chartGeom || days.length === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-lg p-6 text-sm text-slate-500">
        No daily series available for chart rendering.
      </div>
    );
  }

  const activeIdx =
    hoveredIdx !== null
      ? hoveredIdx
      : Math.max(
          0,
          days.findIndex((d) => d.date === selectedDate)
        );
  const activeDay = days[activeIdx] || days[0];
  const activeX = chartGeom.xAt(activeIdx);
  const activeHighY = chartGeom.highPoints[activeIdx]?.y ?? 0;
  const activeLowY = chartGeom.lowPoints[activeIdx]?.y ?? 0;

  const handlePointerMove = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = ((e.clientX - rect.left) / rect.width) * chartGeom.width;
    const clamped = Math.max(
      chartGeom.padLeft,
      Math.min(chartGeom.width - chartGeom.padRight, relX)
    );
    const ratio = (clamped - chartGeom.padLeft) / Math.max(1, chartGeom.innerW);
    const idx = Math.round(ratio * (days.length - 1));
    setHoveredIdx(Math.max(0, Math.min(days.length - 1, idx)));
  };

  const formatShortDate = (iso: string) => {
    const [y, m, d] = iso.split('-').map(Number);
    return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      timeZone: 'UTC',
    });
  };

  return (
    <section
      id="trends"
      className="bg-white border border-slate-200 rounded-lg p-5 sm:p-6"
      aria-label="Monthly temperature and precipitation trend chart"
    >
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 pb-4 border-b border-slate-100">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            30-Day Thermal Envelope &amp; Precipitation
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Hover across the timeline to inspect daily extrema, or click any date to open it in the
            day inspector.
          </p>
        </div>

        {/* Live Crosshair Telemetry HUD */}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-mono tabular-nums bg-slate-50 border border-slate-200 rounded-md px-3 py-2 text-slate-700">
          <span className="font-semibold text-slate-900">{formatShortDate(activeDay.date)}</span>
          <span aria-hidden="true" className="text-slate-300">
            |
          </span>
          <span>{describeWeatherCode(activeDay.weatherCode).shortLabel}</span>
          <span aria-hidden="true" className="text-slate-300">
            |
          </span>
          <span className="text-amber-700">
            High {formatTemp(activeDay.tempMaxC, unit, 1)}
          </span>
          <span className="text-cyan-700">
            Low {formatTemp(activeDay.tempMinC, unit, 1)}
          </span>
          <span className="text-blue-700">
            Precip {activeDay.precipSumMm.toFixed(1)} mm
          </span>
          <span className="text-slate-600">Wind {Math.round(activeDay.windMaxKmh)} km/h</span>
        </div>
      </div>

      <div className="mt-4">
        <svg
          viewBox={`0 0 ${chartGeom.width} ${chartGeom.height}`}
          className="w-full h-auto cursor-crosshair select-none"
          onMouseMove={handlePointerMove}
          onMouseLeave={() => setHoveredIdx(null)}
          onClick={() => onSelectDate(activeDay.date)}
          role="img"
          aria-label="Namangan daily high and low temperature with precipitation chart"
        >
          <defs>
            <linearGradient id="thermalBand" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#d97706" stopOpacity="0.16" />
              <stop offset="100%" stopColor="#0891b2" stopOpacity="0.06" />
            </linearGradient>
          </defs>

          {/* Horizontal Gridlines */}
          {chartGeom.yTicks.map((tick) => {
            const y = chartGeom.yTemp(tick);
            return (
              <g key={tick}>
                <line
                  x1={chartGeom.padLeft}
                  y1={y}
                  x2={chartGeom.width - chartGeom.padRight}
                  y2={y}
                  stroke="#e2e8f0"
                  strokeWidth="1"
                />
                <text
                  x={chartGeom.padLeft - 8}
                  y={y + 4}
                  textAnchor="end"
                  className="fill-slate-400 text-[11px] font-mono tabular-nums"
                >
                  {tick}°
                </text>
              </g>
            );
          })}

          {/* Freezing 0C / 32F reference line */}
          {chartGeom.showZeroLine && (
            <g>
              <line
                x1={chartGeom.padLeft}
                y1={chartGeom.zeroY}
                x2={chartGeom.width - chartGeom.padRight}
                y2={chartGeom.zeroY}
                stroke="#94a3b8"
                strokeWidth="1"
                strokeDasharray="4 4"
              />
              <text
                x={chartGeom.width - chartGeom.padRight}
                y={chartGeom.zeroY - 4}
                textAnchor="end"
                className="fill-slate-400 text-[10px] font-mono"
              >
                {unit === 'C' ? '0°C Frost' : '32°F Frost'}
              </text>
            </g>
          )}

          {/* Precipitation Bars along bottom */}
          {days.map((d, i) => {
            if (d.precipSumMm <= 0) return null;
            const barH = Math.max(
              3,
              (d.precipSumMm / chartGeom.maxPrecip) * (chartGeom.innerH * 0.34)
            );
            const x = chartGeom.xAt(i);
            const barW = Math.max(6, Math.min(14, chartGeom.innerW / days.length - 4));
            return (
              <rect
                key={`precip-${d.date}`}
                x={x - barW / 2}
                y={chartGeom.padTop + chartGeom.innerH - barH}
                width={barW}
                height={barH}
                rx="1.5"
                fill={i === activeIdx ? '#2563eb' : '#93c5fd'}
                opacity={i === activeIdx ? 0.9 : 0.65}
              />
            );
          })}

          {/* Thermal Envelope Area */}
          <path d={chartGeom.areaPath} fill="url(#thermalBand)" />

          {/* Daily Low & High Curves */}
          <path
            d={chartGeom.lowPath}
            fill="none"
            stroke="#0891b2"
            strokeWidth="2"
            strokeDasharray="5 3"
          />
          <path d={chartGeom.highPath} fill="none" stroke="#d97706" strokeWidth="2.25" />

          {/* Active Crosshair */}
          <line
            x1={activeX}
            y1={chartGeom.padTop}
            x2={activeX}
            y2={chartGeom.padTop + chartGeom.innerH}
            stroke="#475569"
            strokeWidth="1"
            strokeDasharray="3 3"
          />
          <circle
            cx={activeX}
            cy={activeHighY}
            r="4.5"
            fill="#d97706"
            stroke="#ffffff"
            strokeWidth="2"
          />
          <circle
            cx={activeX}
            cy={activeLowY}
            r="4.5"
            fill="#0891b2"
            stroke="#ffffff"
            strokeWidth="2"
          />

          {/* X-axis date ticks (every ~5 days + last) */}
          {days.map((d, i) => {
            const showTick =
              i === 0 || i === days.length - 1 || i % Math.max(4, Math.floor(days.length / 6)) === 0;
            if (!showTick) return null;
            const x = chartGeom.xAt(i);
            return (
              <text
                key={`xtick-${d.date}`}
                x={x}
                y={chartGeom.height - 12}
                textAnchor={i === 0 ? 'start' : i === days.length - 1 ? 'end' : 'middle'}
                className="fill-slate-500 text-[11px] font-mono tabular-nums"
              >
                {formatShortDate(d.date)}
              </text>
            );
          })}
        </svg>
      </div>

      {/* Legend */}
      <div className="mt-3 pt-3 border-t border-slate-100 flex flex-wrap items-center gap-6 text-xs text-slate-600">
        <div className="flex items-center gap-2">
          <span className="inline-block w-4 h-0.5 bg-amber-600" aria-hidden="true" />
          <span>Daily High ({unit === 'C' ? '°C' : '°F'})</span>
        </div>
        <div className="flex items-center gap-2">
          <span
            className="inline-block w-4 h-0.5 border-t-2 border-dashed border-cyan-600"
            aria-hidden="true"
          />
          <span>Daily Low ({unit === 'C' ? '°C' : '°F'})</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="inline-block w-3 h-3 bg-blue-300 rounded-xs" aria-hidden="true" />
          <span>Precipitation (mm)</span>
        </div>
      </div>
    </section>
  );
}
