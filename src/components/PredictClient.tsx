'use client';
import { useState } from 'react';
import { LabelBadge } from '@/components/Badge';
import type { Prediction } from '@/lib/predict';

type Cat = 'regular' | 'full_fee';
const CAT_LABEL: Record<Cat, string> = { regular: 'Regular', full_fee: 'Full Fee' };

export function PredictClient({ campuses, programs }: { campuses: { name: string; shortName: string }[]; programs: string[] }) {
  const [rank, setRank] = useState('');
  const [cats, setCats] = useState<Cat[]>(['regular', 'full_fee']);
  const [selCampuses, setSelCampuses] = useState<string[]>([]);
  const [selPrograms, setSelPrograms] = useState<string[]>([]);
  const [female, setFemale] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [results, setResults] = useState<Prediction[] | null>(null);
  const [showAll, setShowAll] = useState(false);

  const toggle = <T,>(list: T[], v: T, set: (x: T[]) => void) => set(list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const n = Number(rank);
    if (!Number.isInteger(n) || n < 1) { setError('Enter your entrance rank as a whole number, 1 or higher.'); return; }
    if (!cats.length) { setError('Choose Regular, Full Fee, or both.'); return; }
    setBusy(true);
    try {
      const res = await fetch('/api/predict', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rank: n, categories: cats, campuses: selCampuses, programs: selPrograms, femaleQuota: female }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.issues?.[0]?.message ?? json.error ?? 'Request failed');
      setResults(json.predictions as Prediction[]);
      setShowAll(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong');
    } finally {
      setBusy(false);
    }
  }

  const realistic = results?.filter((p) => ['strong', 'good', 'borderline'].includes(p.label)) ?? [];
  const shown = results ? (showAll ? results : realistic) : [];

  return (
    <div className="space-y-8">
      <form onSubmit={submit} className="card space-y-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="rank" className="label">Your IOE entrance rank (overall merit rank)</label>
            <input id="rank" inputMode="numeric" className="input" placeholder="e.g. 850" value={rank} onChange={(e) => setRank(e.target.value.replace(/[^0-9]/g, ''))} />
          </div>
          <fieldset>
            <legend className="label">Seat type</legend>
            <div className="flex gap-4 pt-2">
              {(['regular', 'full_fee'] as Cat[]).map((c) => (
                <label key={c} className="flex items-center gap-2 text-sm">
                  <input type="checkbox" checked={cats.includes(c)} onChange={() => toggle(cats, c, setCats)} /> {CAT_LABEL[c]}
                </label>
              ))}
            </div>
          </fieldset>
        </div>

        <fieldset>
          <legend className="label">Campuses (leave empty for all)</legend>
          <div className="flex flex-wrap gap-2">
            {campuses.map((c) => (
              <label key={c.name} className={`cursor-pointer rounded-full border px-3 py-1 text-sm ${selCampuses.includes(c.name) ? 'border-brand-400 bg-brand-500/20 text-white' : 'border-white/15 text-slate-300'}`}>
                <input type="checkbox" className="sr-only" checked={selCampuses.includes(c.name)} onChange={() => toggle(selCampuses, c.name, setSelCampuses)} />
                {c.shortName}
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset>
          <legend className="label">Programs (leave empty for all)</legend>
          <div className="flex flex-wrap gap-2">
            {programs.map((p) => (
              <label key={p} className={`cursor-pointer rounded-full border px-3 py-1 text-sm ${selPrograms.includes(p) ? 'border-brand-400 bg-brand-500/20 text-white' : 'border-white/15 text-slate-300'}`}>
                <input type="checkbox" className="sr-only" checked={selPrograms.includes(p)} onChange={() => toggle(selPrograms, p, setSelPrograms)} />
                {p.replace(' Engineering', '')}
              </label>
            ))}
          </div>
        </fieldset>

        <label className="flex items-start gap-2 text-sm text-slate-300">
          <input type="checkbox" className="mt-1" checked={female} onChange={(e) => setFemale(e.target.checked)} />
          <span>I confirm I am eligible for the Female Open quota (adds Female Open cutoffs to the comparison). Other reserved quotas are not in the data yet.</span>
        </label>

        {error && <p role="alert" className="rounded-lg border border-rose-400/40 bg-rose-500/10 p-3 text-sm text-rose-300">{error}</p>}
        <button className="btn" disabled={busy}>{busy ? 'Calculating…' : 'Predict My Admission'}</button>
      </form>

      {results && (
        <section aria-live="polite" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xl font-bold text-white">
              {realistic.length} realistic option{realistic.length === 1 ? '' : 's'} for rank {rank}
            </h2>
            <button className="btn-ghost !px-3 !py-2 text-sm" onClick={() => setShowAll(!showAll)}>
              {showAll ? 'Show realistic only' : `Show all ${results.length} combinations`}
            </button>
          </div>
          {shown.length === 0 && <p className="card text-slate-300">No program reaches this rank in the available data. Try “Show all” to see the closest ones, or check Full Fee seats.</p>}
          <div className="space-y-3">
            {shown.map((p) => <ResultCard key={`${p.campus}|${p.program}|${p.category}`} p={p} />)}
          </div>
        </section>
      )}
    </div>
  );
}

function ResultCard({ p }: { p: Prediction }) {
  const [open, setOpen] = useState(false);
  return (
    <article className="card">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="font-semibold text-white">{p.program}</h3>
          <p className="text-sm text-slate-400">{p.campus} · {CAT_LABEL[p.category]}</p>
        </div>
        <div className="flex flex-col items-end gap-1">
          <LabelBadge label={p.label} />
          <span className="text-xs text-slate-400">
            {p.provisional ? 'Provisional data' : 'Verified data'} · confidence: {p.confidence}
          </span>
        </div>
      </div>
      <dl className="mt-3 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
        <Stat k="Your rank" v={String(p.rank)} />
        <Stat k={p.latest ? `${p.latest.year} first list` : 'Latest first list'} v={p.latest?.firstList != null ? String(p.latest.firstList) : '—'} />
        <Stat k={p.latest ? `${p.latest.year} worst rank reached` : 'Latest reach'} v={p.latest?.reach != null ? String(p.latest.reach) : '—'} />
        <Stat k="Reach range (all years)" v={p.reachRange ? `${p.reachRange[0]}–${p.reachRange[1]}` : '—'} />
      </dl>
      <button className="mt-3 text-sm text-brand-400" onClick={() => setOpen(!open)} aria-expanded={open}>
        {open ? 'Hide evidence' : 'Show evidence'}
      </button>
      {open && (
        <div className="mt-3 space-y-3">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[480px] text-left">
              <thead><tr><th className="th">Year</th><th className="th">List 1</th><th className="th">List 2</th><th className="th">List 3</th><th className="th">List 4</th><th className="th">Max reported</th></tr></thead>
              <tbody className="divide-y divide-white/5">
                {p.years.map((y) => (
                  <tr key={y.year}>
                    <td className="td font-medium text-white">{y.year}</td>
                    {['list_1', 'list_2', 'list_3', 'list_4'].map((k) => <td key={k} className="td">{y.lists[k] ?? '—'}</td>)}
                    <td className="td">{y.maxReported ?? (y.maxReportedExcluded ? 'excluded (suspect)' : '—')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <ul className="list-disc space-y-1 pl-5 text-sm text-slate-300">{p.explanation.map((e, i) => <li key={i}>{e}</li>)}</ul>
          <p className="text-xs text-slate-400">
            Sources: {p.sources.map((s, i) => <span key={s.id}>{i > 0 && '; '}{s.url ? <a href={s.url} target="_blank" rel="noreferrer">{s.title}</a> : s.title}</span>)}
          </p>
        </div>
      )}
    </article>
  );
}

function Stat({ k, v }: { k: string; v: string }) {
  return (
    <div>
      <dt className="text-xs text-slate-400">{k}</dt>
      <dd className="font-semibold text-white">{v}</dd>
    </div>
  );
}
