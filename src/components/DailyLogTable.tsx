import { useMemo, useState } from 'react';
import { ArrowDownUp, Search } from 'lucide-react';
import { DailyWeather, TempUnit } from '../types/weather';
import { describeWeatherCode, formatTemp } from '../utils/weatherCodes';
import { WeatherIcon } from './WeatherIcon';

interface DailyLogTableProps {
  days: DailyWeather[];
  unit: TempUnit;
  selectedDate: string;
  onSelectDate: (date: string) => void;
}

type ConditionFilter = 'all' | 'clear' | 'cloudy' | 'precip' | 'frost';
type SortKey = 'date' | 'high' | 'low' | 'precip' | 'wind';

export function DailyLogTable({
  days,
  unit,
  selectedDate,
  onSelectDate,
}: DailyLogTableProps) {
  const [filter, setFilter] = useState<ConditionFilter>('all');
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<SortKey>('date');
  const [sortAsc, setSortAsc] = useState(true);

  const filteredDays = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = days.filter((d) => {
      const info = describeWeatherCode(d.weatherCode);
      if (filter === 'clear' && info.category !== 'clear') return false;
      if (filter === 'cloudy' && info.category !== 'cloudy' && info.category !== 'fog') return false;
      if (filter === 'precip' && d.precipSumMm < 0.2 && info.category !== 'rain' && info.category !== 'snow' && info.category !== 'storm') {
        return false;
      }
      if (filter === 'frost' && d.tempMinC > 0) return false;

      if (q) {
        const hay = `${d.date} ${info.label} ${d.source}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    list.sort((a, b) => {
      let cmp = 0;
      if (sortBy === 'date') cmp = a.date.localeCompare(b.date);
      else if (sortBy === 'high') cmp = a.tempMaxC - b.tempMaxC;
      else if (sortBy === 'low') cmp = a.tempMinC - b.tempMinC;
      else if (sortBy === 'precip') cmp = a.precipSumMm - b.precipSumMm;
      else if (sortBy === 'wind') cmp = a.windMaxKmh - b.windMaxKmh;
      return sortAsc ? cmp : -cmp;
    });

    return list;
  }, [days, filter, search, sortBy, sortAsc]);

  const handleSortClick = (key: SortKey) => {
    if (sortBy === key) {
      setSortAsc((prev) => !prev);
    } else {
      setSortBy(key);
      setSortAsc(key === 'date');
    }
  };

  const formatRowDate = (iso: string) => {
    const [y, m, d] = iso.split('-').map(Number);
    return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      timeZone: 'UTC',
    });
  };

  return (
    <section
      id="daily-log"
      className="bg-white border border-slate-200 rounded-lg p-5 sm:p-6"
      aria-label="Daily meteorological log table"
    >
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 pb-4 border-b border-slate-100">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Daily Meteorological Ledger</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Filter or sort all {days.length} days of Namangan records. Click any row to load its
            hourly profile.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Segmented Condition Filters */}
          <div
            className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg"
            role="group"
            aria-label="Filter days by weather condition"
          >
            {(
              [
                ['all', 'All Days'],
                ['clear', 'Clear'],
                ['cloudy', 'Cloudy'],
                ['precip', 'Rain / Snow'],
                ['frost', 'Frost ≤ 0°C'],
              ] as [ConditionFilter, string][]
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setFilter(key)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  filter === key
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {/* Search box */}
          <div className="relative">
            <Search
              className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter date or sky..."
              aria-label="Search daily weather log"
              className="pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-200 rounded-md text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-600 w-44"
            />
          </div>
        </div>
      </div>

      {/* Responsive Table */}
      <div className="mt-4 overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-slate-200 text-slate-500">
              <th className="py-2.5 pr-4 font-medium">
                <button
                  type="button"
                  onClick={() => handleSortClick('date')}
                  className="inline-flex items-center gap-1 hover:text-slate-900 whitespace-nowrap"
                >
                  <span>Date</span>
                  <ArrowDownUp className="w-3 h-3" aria-hidden="true" />
                </button>
              </th>
              <th className="py-2.5 px-3 font-medium">Condition</th>
              <th className="py-2.5 px-3 font-medium text-right">
                <button
                  type="button"
                  onClick={() => handleSortClick('high')}
                  className="inline-flex items-center gap-1 hover:text-slate-900 whitespace-nowrap"
                >
                  <span>High</span>
                  <ArrowDownUp className="w-3 h-3" aria-hidden="true" />
                </button>
              </th>
              <th className="py-2.5 px-3 font-medium text-right">
                <button
                  type="button"
                  onClick={() => handleSortClick('low')}
                  className="inline-flex items-center gap-1 hover:text-slate-900 whitespace-nowrap"
                >
                  <span>Low</span>
                  <ArrowDownUp className="w-3 h-3" aria-hidden="true" />
                </button>
              </th>
              <th className="py-2.5 px-3 font-medium text-right">
                <button
                  type="button"
                  onClick={() => handleSortClick('precip')}
                  className="inline-flex items-center gap-1 hover:text-slate-900 whitespace-nowrap"
                >
                  <span>Precip</span>
                  <ArrowDownUp className="w-3 h-3" aria-hidden="true" />
                </button>
              </th>
              <th className="py-2.5 px-3 font-medium text-right">
                <button
                  type="button"
                  onClick={() => handleSortClick('wind')}
                  className="inline-flex items-center gap-1 hover:text-slate-900 whitespace-nowrap"
                >
                  <span>Max Wind</span>
                  <ArrowDownUp className="w-3 h-3" aria-hidden="true" />
                </button>
              </th>
              <th className="py-2.5 px-3 font-medium text-right whitespace-nowrap">Sun Hrs</th>
              <th className="py-2.5 pl-3 font-medium text-right whitespace-nowrap">Source</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filteredDays.length === 0 ? (
              <tr>
                <td colSpan={8} className="py-8 text-center text-slate-500">
                  No days match the selected filter.{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setFilter('all');
                      setSearch('');
                    }}
                    className="text-blue-700 font-medium hover:underline ml-1"
                  >
                    Clear filters
                  </button>
                </td>
              </tr>
            ) : (
              filteredDays.map((day) => {
                const info = describeWeatherCode(day.weatherCode);
                const isSelected = day.date === selectedDate;
                return (
                  <tr
                    key={day.date}
                    onClick={() => onSelectDate(day.date)}
                    className={`cursor-pointer transition-colors ${
                      isSelected ? 'bg-blue-50/70' : 'hover:bg-slate-50'
                    }`}
                  >
                    <td className="py-2.5 pr-4 font-mono tabular-nums text-slate-900 whitespace-nowrap">
                      <span>{formatRowDate(day.date)}</span>
                      {day.isToday && (
                        <span className="ml-2 text-[11px] font-sans font-semibold text-blue-700">
                          Today
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-slate-700 whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        <WeatherIcon code={day.weatherCode} className="w-4 h-4 shrink-0" />
                        <span>{info.label}</span>
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums font-medium text-slate-900">
                      {formatTemp(day.tempMaxC, unit, 1)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-cyan-700">
                      {formatTemp(day.tempMinC, unit, 1)}
                    </td>
                    <td
                      className={`py-2.5 px-3 text-right font-mono tabular-nums ${
                        day.precipSumMm > 0 ? 'text-blue-700 font-medium' : 'text-slate-400'
                      }`}
                    >
                      {day.precipSumMm.toFixed(1)} mm
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700">
                      {Math.round(day.windMaxKmh)} km/h
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600">
                      {day.sunshineHours.toFixed(1)} h
                    </td>
                    <td className="py-2.5 pl-3 text-right text-slate-500 capitalize whitespace-nowrap">
                      {day.source === 'normal' ? 'Climate' : day.source}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
