import { getCampuses, getCoverage, getFlags, getSources, getStats } from '@/lib/db';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Data & coverage - IOE RankScope' };

export default function DataPage() {
  const stats = getStats();
  const campuses = getCampuses();
  const cov = getCoverage();
  const sources = getSources();
  const flags = getFlags();
  const groups = flags.reduce<Record<string, number>>((a, f) => { const k = `${f.checkName} (${f.severity})`; a[k] = (a[k] ?? 0) + 1; return a; }, {});
  const important = flags.filter((f) => f.severity === 'warning' || f.severity === 'error');

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold text-white">Data & coverage</h1>
        <p className="mt-2 max-w-3xl text-slate-300">
          What the database contains, where it came from, and what is missing. Nothing here has been verified against original IOE admission lists yet, and 2083 B.S. is not covered.
        </p>
      </div>

      <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[
          ['Records', stats.records], ['With a rank', stats.recordsWithRank], ['Suspect records', stats.suspectRecords], ['Verification flags', stats.flags],
        ].map(([k, v]) => (
          <div key={String(k)} className="card"><div className="text-2xl font-bold text-white">{v}</div><div className="text-sm text-slate-400">{k}</div></div>
        ))}
      </section>

      <section className="card overflow-x-auto">
        <h2 className="mb-3 text-lg font-bold text-white">Coverage by year and campus</h2>
        <table className="w-full min-w-[520px] text-left">
          <thead><tr><th className="th">Year (B.S.)</th>{campuses.map((c) => <th key={c.id} className="th">{c.shortName}</th>)}</tr></thead>
          <tbody className="divide-y divide-white/5">
            {[2080, 2081, 2082, 2083].map((y) => (
              <tr key={y}>
                <td className="td font-medium text-white">{y}</td>
                {campuses.map((c) => {
                  const x = cov.find((r) => r.year === y && r.campus === c.name);
                  return <td key={c.id} className="td">{x ? `${x.programs} programs · ${x.records} records` : <span className="text-slate-500">no data</span>}</td>;
                })}
              </tr>
            ))}
          </tbody>
        </table>
        <p className="mt-3 text-xs text-slate-400">Chitwan Engineering Campus appears only for Architecture in the source. Seat counts, vacancies and publication dates are not available and are left blank, not zero.</p>
      </section>

      <section className="card">
        <h2 className="mb-3 text-lg font-bold text-white">Source register</h2>
        <ul className="space-y-3 text-sm">
          {sources.map((s) => (
            <li key={s.sourceId}>
              <div className="font-medium text-white">{s.title} <span className="ml-2 rounded border border-amber-400/40 px-2 py-0.5 text-xs text-amber-300">{s.kind}</span></div>
              {s.url && <a href={s.url} target="_blank" rel="noreferrer" className="break-all text-xs">{s.url}</a>}
              {s.notes && <p className="text-slate-400">{s.notes}</p>}
            </li>
          ))}
        </ul>
      </section>

      <section className="card">
        <h2 className="mb-3 text-lg font-bold text-white">Verification summary</h2>
        <ul className="mb-4 grid gap-1 text-sm text-slate-300 sm:grid-cols-2">
          {Object.entries(groups).sort().map(([k, v]) => <li key={k}>{k}: <strong className="text-white">{v}</strong></li>)}
        </ul>
        <h3 className="mb-2 font-semibold text-white">Warnings and errors</h3>
        <ul className="list-disc space-y-1 pl-5 text-sm text-slate-300">
          {important.map((f, i) => <li key={i}><span className="text-slate-400">{f.key ? `${f.key}: ` : ''}</span>{f.message}</li>)}
        </ul>
      </section>

      <section className="card">
        <h2 className="mb-3 text-lg font-bold text-white">Download the data</h2>
        <div className="flex flex-wrap gap-3 text-sm">
          <a className="btn-ghost !px-4 !py-2" href="/api/export/cutoffs">Cutoff records (CSV)</a>
          <a className="btn-ghost !px-4 !py-2" href="/api/export/sources">Source register (CSV)</a>
          <a className="btn-ghost !px-4 !py-2" href="/api/export/flags">Verification flags (CSV)</a>
          <a className="btn-ghost !px-4 !py-2" href="/api/export/coverage">Coverage report (MD)</a>
        </div>
      </section>
    </div>
  );
}
