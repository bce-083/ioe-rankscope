import Link from 'next/link';
import { Disclaimer } from '@/components/Disclaimer';
import { TrendChart, type TrendPoint } from '@/components/TrendChart';
import { getAllRows, getCampuses, getStats } from '@/lib/db';

export const dynamic = 'force-dynamic';

export default function Home() {
  const stats = getStats();
  const campuses = getCampuses();
  const rows = getAllRows();

  // Trend preview computed from the database: first-list Open cutoff, Civil Engineering Regular, per campus.
  const civil = rows.filter((r) => r.program === 'Civil Engineering' && r.category === 'regular' && r.merit === 'open' && r.phase === 'list_1' && r.rank !== null);
  const series = [...new Set(civil.map((r) => r.campus))];
  const years = [...new Set(civil.map((r) => r.year))].sort();
  const short = (name: string) => campuses.find((c) => c.name === name)?.shortName ?? name;
  const data: TrendPoint[] = years.map((year) => {
    const point: TrendPoint = { year };
    for (const s of series) point[short(s)] = civil.find((r) => r.year === year && r.campus === s)?.rank ?? null;
    return point;
  });

  const tiles = [
    { label: 'Historical records', value: stats.recordsWithRank.toLocaleString(), note: 'rank figures in the database' },
    { label: 'Years covered', value: stats.years.length ? `${stats.years[0]}–${stats.years[stats.years.length - 1]} B.S.` : 'None', note: `${stats.years.length} admission years with data` },
    { label: 'Programs indexed', value: String(stats.programs), note: `across ${stats.campuses} campuses` },
    { label: 'Official lists verified', value: String(stats.officialSources), note: `${stats.secondarySources} secondary sources, not yet verified` },
  ];

  return (
    <div className="space-y-12">
      <section className="py-6 text-center sm:py-12">
        <p className="mb-3 inline-block rounded-full border border-brand-400/40 bg-brand-500/10 px-3 py-1 text-xs font-semibold text-brand-100">
          For IOE B.E./B.Arch entrance candidates
        </p>
        <h1 className="text-4xl font-extrabold tracking-tight text-white sm:text-6xl">IOE RankScope</h1>
        <p className="mt-3 text-xl text-brand-100 sm:text-2xl">Know Your Rank. Explore Your Future.</p>
        <p className="mx-auto mt-5 max-w-2xl text-slate-300">
          Enter your entrance rank and see which programs at the five constituent IOE campuses have historically reached candidates like you, with every figure traced back to its source.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link href="/predict" className="btn text-white hover:text-white">Predict My Admission</Link>
          <Link href="/explore" className="btn-ghost">Explore cutoffs</Link>
        </div>
      </section>

      <section aria-label="Database statistics" className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {tiles.map((t) => (
          <div key={t.label} className="card">
            <div className="text-2xl font-bold text-white sm:text-3xl">{t.value}</div>
            <div className="mt-1 text-sm font-medium text-slate-200">{t.label}</div>
            <div className="text-xs text-slate-400">{t.note}</div>
          </div>
        ))}
      </section>

      <section className="grid gap-6 lg:grid-cols-2">
        <div className="card">
          <h2 className="text-xl font-bold text-white">How the prediction works</h2>
          <ol className="mt-3 list-decimal space-y-2 pl-5 text-slate-300">
            <li>For each campus, program and seat type we collect the cutoff rank reported in each admission list of each past year.</li>
            <li>We compare your rank with the first-list cutoff and with the worst rank reached that year, separately for Regular and Full Fee.</li>
            <li>The label (Strong, Good, Borderline, Low, Very unlikely) depends on how many years your rank would have been inside those cutoffs.</li>
            <li>If there are fewer than two usable years, we say <em>Insufficient data</em> rather than guess.</li>
          </ol>
          <Link href="/methodology" className="mt-4 inline-block text-sm">Read the full method →</Link>
        </div>
        <div className="card">
          <h2 className="text-xl font-bold text-white">Historical trend preview</h2>
          <p className="mb-3 text-sm text-slate-400">Civil Engineering, Regular, first-list cutoff (open merit). Lower rank is better. Provisional data.</p>
          <TrendChart data={data} series={series.map(short)} height={240} />
        </div>
      </section>

      <section>
        <h2 className="mb-4 text-xl font-bold text-white">The five constituent campuses</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {campuses.map((c) => {
            const hasData = rows.some((r) => r.campus === c.name && r.rank !== null);
            return (
              <Link key={c.id} href={`/explore?campus=${encodeURIComponent(c.name)}`} className="card block hover:border-brand-400/50">
                <div className="font-semibold text-white">{c.name}</div>
                <div className="mt-1 text-xs text-slate-400">{hasData ? 'Historical data available' : 'No data yet'}</div>
              </Link>
            );
          })}
        </div>
      </section>

      <Disclaimer />
    </div>
  );
}
