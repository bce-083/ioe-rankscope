export function Disclaimer({ compact = false }: { compact?: boolean }) {
  return (
    <div className="rounded-xl border border-gold-500/40 bg-gold-500/10 p-4 text-sm text-gold-400">
      <strong className="text-gold-400">Estimates, not guarantees.</strong>{' '}
      {compact
        ? 'Predictions come from historical cutoffs that are still provisional.'
        : 'Predictions are based on historical cutoffs copied from a secondary compilation that has not yet been checked against original IOE admission lists. Seat counts, applicant numbers and student preferences change every year. Always confirm with the official IOE admission portal.'}
    </div>
  );
}
