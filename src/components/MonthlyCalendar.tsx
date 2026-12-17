import { DailyWeather, TempUnit, ViewMode } from '../types/weather';
import { describeWeatherCode, formatTemp } from '../utils/weatherCodes';
import { WeatherIcon } from './WeatherIcon';

interface MonthlyCalendarProps {
  days: DailyWeather[];
  viewMode: ViewMode;
  unit: TempUnit;
  selectedDate: string;
  onSelectDate: (date: string) => void;
}

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export function MonthlyCalendar({
  days,
  viewMode,
  unit,
  selectedDate,
  onSelectDate,
}: MonthlyCalendarProps) {
  if (days.length === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-lg p-8 text-center text-sm text-slate-500">
        No monthly weather records available.
      </div>
    );
  }

  // Compute global min/max across the month for proportional thermal bars
  const globalMin = Math.min(...days.map((d) => d.tempMinC));
  const globalMax = Math.max(...days.map((d) => d.tempMaxC));
  const globalSpan = Math.max(4, globalMax - globalMin);

  // Leading empty slots for Calendar Month alignment (Monday = 0 .. Sunday = 6)
  let leadingEmptyCount = 0;
  if (viewMode === 'calendar') {
    const [y, m, d] = days[0].date.split('-').map(Number);
    const jsDay = new Date(Date.UTC(y, m - 1, d)).getUTCDay(); // 0=Sun..6=Sat
    leadingEmptyCount = jsDay === 0 ? 6 : jsDay - 1;
  }

  const formatCellDate = (iso: string) => {
    const [y, m, d] = iso.split('-').map(Number);
    if (viewMode === 'calendar') {
      return String(d);
    }
    return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      timeZone: 'UTC',
    });
  };

  return (
    <div className="bg-white border border-slate-200 rounded-lg p-4 sm:p-5">
      {/* Weekday Header (in Calendar mode) */}
      {viewMode === 'calendar' && (
        <div className="grid grid-cols-7 gap-2 pb-2 mb-2 border-b border-slate-100">
          {WEEKDAYS.map((wd) => (
            <div
              key={wd}
              className="text-center text-xs font-medium text-slate-500 py-1"
            >
              {wd}
            </div>
          ))}
        </div>
      )}

      <div
        className={
          viewMode === 'calendar'
            ? 'grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 gap-2'
            : 'grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 lg:grid-cols-6 gap-2.5'
        }
      >
        {leadingEmptyCount > 0 &&
          Array.from({ length: leadingEmptyCount }).map((_, idx) => (
            <div
              key={`empty-${idx}`}
              className="hidden md:block rounded-md bg-slate-50/50 border border-dashed border-slate-100 min-h-[112px]"
              aria-hidden="true"
            />
          ))}

        {days.map((day) => {
          const isSelected = day.date === selectedDate;
          const info = describeWeatherCode(day.weatherCode);
          const leftPct = ((day.tempMinC - globalMin) / globalSpan) * 100;
          const widthPct = Math.max(8, ((day.tempMaxC - day.tempMinC) / globalSpan) * 100);
          const sourceShort =
            day.source === 'observed' ? 'Obs' : day.source === 'forecast' ? 'Fcst' : 'Norm';

          return (
            <button
              key={day.date}
              type="button"
              onClick={() => onSelectDate(day.date)}
              aria-pressed={isSelected}
              className={`group text-left rounded-md p-2.5 transition-colors duration-150 min-h-[112px] flex flex-col justify-between focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 ${
                isSelected
                  ? 'bg-blue-50/60 border border-blue-600 ring-1 ring-blue-600'
                  : day.isToday
                    ? 'bg-slate-50 border border-slate-400 hover:border-slate-500'
                    : 'bg-white border border-slate-200 hover:border-slate-300 hover:bg-slate-50/70'
              }`}
            >
              {/* Top row: Day number + weather icon */}
              <div className="flex items-start justify-between gap-1 w-full">
                <div className="flex items-baseline gap-1.5 min-w-0">
                  <span
                    className={`text-sm font-mono tabular-nums font-semibold ${
                      day.isToday ? 'text-blue-700' : 'text-slate-900'
                    }`}
                  >
                    {formatCellDate(day.date)}
                  </span>
                  {day.isToday && (
                    <span className="text-[10px] font-semibold text-blue-700 whitespace-nowrap">
                      Today
                    </span>
                  )}
                </div>
                <WeatherIcon code={day.weatherCode} className="w-4 h-4 shrink-0" />
              </div>

              {/* Middle: Condition + Temps */}
              <div className="mt-2 w-full">
                <div className="text-[11px] text-slate-500 truncate">{info.shortLabel}</div>
                <div className="flex items-baseline justify-between gap-1 mt-0.5 font-mono tabular-nums">
                  <span className="text-sm font-semibold text-slate-900">
                    {formatTemp(day.tempMaxC, unit)}
                  </span>
                  <span className="text-xs text-cyan-700">
                    {formatTemp(day.tempMinC, unit)}
                  </span>
                </div>

                {/* Proportional Thermal Range Bar */}
                <div className="w-full h-1 bg-slate-100 rounded-full mt-1.5 overflow-hidden relative">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-cyan-600 to-amber-500 absolute top-0"
                    style={{
                      left: `${Math.max(0, Math.min(92, leftPct))}%`,
                      width: `${Math.min(100 - leftPct, widthPct)}%`,
                    }}
                  />
                </div>
              </div>

              {/* Bottom: Precip & source */}
              <div className="flex items-center justify-between gap-1 mt-2 pt-1.5 border-t border-slate-100 w-full text-[10px] font-mono tabular-nums">
                <span className={day.precipSumMm > 0 ? 'text-blue-700 font-medium' : 'text-slate-400'}>
                  {day.precipSumMm > 0 ? `${day.precipSumMm.toFixed(1)}mm` : '0.0mm'}
                </span>
                <span className="text-slate-400">{sourceShort}</span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Quiet Footer Key */}
      <div className="mt-4 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <span>Obs: Station Observed</span>
          <span aria-hidden="true">·</span>
          <span>Fcst: 16-Day Live Forecast</span>
          <span aria-hidden="true">·</span>
          <span>Norm: Historical Climate Analog</span>
        </div>
        <span className="font-mono tabular-nums">
          Thermal bar scaled {formatTemp(globalMin, unit)} to {formatTemp(globalMax, unit)}
        </span>
      </div>
    </div>
  );
}
