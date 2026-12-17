import React, { useCallback, useEffect, useState } from 'react';
import { RefreshCw, ShieldAlert } from 'lucide-react';
import Header from '../components/Header';
import SEO from '../components/SEO';
import {
  PM_JOBS_THEME,
  adminFetchHealth,
  adminPollSource,
  isBoardConfigured,
} from '../lib/pmJobs';

/**
 * Owner-only monitoring dashboard (/pm-jobs/admin). Gated by the
 * ADMIN_TOKEN secret, checked server-side by the board Edge Function;
 * the token lives in sessionStorage only. Not linked publicly, noindex,
 * opted out of prerender. Every number traces to jobs / ingestion_runs
 * rows (admin_health() in migration 3) — nothing is estimated.
 */
export default function PmJobsAdmin() {
  const [token, setToken] = useState(() => sessionStorage.getItem('pmjobs.adminToken') || '');
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);
  const [pollingId, setPollingId] = useState(null);
  const [pollMsg, setPollMsg] = useState('');

  const load = useCallback(async (tok) => {
    if (!tok) return;
    setLoading(true);
    try {
      const health = await adminFetchHealth(tok);
      setData(health);
      setError(null);
      sessionStorage.setItem('pmjobs.adminToken', tok);
    } catch (err) {
      setError(err.status === 401 ? 'That token was rejected.' : `Could not load dashboard (${err.message}).`);
      setData(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (token) load(token);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const pollNow = async (sourceId) => {
    setPollingId(sourceId);
    setPollMsg('');
    try {
      const res = await adminPollSource(token, sourceId);
      setPollMsg(`Poll finished: ${JSON.stringify(res)}`);
      await load(token);
    } catch (err) {
      setPollMsg(`Poll failed: ${err.message}`);
    } finally {
      setPollingId(null);
    }
  };

  const totals = data?.totals || {};

  return (
    <>
      <SEO title="Job Board Admin" description="Owner monitoring dashboard for the PM & Implementation Jobs board." canonical="/pm-jobs/admin" noindex />
      <Header />
      <main id="main-content" className="bg-white dark:bg-slate-950 min-h-screen px-6 py-10">
        <div className="max-w-6xl mx-auto">
          <h1 className="font-serif text-2xl" style={{ color: PM_JOBS_THEME.heading }}>Job Board — Admin</h1>

          {!isBoardConfigured && (
            <p className="mt-4 flex items-center gap-2 text-sm text-amber-700" role="alert">
              <ShieldAlert size={16} aria-hidden="true" /> The board API is not configured in this build (env vars missing).
            </p>
          )}

          <form
            className="mt-4 flex flex-wrap items-end gap-3"
            onSubmit={(e) => { e.preventDefault(); load(token); }}
          >
            <label className="block text-sm" style={{ color: PM_JOBS_THEME.body }}>
              Admin token
              <input
                type="password"
                value={token}
                onChange={(e) => setToken(e.target.value)}
                autoComplete="off"
                className="mt-1 block w-72 rounded-lg border px-3 py-2 text-sm bg-white dark:bg-slate-900 focus-visible:outline-2"
                style={{ borderColor: PM_JOBS_THEME.border }}
              />
            </label>
            <button type="submit" className="rounded-lg px-4 py-2 text-sm font-semibold text-white" style={{ backgroundColor: PM_JOBS_THEME.accent }} disabled={loading}>
              {loading ? 'Loading…' : 'Load dashboard'}
            </button>
          </form>
          {error && <p className="mt-3 text-sm text-red-700" role="alert">{error}</p>}
          {pollMsg && <p className="mt-3 text-xs break-all" style={{ color: PM_JOBS_THEME.muted }} role="status">{pollMsg}</p>}

          {data && (
            <>
              <section aria-label="Totals" className="mt-8 grid grid-cols-2 md:grid-cols-4 gap-4">
                {[
                  ['Active jobs', totals.active_jobs],
                  ['New (24h)', totals.new_24h],
                  ['New (7d)', totals.new_7d],
                  ['Expired (24h)', totals.expired_24h],
                  ['Expired (total)', totals.expired_jobs],
                  ['Companies', totals.companies],
                  ['Sources enabled', totals.sources_enabled],
                  ['Duplicates prevented', totals.duplicates_prevented_total],
                ].map(([label, value]) => (
                  <div key={label} className="rounded-xl border p-4" style={{ borderColor: PM_JOBS_THEME.border }}>
                    <p className="text-2xl font-semibold" style={{ color: PM_JOBS_THEME.heading }}>{value ?? '—'}</p>
                    <p className="text-xs" style={{ color: PM_JOBS_THEME.muted }}>{label}</p>
                  </div>
                ))}
              </section>

              <section aria-label="Sources" className="mt-8">
                <h2 className="font-serif text-lg" style={{ color: PM_JOBS_THEME.heading }}>Sources</h2>
                <div className="mt-3 overflow-x-auto rounded-xl border" style={{ borderColor: PM_JOBS_THEME.border }}>
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="text-left" style={{ color: PM_JOBS_THEME.muted }}>
                        <th className="px-3 py-2 font-medium">Company</th>
                        <th className="px-3 py-2 font-medium">ATS</th>
                        <th className="px-3 py-2 font-medium">On</th>
                        <th className="px-3 py-2 font-medium">Active jobs</th>
                        <th className="px-3 py-2 font-medium">Last success</th>
                        <th className="px-3 py-2 font-medium">Failures</th>
                        <th className="px-3 py-2 font-medium">Last run</th>
                        <th className="px-3 py-2 font-medium">Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(data.sources || []).map((s) => (
                        <tr key={s.id} className="border-t" style={{ borderColor: PM_JOBS_THEME.border }}>
                          <td className="px-3 py-2 font-medium" style={{ color: PM_JOBS_THEME.heading }}>{s.company}</td>
                          <td className="px-3 py-2" style={{ color: PM_JOBS_THEME.body }}>{s.adapter} / {s.board_token}</td>
                          <td className="px-3 py-2">{s.is_enabled ? 'Yes' : 'No'}</td>
                          <td className="px-3 py-2">{s.active_jobs}</td>
                          <td className="px-3 py-2">{s.last_success_at ? new Date(s.last_success_at).toLocaleString('en-CA') : '—'}</td>
                          <td className="px-3 py-2">{s.consecutive_failures > 0 ? <span className="text-red-700 font-semibold">{s.consecutive_failures}</span> : '0'}</td>
                          <td className="px-3 py-2" style={{ color: PM_JOBS_THEME.body }}>
                            {s.last_run ? `${s.last_run.status} · +${s.last_run.new} new · ${s.last_run.fetched} fetched` : '—'}
                            {s.last_error ? <span className="block text-xs text-red-600">{s.last_error}</span> : null}
                          </td>
                          <td className="px-3 py-2">
                            <button
                              type="button"
                              disabled={!s.is_enabled || pollingId === s.id}
                              onClick={() => pollNow(s.id)}
                              className="inline-flex items-center gap-1 rounded-md border px-2 py-1 text-xs disabled:opacity-40"
                              style={{ borderColor: PM_JOBS_THEME.border }}
                            >
                              <RefreshCw size={12} aria-hidden="true" /> {pollingId === s.id ? 'Polling…' : 'Poll now'}
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>

              <section aria-label="Top specializations" className="mt-8">
                <h2 className="font-serif text-lg" style={{ color: PM_JOBS_THEME.heading }}>Top specializations (active)</h2>
                <p className="mt-2 text-sm" style={{ color: PM_JOBS_THEME.body }}>
                  {(data.top_specializations || []).map((t) => `${t.key} (${t.count})`).join(' · ') || 'None yet'}
                </p>
                <p className="mt-4 text-xs" style={{ color: PM_JOBS_THEME.muted }}>
                  Board version {data.version}. Data updates automatically as ingestion runs complete.
                </p>
              </section>
            </>
          )}
        </div>
      </main>
    </>
  );
}
