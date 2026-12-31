import { useEffect, useMemo, useState } from 'react';
import { Search, X, Building2, RotateCcw } from 'lucide-react';
import {
  createSearchIndex,
  normalizeText,
  searchCompanies,
} from './utils/searchCompanies';

function parseCsvLine(line) {
  const result = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      inQuotes = !inQuotes;
    } else if (ch === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

function parseCompaniesCsv(text) {
  const lines = text.split(/\r?\n/).filter(Boolean);
  if (lines.length < 2) return [];
  const headers = parseCsvLine(lines[0]);
  return lines.slice(1).map((line) => {
    const values = parseCsvLine(line);
    const row = Object.fromEntries(headers.map((h, i) => [h, values[i] ?? '']));
    return {
      ...row,
      paid_up_capital_inr: Number(row.paid_up_capital_inr) || 0,
      norm_name: normalizeText(row.name),
    };
  });
}

function formatInr(amount) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
}

const SAMPLE_QUERIES = [
  { label: 'Old name: Everline', value: 'Everline Foods' },
  { label: 'Typo: Kaveriya', value: 'Kaveriya Tradng' },
  { label: 'CIN prefix: U63241', value: 'U63241' },
];

const STATUS_STYLES = {
  Active: 'bg-emerald-50 text-emerald-700 border border-emerald-200',
  'Strike Off': 'bg-rose-50 text-rose-700 border border-rose-200',
  Amalgamated: 'bg-amber-50 text-amber-800 border border-amber-200',
  'Under Liquidation': 'bg-slate-100 text-slate-700 border border-slate-300',
};

export default function App() {
  const [companies, setCompanies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [stateFilter, setStateFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');

  useEffect(() => {
    fetch('/companies.csv')
      .then((res) => {
        if (!res.ok) throw new Error('Could not load companies.csv');
        return res.text();
      })
      .then((text) => {
        setCompanies(parseCompaniesCsv(text));
        setLoading(false);
      })
      .catch((err) => {
        setError(err.message);
        setLoading(false);
      });
  }, []);

  const fuse = useMemo(() => createSearchIndex(companies), [companies]);

  const states = useMemo(
    () => Array.from(new Set(companies.map((c) => c.state).filter(Boolean))).sort(),
    [companies]
  );

  const statuses = useMemo(
    () => Array.from(new Set(companies.map((c) => c.status).filter(Boolean))).sort(),
    [companies]
  );

  const results = useMemo(
    () =>
      searchCompanies({
        companies,
        fuse,
        query,
        stateFilter,
        statusFilter,
      }),
    [companies, fuse, query, stateFilter, statusFilter]
  );

  const hasActiveFilters =
    query.trim() !== '' || stateFilter !== 'ALL' || statusFilter !== 'ALL';

  const resetAll = () => {
    setQuery('');
    setStateFilter('ALL');
    setStatusFilter('ALL');
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b bg-white">
        <div className="mx-auto max-w-5xl px-4 py-6">
          <div className="flex items-center gap-2 text-sm font-medium text-indigo-600">
            <Building2 className="h-4 w-4" />
            FileSure MCA Directory Search
          </div>
          <h1 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">
            Company Search
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Search {companies.length || 600} companies by current name, former name,
            or company number—even with typos.
          </p>

          <div className="mt-4 flex flex-col gap-3 sm:flex-row">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Try a company name, old name, or CIN..."
                className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-10 pr-9 text-sm outline-none focus:border-indigo-500"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            <select
              value={stateFilter}
              onChange={(e) => setStateFilter(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm"
            >
              <option value="ALL">All states</option>
              {states.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm"
            >
              <option value="ALL">All statuses</option>
              {statuses.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
            <span className="text-slate-500">Quick tries:</span>
            {SAMPLE_QUERIES.map((sample) => (
              <button
                key={sample.value}
                type="button"
                onClick={() => setQuery(sample.value)}
                className="rounded-full border border-slate-200 bg-slate-100 px-2.5 py-1 text-slate-700 hover:bg-slate-200"
              >
                {sample.label}
              </button>
            ))}
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetAll}
                className="ml-auto inline-flex items-center gap-1 font-medium text-indigo-600 hover:underline"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset all
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-6">
        {loading && <p className="text-sm text-slate-600">Loading companies...</p>}
        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {error}
          </div>
        )}

        {!loading && !error && (
          <>
            <div className="mb-4 flex items-center justify-between text-sm text-slate-600">
              <span>
                Showing{' '}
                <strong>
                  {results.length > 60
                    ? `60 of ${results.length}`
                    : results.length}
                </strong>{' '}
                {results.length === 1 ? 'company' : 'companies'}
                {query.trim().length > 140 && ' (input truncated to 140 chars)'}
              </span>
            </div>

            {results.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center">
                <p className="text-base font-semibold text-slate-800">
                  No matching companies found
                </p>
                <p className="mt-1 text-sm text-slate-600">
                  Check the spelling, try a shorter CIN prefix, or clear your state/status
                  filters.
                </p>
                <button
                  type="button"
                  onClick={resetAll}
                  className="mt-4 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
                >
                  Clear search & filters
                </button>
              </div>
            ) : (
              <ul className="space-y-3">
                {results.slice(0, 60).map(({ item, matchReason }) => (
                  <li
                    key={item.company_number}
                    className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h2 className="break-words text-base font-semibold text-slate-900">
                          {item.name}
                        </h2>
                        <p className="mt-0.5 font-mono text-xs text-slate-500">
                          {item.company_number}
                        </p>
                      </div>
                      <span
                        className={`rounded-full px-2.5 py-1 text-xs font-medium ${
                          STATUS_STYLES[item.status] || 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {item.status}
                      </span>
                    </div>

                    {item.old_name && (
                      <p className="mt-2 text-xs text-amber-800">
                        Formerly: <span className="font-medium">{item.old_name}</span>
                      </p>
                    )}

                    <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
                      <span>State: {item.state}</span>
                      <span>Incorporated: {item.incorporated}</span>
                      <span>Paid-up capital: {formatInr(item.paid_up_capital_inr)}</span>
                      {matchReason && (
                        <span className="ml-auto font-medium text-indigo-600">
                          {matchReason}
                        </span>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </main>
    </div>
  );
}