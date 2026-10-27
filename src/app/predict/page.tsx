import { Disclaimer } from '@/components/Disclaimer';
import { PredictClient } from '@/components/PredictClient';
import { getCampuses, getPrograms } from '@/lib/db';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Predict My Admission - IOE RankScope' };

export default function PredictPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-white">Predict My Admission</h1>
        <p className="mt-2 text-slate-300">Enter your rank to see which campus and program combinations have historically reached it, separately for Regular and Full Fee seats.</p>
      </div>
      <Disclaimer compact />
      <PredictClient campuses={getCampuses().map((c) => ({ name: c.name, shortName: c.shortName }))} programs={getPrograms()} />
    </div>
  );
}
