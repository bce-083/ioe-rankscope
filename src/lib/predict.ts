// Deterministic prediction engine. No external services; operates purely on cutoff rows.
//
// Method (plain language):
//  For every year with data for a campus/program/category we compute two numbers:
//    first-list cutoff  = the cutoff reported in the first admission list
//    reach              = the worst (largest) rank seen in that year's lists/maximum column,
//                         excluding figures flagged as suspect.
//  We then count in how many of the available years the student's rank would have been inside each number.
//    Strong chance  : inside the first-list cutoff in every available year (at least 2 years)
//    Good chance    : inside the reach in every available year
//    Borderline     : inside the reach in some, but not all, years
//    Low chance     : outside the reach in every year, but within one observed year-to-year spread of the worst year
//    Very unlikely  : further outside than that spread
//    Insufficient   : fewer than 2 years with usable figures
//  The spread is the gap between the best and worst yearly reach, so the thresholds come from the data itself.
//  The reach is NOT a confirmed final cutoff: it is the worst rank observed in published lists.

export type CategoryCode = 'regular' | 'full_fee';
export type MeritCategory = 'open' | 'female_open';
export type VerificationStatus = 'official' | 'archived_official' | 'secondary_unverified' | 'secondary_suspect';

export interface CutoffRow {
  year: number;
  campus: string;
  program: string;
  category: CategoryCode;
  merit: MeritCategory;
  phase: string; // list_1..list_4 | max_reported
  rank: number | null;
  status: VerificationStatus;
  flags?: string | null;
  sourceId?: string | null;
  sourceTitle?: string | null;
  sourceUrl?: string | null;
}

export type Label = 'strong' | 'good' | 'borderline' | 'low' | 'very_unlikely' | 'insufficient';

export const LABEL_TEXT: Record<Label, string> = {
  strong: 'Strong chance',
  good: 'Good chance',
  borderline: 'Borderline',
  low: 'Low chance',
  very_unlikely: 'Very unlikely',
  insufficient: 'Insufficient data',
};

export const LABEL_ORDER: Label[] = ['strong', 'good', 'borderline', 'low', 'very_unlikely', 'insufficient'];

export interface YearEvidence {
  year: number;
  lists: Record<string, number | null>; // list_1..list_4 (open pool, or the larger of open/female for female applicants)
  maxReported: number | null;
  maxReportedExcluded: boolean;
  firstList: number | null;
  reach: number | null;
  reversals: boolean;
}

export interface PredictionInput {
  rank: number;
  campus: string;
  program: string;
  category: CategoryCode;
  /** Applicant has confirmed eligibility for the Female Open quota. */
  femaleQuota?: boolean;
}

export interface Prediction extends PredictionInput {
  label: Label;
  labelText: string;
  years: YearEvidence[];
  yearsUsed: number;
  latest: { year: number; firstList: number | null; reach: number | null } | null;
  firstListRange: [number, number] | null;
  reachRange: [number, number] | null;
  insideFirstListYears: number;
  insideReachYears: number;
  confidence: 'insufficient' | 'low' | 'moderate';
  provisional: boolean;
  explanation: string[];
  sources: { id: string; title: string; url: string | null }[];
}

const LIST_PHASES = ['list_1', 'list_2', 'list_3', 'list_4'];

function pickRows(rows: CutoffRow[], input: PredictionInput) {
  return rows.filter((r) => r.campus === input.campus && r.program === input.program && r.category === input.category && r.rank !== null);
}

export function evidenceByYear(rows: CutoffRow[], input: PredictionInput): YearEvidence[] {
  const cell = pickRows(rows, input);
  const years = [...new Set(cell.map((r) => r.year))].sort((a, b) => a - b);
  const out: YearEvidence[] = [];
  for (const year of years) {
    const yr = cell.filter((r) => r.year === year);
    const merits: MeritCategory[] = input.femaleQuota ? ['open', 'female_open'] : ['open'];
    const lists: Record<string, number | null> = {};
    for (const p of LIST_PHASES) {
      const vals = yr.filter((r) => r.phase === p && merits.includes(r.merit) && r.status !== 'secondary_suspect').map((r) => r.rank as number);
      lists[p] = vals.length ? Math.max(...vals) : null;
    }
    const maxRows = yr.filter((r) => r.phase === 'max_reported' && merits.includes(r.merit));
    const trustedMax = maxRows.filter((r) => r.status !== 'secondary_suspect').map((r) => r.rank as number);
    const maxReported = trustedMax.length ? Math.max(...trustedMax) : null;
    const maxReportedExcluded = maxRows.length > 0 && trustedMax.length === 0;
    const listVals = Object.values(lists).filter((v): v is number => v !== null);
    const reachCandidates = [...listVals, ...(maxReported !== null ? [maxReported] : [])];
    const reach = reachCandidates.length ? Math.max(...reachCandidates) : null;
    const ordered = LIST_PHASES.map((p) => lists[p]).filter((v): v is number => v !== null);
    let reversals = false;
    for (let i = 1; i < ordered.length; i++) if (ordered[i] < ordered[i - 1]) reversals = true;
    out.push({ year, lists, maxReported, maxReportedExcluded, firstList: lists['list_1'], reach, reversals });
  }
  return out;
}

export function predict(rows: CutoffRow[], input: PredictionInput): Prediction {
  const cell = pickRows(rows, input);
  const years = evidenceByYear(rows, input);
  const usable = years.filter((y) => y.reach !== null);
  const n = usable.length;
  const explanation: string[] = [];

  const withFirst = usable.filter((y) => y.firstList !== null);
  const insideFirst = withFirst.filter((y) => input.rank <= (y.firstList as number)).length;
  const insideReach = usable.filter((y) => input.rank <= (y.reach as number)).length;

  const reaches = usable.map((y) => y.reach as number);
  const firsts = withFirst.map((y) => y.firstList as number);
  const reachRange: [number, number] | null = reaches.length ? [Math.min(...reaches), Math.max(...reaches)] : null;
  const firstListRange: [number, number] | null = firsts.length ? [Math.min(...firsts), Math.max(...firsts)] : null;

  let label: Label;
  if (n < 2) {
    label = 'insufficient';
    explanation.push(n === 0 ? 'No usable historical figures exist for this campus, program and category.' : 'Only one year of usable figures exists; at least two are needed to judge consistency.');
  } else if (withFirst.length === n && insideFirst === n) {
    label = 'strong';
    explanation.push(`Your rank is inside the first-list cutoff in all ${n} years with data.`);
  } else if (insideReach === n) {
    label = 'good';
    explanation.push(`Your rank is inside the worst rank reached in all ${n} years, but not always inside the first list, so you may depend on later lists.`);
  } else if (insideReach >= 1) {
    label = 'borderline';
    explanation.push(`Your rank is inside the worst rank reached in ${insideReach} of ${n} years, so the outcome depends on how this year behaves.`);
  } else {
    const worst = Math.max(...reaches);
    const spread = Math.max(...reaches) - Math.min(...reaches);
    if (spread > 0 && input.rank <= worst + spread) {
      label = 'low';
      explanation.push(`Your rank is worse than the reach in every year, but within one year-to-year spread (${spread} ranks) of the worst year (${worst}).`);
    } else {
      label = 'very_unlikely';
      explanation.push(`Your rank is well beyond the worst rank reached in every year (${worst}).`);
    }
  }
  if (input.femaleQuota) explanation.push('Female Open quota figures were included because you confirmed eligibility; for each list the larger of the Open and Female Open cutoffs is used.');
  if (years.some((y) => y.reversals)) explanation.push('Some years show a later list with a better cutoff than an earlier list; these were kept as published and may reflect different round types.');
  if (years.some((y) => y.maxReportedExcluded)) explanation.push('A source-reported "maximum" figure was excluded because it was flagged as inconsistent with the list figures.');
  const years3 = n;

  const provisional = !cell.some((r) => r.status === 'official' || r.status === 'archived_official');
  let confidence: Prediction['confidence'] = 'insufficient';
  if (n >= 3) confidence = 'moderate';
  else if (n === 2) confidence = 'low';
  if (provisional) explanation.push('All figures come from a secondary compilation that has not been checked against original admission lists, so treat this as provisional.');
  explanation.push('Historical cutoffs do not guarantee a future outcome. Seat counts, applicant numbers and preferences change every year.');

  const latestY = usable.length ? usable[usable.length - 1] : null;
  const srcMap = new Map<string, { id: string; title: string; url: string | null }>();
  for (const r of cell) if (r.sourceId) srcMap.set(r.sourceId, { id: r.sourceId, title: r.sourceTitle ?? r.sourceId, url: r.sourceUrl ?? null });

  void years3;
  return {
    ...input,
    label,
    labelText: LABEL_TEXT[label],
    years,
    yearsUsed: n,
    latest: latestY ? { year: latestY.year, firstList: latestY.firstList, reach: latestY.reach } : null,
    firstListRange,
    reachRange,
    insideFirstListYears: insideFirst,
    insideReachYears: insideReach,
    confidence,
    provisional,
    explanation,
    sources: [...srcMap.values()],
  };
}

export function listCells(rows: CutoffRow[]): { campus: string; program: string; category: CategoryCode }[] {
  const seen = new Set<string>();
  const out: { campus: string; program: string; category: CategoryCode }[] = [];
  for (const r of rows) {
    const k = `${r.campus}|${r.program}|${r.category}`;
    if (!seen.has(k)) { seen.add(k); out.push({ campus: r.campus, program: r.program, category: r.category }); }
  }
  return out;
}

export interface PredictAllFilters {
  campuses?: string[];
  programs?: string[];
  categories?: CategoryCode[];
}

export function predictAll(rows: CutoffRow[], rank: number, filters: PredictAllFilters = {}, femaleQuota = false): Prediction[] {
  const cells = listCells(rows).filter(
    (c) =>
      (!filters.campuses?.length || filters.campuses.includes(c.campus)) &&
      (!filters.programs?.length || filters.programs.includes(c.program)) &&
      (!filters.categories?.length || filters.categories.includes(c.category)),
  );
  const preds = cells.map((c) => predict(rows, { rank, femaleQuota, ...c }));
  const gap = (p: Prediction) => (p.latest?.reach != null ? Math.abs(rank - p.latest.reach) : Number.MAX_SAFE_INTEGER);
  return preds.sort((a, b) => LABEL_ORDER.indexOf(a.label) - LABEL_ORDER.indexOf(b.label) || gap(a) - gap(b));
}
