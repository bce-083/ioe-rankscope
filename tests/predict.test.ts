import { describe, it, expect } from 'vitest';
import { predict, predictAll, evidenceByYear, type CutoffRow } from '../src/lib/predict';

// NOTE: these rows are synthetic fixtures used only to test engine logic; they are never shipped as data.
const base = { campus: 'Test Campus', program: 'Test Program', category: 'regular' as const, status: 'secondary_unverified' as const };
function row(year: number, phase: string, rank: number | null, extra: Partial<CutoffRow> = {}): CutoffRow {
  return { year, phase, rank, merit: 'open', ...base, ...extra };
}
const history = (first: number[], later: number[]): CutoffRow[] =>
  [2080, 2081, 2082].flatMap((y, i) => [row(y, 'list_1', first[i]), row(y, 'list_2', later[i])]);
const input = { campus: 'Test Campus', program: 'Test Program', category: 'regular' as const };

describe('classification', () => {
  const rows = history([100, 110, 120], [150, 160, 170]);
  it('strong: inside first list every year', () => {
    expect(predict(rows, { ...input, rank: 90 }).label).toBe('strong');
  });
  it('good: inside reach every year but not always first list', () => {
    expect(predict(rows, { ...input, rank: 140 }).label).toBe('good');
  });
  it('borderline: inside reach in some years only', () => {
    expect(predict(rows, { ...input, rank: 165 }).label).toBe('borderline');
  });
  it('low: just beyond worst reach, within observed spread', () => {
    expect(predict(rows, { ...input, rank: 185 }).label).toBe('low'); // worst 170, spread 20
  });
  it('very unlikely: far beyond', () => {
    expect(predict(rows, { ...input, rank: 400 }).label).toBe('very_unlikely');
  });
  it('boundary rank equal to cutoff counts as inside', () => {
    expect(predict(rows, { ...input, rank: 100 }).label).toBe('strong');
  });
});

describe('insufficient data', () => {
  it('no rows', () => expect(predict([], { ...input, rank: 10 }).label).toBe('insufficient'));
  it('one year only', () => {
    const rows = [row(2082, 'list_1', 100), row(2082, 'list_2', 120)];
    const p = predict(rows, { ...input, rank: 50 });
    expect(p.label).toBe('insufficient');
    expect(p.confidence).toBe('insufficient');
  });
  it('unreported figures (null rank) are ignored', () => {
    const rows = [row(2080, 'list_1', null), row(2081, 'list_1', null)];
    expect(predict(rows, { ...input, rank: 50 }).label).toBe('insufficient');
  });
});

describe('category separation', () => {
  it('never mixes regular and full fee', () => {
    const rows = [...history([100, 110, 120], [150, 160, 170]), ...[2080, 2081, 2082].map((y) => row(y, 'list_1', 900, { category: 'full_fee' }))];
    expect(predict(rows, { ...input, rank: 500 }).label).toBe('very_unlikely');
    expect(predict(rows, { ...input, rank: 500, category: 'full_fee' }).label).toBe('strong');
  });
});

describe('female open quota', () => {
  it('ignores female figures unless eligibility confirmed', () => {
    const rows = [...history([100, 110, 120], [150, 160, 170]), ...[2080, 2081, 2082].map((y) => row(y, 'list_1', 400, { merit: 'female_open' }))];
    expect(predict(rows, { ...input, rank: 300 }).label).toBe('very_unlikely');
    expect(predict(rows, { ...input, rank: 300, femaleQuota: true }).label).toBe('strong');
  });
});

describe('suspect figures', () => {
  it('excludes suspect maximum and says so', () => {
    const rows = [...history([100, 110, 120], [150, 160, 170]), row(2082, 'max_reported', 5000, { status: 'secondary_suspect' })];
    const ev = evidenceByYear(rows, { ...input, rank: 1 });
    expect(ev.find((y) => y.year === 2082)!.reach).toBe(170);
    expect(predict(rows, { ...input, rank: 1 }).explanation.join(' ')).toMatch(/excluded/);
  });
  it('uses trusted maximum when present', () => {
    const rows = [...history([100, 110, 120], [150, 160, 170]), row(2082, 'max_reported', 190)];
    expect(evidenceByYear(rows, { ...input, rank: 1 }).find((y) => y.year === 2082)!.reach).toBe(190);
  });
});

describe('honesty', () => {
  it('marks secondary-only data as provisional and never promises admission', () => {
    const p = predict(history([100, 110, 120], [150, 160, 170]), { ...input, rank: 10 });
    expect(p.provisional).toBe(true);
    expect(p.explanation.join(' ')).toMatch(/do not guarantee/i);
  });
  it('official data removes the provisional flag', () => {
    const rows = history([100, 110, 120], [150, 160, 170]).map((r) => ({ ...r, status: 'official' as const }));
    expect(predict(rows, { ...input, rank: 10 }).provisional).toBe(false);
  });
  it('flags later-list reversals without altering values', () => {
    const rows = [row(2080, 'list_1', 100), row(2080, 'list_2', 90), row(2081, 'list_1', 100), row(2081, 'list_2', 110)];
    const ev = evidenceByYear(rows, { ...input, rank: 1 });
    expect(ev[0].reversals).toBe(true);
    expect(ev[0].lists['list_2']).toBe(90);
  });
});

describe('predictAll', () => {
  it('sorts by likelihood and honours filters', () => {
    const other = (['list_1', 'list_2'] as const).flatMap((p) => [2080, 2081, 2082].map((y) => row(y, p, 20, { program: 'Other' })));
    const rows = [...history([100, 110, 120], [150, 160, 170]), ...other];
    const all = predictAll(rows, 90);
    expect(all.map((p) => p.program)).toEqual(['Test Program', 'Other']);
    expect(predictAll(rows, 90, { programs: ['Other'] })).toHaveLength(1);
  });
});
