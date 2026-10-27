import { LABEL_TEXT, type Label } from '@/lib/predict';

const STYLES: Record<Label, string> = {
  strong: 'bg-emerald-500/15 text-emerald-300 border-emerald-400/40',
  good: 'bg-teal-500/15 text-teal-300 border-teal-400/40',
  borderline: 'bg-amber-500/15 text-amber-300 border-amber-400/40',
  low: 'bg-orange-500/15 text-orange-300 border-orange-400/40',
  very_unlikely: 'bg-rose-500/15 text-rose-300 border-rose-400/40',
  insufficient: 'bg-slate-500/15 text-slate-300 border-slate-400/40',
};

export function LabelBadge({ label }: { label: Label }) {
  return <span className={`inline-block whitespace-nowrap rounded-full border px-3 py-1 text-xs font-semibold ${STYLES[label]}`}>{LABEL_TEXT[label]}</span>;
}

export function StatusBadge({ status }: { status: string }) {
  const official = status === 'official' || status === 'archived_official';
  const suspect = status === 'secondary_suspect';
  const cls = official ? 'border-emerald-400/40 text-emerald-300' : suspect ? 'border-rose-400/40 text-rose-300' : 'border-amber-400/40 text-amber-300';
  const text = official ? 'Official' : suspect ? 'Suspect' : 'Provisional';
  return <span className={`inline-block rounded border px-2 py-0.5 text-xs ${cls}`}>{text}</span>;
}
