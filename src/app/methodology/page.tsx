import { Disclaimer } from '@/components/Disclaimer';

export const metadata = { title: 'Method - IOE RankScope' };

export default function Methodology() {
  return (
    <article className="prose-invert max-w-3xl space-y-6 text-slate-300">
      <h1 className="text-3xl font-bold text-white">How predictions are made</h1>
      <p>RankScope uses a fixed set of rules applied to the historical cutoff table. There is no artificial-intelligence model and no random element, so the same rank always gives the same result.</p>

      <h2 className="text-xl font-bold text-white">Two numbers per year</h2>
      <p>For each campus, program and seat type (Regular or Full Fee) and each year we compute the <strong>first-list cutoff</strong> and the <strong>reach</strong>, which is the worst rank that appears in any list that year (including the source&apos;s &ldquo;maximum&rdquo; column unless that figure is flagged as inconsistent). The reach is the worst rank <em>observed</em>, not a confirmed final closing rank.</p>

      <h2 className="text-xl font-bold text-white">Labels</h2>
      <ul className="list-disc space-y-1 pl-5">
        <li><strong>Strong chance</strong>: your rank is inside the first-list cutoff in every available year (at least two years).</li>
        <li><strong>Good chance</strong>: inside the reach in every available year, but not always inside the first list.</li>
        <li><strong>Borderline</strong>: inside the reach in some years but not all.</li>
        <li><strong>Low chance</strong>: outside the reach in every year, but within one year-to-year spread of the worst year.</li>
        <li><strong>Very unlikely</strong>: further outside than that.</li>
        <li><strong>Insufficient data</strong>: fewer than two years of usable figures.</li>
      </ul>
      <p>The spread used for &ldquo;Low chance&rdquo; is the gap between the best and worst yearly reach, so the limit comes from how much that program actually moved, not from a fixed rank threshold. We do not show percentages because the data are too thin to calibrate them honestly.</p>

      <h2 className="text-xl font-bold text-white">Categories are never mixed</h2>
      <p>Regular and Full Fee are always separate. Female Open figures are only used if you confirm eligibility, and then the larger of the Open and Female Open cutoff is used for each list. Other reserved quotas are not in the data yet.</p>

      <h2 className="text-xl font-bold text-white">Known limits</h2>
      <ul className="list-disc space-y-1 pl-5">
        <li>All figures are copied from a secondary compilation and are labelled <em>Provisional</em> until checked against original admission lists.</li>
        <li>Later lists (for example List 4) sometimes show better ranks than earlier ones. They are kept as published and flagged; they may be a different round type.</li>
        <li>Seat counts and vacancies are not in the data, so changes in seats cannot be reflected.</li>
        <li>The 2083 B.S. admission cycle is not included.</li>
        <li>It is not stated whether source figures are overall entrance ranks or category merit ranks.</li>
      </ul>
      <Disclaimer />
    </article>
  );
}
