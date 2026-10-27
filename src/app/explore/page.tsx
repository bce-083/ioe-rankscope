import { StatusBadge } from '@/components/Badge';
import { TrendChart, type TrendPoint } from '@/components/TrendChart';
import { evidenceByYear } from '@/lib/predict';
import { getCampuses, getPrograms, getRowsFor } from '@/lib/db';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Explore cutoffs - IOE RankScope' };

const PHASES = ['list_1', 'list_2', 'list_3', 'list_4', 'max_reported'];
const PHASE_LABEL: Record<string, string> = { list_1: 'List 1', list_2: 'List 2', list_3: 'List 3', list_4: 'List 4', max_reported: 'Max reported' };

export default async function Explore({ searchParams }: { searchParams: Promise<{ campus?: string; program?: string; category?: string }> }) {
  const sp = await searchParams;
  const campuses = getCampuses();
  const programs = getPrograms();
  const campus = campuses.find((c) => c.name === sp.campus)?.name;
  const program = programs.includes(sp.program ?? '') ? sp.program : undefined;
  const category = sp.category === 'full_fee' ? 'full_fee' : 'regular';

  const rows = getRowsFor(campus, program);
  const cells = new Map<string, typeof rows>();
  for (const r of rows) {
    if (r.category !== category) continue;
    const k = `${r.campus}|${r.program}`;
    if (!cells.has(k)) cells.set(k, []);
    cells.get(k)!.push(r);
  }
  const shortOf = (n: string) => campuses.find((c) => c.name === n)?.shortName ?? n;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-white">Explore historical cutoffs</h1>
        <p className="mt-2 text-slate-300">Every figure published in each admission list, by year. A dash means the source reported nothing for that list. These are not confirmed final cutoffs.</p>
      </div>

      <form className="card grid gap-4 sm:grid-cols-4" method="get">
        <div>
          <label className="label" htmlFor="campus">Campus</label>
          <select id="campus" name="campus" defaultValue={campus ?? ''} className="input">
            <option value="">All campuses</option>
            {campuses.map((c) => <option key={c.id} value={c.name}>{c.shortName}</option>)}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="program">Program</label>
          <select id="program" name="program" defaultValue={program ?? ''} className="input">
            <option value="">All programs</option>
            {programs.map((p) => <option key={p} value={p}>{p}</option>)}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="category">Seat type</label>
          <select id="category" name="category" defaultValue={category} className="input">
            <option value="regular">Regular</option>
            <option value="full_fee">Full Fee</option>
          </select>
        </div>
        <div className="flex items-end"><button className="btn w-full">Show</button></div>
      </form>

      {cells.size === 0 && <p className="card text-slate-300">No records match this selection.</p>}

      {[...cells.entries()].map(([key, cellRows]) => {
        const [campusName, programName] = key.split('|');
        const input = { rank: 1, campus: campusName, program: programName, category: category as 'regular' | 'full_fee' };
        const ev = evidenceByYear(cellRows, input);
        const chart: TrendPoint[] = ev.map((y) => ({ year: y.year, 'First list': y.firstList, 'Worst rank reached': y.reach }));
        const years = [...new Set(cellRows.map((r) => r.year))].sort();
        const sources = [...new Map(cellRows.map((r) => [r.sourceId, r])).values()];
        return (
          <section key={key} className="card space-y-4">
            <div>
              <h2 className="text-lg font-bold text-white">{programName}</h2>
              <p className="text-sm text-slate-400">{shortOf(campusName)} · {category === 'regular' ? 'Regular' : 'Full Fee'}</p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px] text-left">
                <thead>
                  <tr><th className="th">Year</th><th className="th">Quota</th>{PHASES.map((p) => <th key={p} className="th">{PHASE_LABEL[p]}</th>)}<th className="th">Status</th></tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {years.flatMap((y) =>
                    (['open', 'female_open'] as const).map((m) => {
                      const rs = cellRows.filter((r) => r.year === y && r.merit === m);
                      if (!rs.length) return null;
                      const worst = rs.some((r) => r.status === 'secondary_suspect') ? 'secondary_suspect' : rs[0].status;
                      return (
                        <tr key={`${y}-${m}`}>
                          <td className="td font-medium text-white">{y}</td>
                          <td className="td text-slate-400">{m === 'open' ? 'Open' : 'Female Open'}</td>
                          {PHASES.map((p) => {
                            const r = rs.find((x) => x.phase === p);
                            const suspect = r?.status === 'secondary_suspect';
                            return <td key={p} className={`td ${suspect ? 'text-rose-300' : ''}`} title={suspect ? 'Flagged as inconsistent in the source' : undefined}>{r?.rank ?? '—'}{suspect && ' ⚠'}</td>;
                          })}
                          <td className="td"><StatusBadge status={worst} /></td>
                        </tr>
                      );
                    }),
                  )}
                </tbody>
              </table>
            </div>
            <TrendChart data={chart} series={['First list', 'Worst rank reached']} height={220} />
            <p className="text-xs text-slate-400">
              Sources: {sources.map((s, i) => <span key={s.sourceId}>{i > 0 && '; '}{s.sourceUrl ? <a href={s.sourceUrl} target="_blank" rel="noreferrer">{s.sourceTitle}</a> : s.sourceTitle}</span>)}
              . ⚠ marks figures flagged as suspect and excluded from predictions.
            </p>
          </section>
        );
      })}
    </div>
  );
}
