import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Droplets,
  Gauge,
  RefreshCw,
  Sun,
  Wind,
} from 'lucide-react';
import { DailyLogTable } from './components/DailyLogTable';
import { DayInspector } from './components/DayInspector';
import { MonthlyCalendar } from './components/MonthlyCalendar';
import { MonthlyTrendChart } from './components/MonthlyTrendChart';
import { WeatherIcon } from './components/WeatherIcon';
import { loadNamanganMonthWeather, NAMANGAN_COORDS } from './services/namanganWeather';
import { NamanganMonthResponse, TempUnit, ViewMode } from './types/weather';
import { compassDirection, describeWeatherCode, formatTemp } from './utils/weatherCodes';

const HERO_IMAGE_PATH = '/src/assets/images/namangan_valley_skyline_1797509029513.jpg';

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const INITIAL_NOW = new Date();

export default function App() {
  const [year, setYear] = useState<number>(INITIAL_NOW.getFullYear());
  const [month, setMonth] = useState<number>(INITIAL_NOW.getMonth() + 1); // 1..12
  const [viewMode, setViewMode] = useState<ViewMode>('calendar');
  const [unit, setUnit] = useState<TempUnit>('C');
  const [data, setData] = useState<NamanganMonthResponse | null>(null);
  const [selectedDate, setSelectedDate] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [imgFailed, setImgFailed] = useState<boolean>(false);
  const hasSyncedInitialMonthRef = useRef<boolean>(false);

  const fetchMonthData = useCallback(
    async (targetYear: number, targetMonth: number, mode: ViewMode, forceRefresh = false) => {
      setLoading(true);
      setErrorMsg(null);
      try {
        const res = await loadNamanganMonthWeather({
          year: targetYear,
          month: targetMonth,
          viewMode: mode,
          forceRefresh,
        });

        // On initial load, sync selector to the live API month/year if needed
        if (!hasSyncedInitialMonthRef.current && res.liveTodayDate) {
          const [ly, lm] = res.liveTodayDate.split('-').map(Number);
          hasSyncedInitialMonthRef.current = true;
          if (ly !== targetYear || lm !== targetMonth) {
            setYear(ly);
            setMonth(lm);
            return;
          }
        }

        setData(res);
        const todayMatch = res.days.find((d) => d.isToday);
        setSelectedDate((prev) => {
          if (prev && res.days.some((d) => d.date === prev)) return prev;
          return todayMatch ? todayMatch.date : res.days[0]?.date || '';
        });
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : 'Unable to load Namangan weather feed.');
      } finally {
        setLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    void fetchMonthData(year, month, viewMode);
  }, [year, month, viewMode, fetchMonthData]);

  const selectedDay = useMemo(() => {
    if (!data || data.days.length === 0) return null;
    return data.days.find((d) => d.date === selectedDate) || data.days[0];
  }, [data, selectedDate]);

  const handleStepMonth = (delta: number) => {
    setViewMode('calendar');
    let nextMonth = month + delta;
    let nextYear = year;
    if (nextMonth < 1) {
      nextMonth = 12;
      nextYear -= 1;
    } else if (nextMonth > 12) {
      nextMonth = 1;
      nextYear += 1;
    }
    setYear(nextYear);
    setMonth(nextMonth);
  };

  const handleJumpToday = () => {
    const refDate = data?.liveTodayDate;
    if (refDate) {
      const [ly, lm] = refDate.split('-').map(Number);
      setYear(ly);
      setMonth(lm);
      setSelectedDate(refDate);
    } else {
      const d = new Date();
      setYear(d.getFullYear());
      setMonth(d.getMonth() + 1);
    }
  };

  const handleExportCsv = () => {
    if (!data || data.days.length === 0) return;
    const headers = [
      'Date',
      'Condition',
      `High (${unit})`,
      `Low (${unit})`,
      `Mean (${unit})`,
      'Precipitation (mm)',
      'Precip Prob (%)',
      'Max Wind (km/h)',
      'Sunshine (hrs)',
      'Source',
    ];
    const fmt = (c: number) => (unit === 'C' ? c.toFixed(1) : ((c * 9) / 5 + 32).toFixed(1));
    const rows = data.days.map((d) => [
      d.date,
      `"${describeWeatherCode(d.weatherCode).label}"`,
      fmt(d.tempMaxC),
      fmt(d.tempMinC),
      fmt(d.tempMeanC),
      d.precipSumMm.toFixed(1),
      String(d.precipProbMax),
      d.windMaxKmh.toFixed(1),
      d.sunshineHours.toFixed(1),
      d.source,
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download =
      viewMode === 'rolling30'
        ? `namangan-30-day-weather.csv`
        : `namangan-weather-${year}-${String(month).padStart(2, '0')}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const periodHeading =
    viewMode === 'rolling30'
      ? '30-Day Live Window'
      : `${MONTH_NAMES[month - 1]} ${year}`;

  const yearOptions = useMemo(() => {
    const base = data?.liveTodayDate
      ? Number(data.liveTodayDate.slice(0, 4))
      : INITIAL_NOW.getFullYear();
    return [base - 2, base - 1, base, base + 1];
  }, [data?.liveTodayDate]);

  const currentInfo = data ? describeWeatherCode(data.current.weatherCode) : null;

  const formatShortDate = (iso: string) => {
    if (!iso) return '—';
    const [y, m, d] = iso.split('-').map(Number);
    return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      timeZone: 'UTC',
    });
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* Top Bar Contract: Brand wordmark — 4 single-line links — 1 primary action */}
      <header className="bg-white border-b border-slate-200">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          <a
            href="#overview"
            className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            Namangan Skywatch
          </a>

          <nav
            className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600"
            aria-label="Primary navigation"
          >
            <a
              href="#overview"
              className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Overview
            </a>
            <a
              href="#calendar"
              className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Monthly Calendar
            </a>
            <a
              href="#trends"
              className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Thermal Trend
            </a>
            <a
              href="#daily-log"
              className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Daily Log
            </a>
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={!data || loading}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Export CSV</span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-[1280px] w-full mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
        {/* Error state if fatal */}
        {errorMsg && (
          <div
            role="alert"
            className="bg-rose-50 border border-rose-200 rounded-lg px-4 py-3 text-sm text-rose-800 flex items-center justify-between gap-4"
          >
            <span>{errorMsg}</span>
            <button
              type="button"
              onClick={() => void fetchMonthData(year, month, viewMode, true)}
              className="px-3 py-1.5 text-xs font-medium bg-white border border-rose-300 rounded text-rose-800 hover:bg-rose-100 whitespace-nowrap"
            >
              Retry Feed
            </button>
          </div>
        )}

        {/* Section 1: Hero Station Split (2 columns items-stretch) */}
        <section id="overview" className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
            {/* Left: Live Station Telemetry Card */}
            <div className="lg:col-span-7 bg-white border border-slate-200 rounded-lg p-6 sm:p-7 flex flex-col justify-between">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium text-slate-700">Namangan, Uzbekistan</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      {NAMANGAN_COORDS.lat.toFixed(4)}° N, {NAMANGAN_COORDS.lon.toFixed(4)}° E
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{NAMANGAN_COORDS.elevationM} m ASL</span>
                  </div>
                  {data && (
                    <span className="font-mono text-slate-500">
                      {data.feedMode === 'live'
                        ? `Live Station · ${data.fetchedAt}`
                        : 'Climate Baseline'}
                    </span>
                  )}
                </div>

                <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 mt-3 text-balance">
                  Namangan Monthly Weather Observatory
                </h1>
                <p className="text-sm text-slate-600 mt-1.5 max-w-2xl">
                  Full-month temperature envelopes, precipitation logs, and 3-hour diurnal curves
                  calibrated for the Fergana Valley basin.
                </p>
              </div>

              {/* Current Live Snapshot */}
              {loading && !data ? (
                <div className="mt-6 pt-6 border-t border-slate-100 grid grid-cols-2 sm:grid-cols-4 gap-4 animate-pulse">
                  <div className="h-14 bg-slate-100 rounded" />
                  <div className="h-14 bg-slate-100 rounded" />
                  <div className="h-14 bg-slate-100 rounded" />
                  <div className="h-14 bg-slate-100 rounded" />
                </div>
              ) : (
                data && (
                  <div className="mt-6 pt-5 border-t border-slate-100 flex flex-col sm:flex-row sm:items-end justify-between gap-6">
                    <div className="flex items-center gap-4">
                      <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg">
                        <WeatherIcon code={data.current.weatherCode} className="w-9 h-9" />
                      </div>
                      <div>
                        <div className="text-xs text-slate-500">Current Conditions</div>
                        <div className="flex items-baseline gap-2.5 mt-0.5">
                          <span className="text-4xl font-mono font-bold tabular-nums text-slate-900">
                            {formatTemp(data.current.tempC, unit, 1)}
                          </span>
                          <span className="text-sm font-medium text-slate-700">
                            {currentInfo?.label}
                          </span>
                        </div>
                        <div className="text-xs text-slate-500 font-mono tabular-nums mt-0.5">
                          Feels like {formatTemp(data.current.apparentTempC, unit, 1)} · Today{' '}
                          {formatShortDate(data.liveTodayDate)}
                        </div>
                      </div>
                    </div>

                    <dl className="grid grid-cols-3 gap-5 text-xs">
                      <div>
                        <dt className="flex items-center gap-1 text-slate-500">
                          <Droplets className="w-3.5 h-3.5 text-blue-500" aria-hidden="true" />
                          <span>Humidity</span>
                        </dt>
                        <dd className="text-base font-mono font-semibold tabular-nums text-slate-900 mt-1">
                          {data.current.humidity}%
                        </dd>
                      </div>
                      <div>
                        <dt className="flex items-center gap-1 text-slate-500">
                          <Wind className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                          <span>Wind</span>
                        </dt>
                        <dd className="text-base font-mono font-semibold tabular-nums text-slate-900 mt-1">
                          {Math.round(data.current.windSpeedKmh)}{' '}
                          <span className="text-xs font-normal text-slate-500">
                            km/h {compassDirection(data.current.windDirectionDeg)}
                          </span>
                        </dd>
                      </div>
                      <div>
                        <dt className="flex items-center gap-1 text-slate-500">
                          <Gauge className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                          <span>Pressure</span>
                        </dt>
                        <dd className="text-base font-mono font-semibold tabular-nums text-slate-900 mt-1">
                          {data.current.pressureHpa}{' '}
                          <span className="text-xs font-normal text-slate-500">hPa</span>
                        </dd>
                      </div>
                    </dl>
                  </div>
                )
              )}
            </div>

            {/* Right: Atmospheric Namangan Valley Image Card */}
            <div className="lg:col-span-5 relative rounded-lg overflow-hidden border border-slate-200 min-h-[220px] bg-gradient-to-br from-slate-800 via-slate-700 to-sky-900">
              {!imgFailed ? (
                <img
                  src={HERO_IMAGE_PATH}
                  alt="Morning mist across irrigated orchards in the Fergana Valley near Namangan with snow-dusted Chatkal mountains behind"
                  referrerPolicy="no-referrer"
                  onError={() => setImgFailed(true)}
                  className="w-full h-full lg:h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center p-6 text-slate-200">
                  <div className="text-center">
                    <Sun className="w-8 h-8 mx-auto mb-2 text-amber-400" aria-hidden="true" />
                    <div className="text-sm font-medium">Fergana Valley Basin</div>
                    <div className="text-xs text-slate-300 mt-1">Namangan Station · 442 m ASL</div>
                  </div>
                </div>
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-slate-950/25 to-transparent pointer-events-none" />
              <div className="absolute bottom-0 inset-x-0 p-5 text-white">
                <div className="text-xs font-mono text-slate-200">
                  Fergana Valley · Chatkal Range Foothills
                </div>
                <div className="text-sm font-medium text-white mt-0.5">
                  Continental Basin Microclimate · Asia/Tashkent (UTC+5)
                </div>
              </div>
            </div>
          </div>

          {/* Full-Width 4-Column Monthly Summary KPI Strip */}
          {data && (
            <div className="bg-white border border-slate-200 rounded-lg divide-y sm:divide-y-0 sm:divide-x divide-slate-200 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4">
              <div className="p-4 sm:p-5">
                <div className="text-xs text-slate-500">Monthly Mean Temperature</div>
                <div className="text-2xl font-mono font-semibold tabular-nums text-slate-900 mt-1">
                  {formatTemp(data.summary.meanTempC, unit, 1)}
                  <span className="text-xs font-normal text-slate-400 ml-1.5">
                    {unit === 'C' ? '°C' : '°F'}
                  </span>
                </div>
                <div className="text-xs text-slate-500 mt-1 font-mono tabular-nums">
                  {data.days.length}-day average · Wind {data.summary.avgWindKmh} km/h
                </div>
              </div>

              <div className="p-4 sm:p-5">
                <div className="text-xs text-slate-500">Peak Daytime High</div>
                <div className="text-2xl font-mono font-semibold tabular-nums text-amber-700 mt-1">
                  {formatTemp(data.summary.maxTempC, unit, 1)}
                  <span className="text-xs font-normal text-slate-400 ml-1.5">
                    {unit === 'C' ? '°C' : '°F'}
                  </span>
                </div>
                <div className="text-xs text-slate-500 mt-1 font-mono tabular-nums">
                  Recorded on {formatShortDate(data.summary.maxTempDate)}
                </div>
              </div>

              <div className="p-4 sm:p-5">
                <div className="text-xs text-slate-500">Lowest Nighttime Low</div>
                <div className="text-2xl font-mono font-semibold tabular-nums text-cyan-700 mt-1">
                  {formatTemp(data.summary.minTempC, unit, 1)}
                  <span className="text-xs font-normal text-slate-400 ml-1.5">
                    {unit === 'C' ? '°C' : '°F'}
                  </span>
                </div>
                <div className="text-xs text-slate-500 mt-1 font-mono tabular-nums">
                  {formatShortDate(data.summary.minTempDate)} · {data.summary.frostDays} frost{' '}
                  {data.summary.frostDays === 1 ? 'night' : 'nights'}
                </div>
              </div>

              <div className="p-4 sm:p-5">
                <div className="text-xs text-slate-500">Total Monthly Precipitation</div>
                <div className="text-2xl font-mono font-semibold tabular-nums text-blue-700 mt-1">
                  {data.summary.totalPrecipMm.toFixed(1)}
                  <span className="text-xs font-normal text-slate-400 ml-1.5">mm</span>
                </div>
                <div className="text-xs text-slate-500 mt-1 font-mono tabular-nums">
                  {data.summary.sunnyDays} clear · {data.summary.rainSnowDays} wet days
                </div>
              </div>
            </div>
          )}
        </section>

        {/* Section 2: Workspace Control Bar + Monthly Calendar & Day Inspector */}
        <section id="calendar" className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-lg p-3.5 sm:px-5 flex flex-col md:flex-row md:items-center md:justify-between gap-3">
            {/* Left: Active Period & View Switch */}
            <div className="flex flex-wrap items-center gap-3">
              <div
                className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg"
                role="group"
                aria-label="Monthly view mode"
              >
                <button
                  type="button"
                  onClick={() => setViewMode('calendar')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    viewMode === 'calendar'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Calendar Month
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('rolling30')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    viewMode === 'rolling30'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  30-Day Live Window
                </button>
              </div>

              <h2 className="text-base sm:text-lg font-semibold text-slate-900 whitespace-nowrap">
                {periodHeading}
              </h2>
            </div>

            {/* Right: Month Navigation, Unit Toggle, Refresh */}
            <div className="flex flex-wrap items-center gap-2.5">
              {viewMode === 'calendar' && (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleStepMonth(-1)}
                    aria-label="Previous month"
                    className="p-2 border border-slate-200 rounded-md text-slate-600 hover:text-slate-900 hover:bg-slate-50 transition-colors"
                  >
                    <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                  </button>

                  <select
                    aria-label="Select month"
                    value={month}
                    onChange={(e) => setMonth(Number(e.target.value))}
                    className="px-2.5 py-1.5 text-xs font-medium bg-white border border-slate-200 rounded-md text-slate-900 focus:outline-none focus:border-blue-600"
                  >
                    {MONTH_NAMES.map((name, idx) => (
                      <option key={name} value={idx + 1}>
                        {name}
                      </option>
                    ))}
                  </select>

                  <select
                    aria-label="Select year"
                    value={year}
                    onChange={(e) => setYear(Number(e.target.value))}
                    className="px-2.5 py-1.5 text-xs font-mono font-medium bg-white border border-slate-200 rounded-md text-slate-900 focus:outline-none focus:border-blue-600"
                  >
                    {yearOptions.map((yOpt) => (
                      <option key={yOpt} value={yOpt}>
                        {yOpt}
                      </option>
                    ))}
                  </select>

                  <button
                    type="button"
                    onClick={() => handleStepMonth(1)}
                    aria-label="Next month"
                    className="p-2 border border-slate-200 rounded-md text-slate-600 hover:text-slate-900 hover:bg-slate-50 transition-colors"
                  >
                    <ChevronRight className="w-4 h-4" aria-hidden="true" />
                  </button>

                  <button
                    type="button"
                    onClick={handleJumpToday}
                    className="px-3 py-1.5 text-xs font-medium border border-slate-200 rounded-md text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap"
                  >
                    Today
                  </button>
                </div>
              )}

              {/* Unit Toggle */}
              <div
                className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg"
                role="group"
                aria-label="Temperature unit"
              >
                <button
                  type="button"
                  onClick={() => setUnit('C')}
                  className={`px-2.5 py-1 text-xs font-mono font-medium rounded transition-colors ${
                    unit === 'C'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  °C
                </button>
                <button
                  type="button"
                  onClick={() => setUnit('F')}
                  className={`px-2.5 py-1 text-xs font-mono font-medium rounded transition-colors ${
                    unit === 'F'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  °F
                </button>
              </div>

              <button
                type="button"
                onClick={() => void fetchMonthData(year, month, viewMode, true)}
                disabled={loading}
                aria-label="Refresh weather data"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-slate-200 rounded-md text-slate-700 hover:bg-slate-50 disabled:opacity-50 transition-colors whitespace-nowrap"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
                <span>Refresh</span>
              </button>
            </div>
          </div>

          {/* Calendar Grid + Day Inspector Split */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            <div className="lg:col-span-8">
              {loading && !data ? (
                <div className="bg-white border border-slate-200 rounded-lg p-6 grid grid-cols-7 gap-2 animate-pulse">
                  {Array.from({ length: 28 }).map((_, i) => (
                    <div key={i} className="h-28 bg-slate-100 rounded-md" />
                  ))}
                </div>
              ) : (
                <MonthlyCalendar
                  days={data?.days || []}
                  viewMode={viewMode}
                  unit={unit}
                  selectedDate={selectedDate}
                  onSelectDate={setSelectedDate}
                />
              )}
            </div>

            <div className="lg:col-span-4">
              <DayInspector day={selectedDay} unit={unit} />
            </div>
          </div>
        </section>

        {/* Section 3: 30-Day Thermal & Precipitation Trend Chart */}
        {data && (
          <MonthlyTrendChart
            days={data.days}
            unit={unit}
            selectedDate={selectedDate}
            onSelectDate={setSelectedDate}
          />
        )}

        {/* Section 4: Filterable & Sortable Daily Ledger */}
        {data && (
          <DailyLogTable
            days={data.days}
            unit={unit}
            selectedDate={selectedDate}
            onSelectDate={setSelectedDate}
          />
        )}
      </main>

      <footer className="bg-white border-t border-slate-200 mt-10">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs text-slate-500">
          <div>
            Namangan Skywatch · Fergana Valley Meteorological Observatory (41.0011° N, 71.6681° E)
          </div>
          <div>
            Forecast &amp; ERA5 station telemetry via Open-Meteo · Timezone: Asia/Tashkent
          </div>
        </div>
      </footer>
    </div>
  );
}
