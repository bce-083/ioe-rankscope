import { describe, it, expect, beforeAll } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import Database from 'better-sqlite3';
import { parseCsv } from '../src/lib/csv';
import { importData } from '../src/lib/importer';

const dataDir = path.resolve(__dirname, '../data');
let records: Record<string, string>[];
let sources: Record<string, string>[];

beforeAll(() => {
  records = parseCsv(fs.readFileSync(path.join(dataDir, 'cutoff_records.csv'), 'utf8'));
  sources = parseCsv(fs.readFileSync(path.join(dataDir, 'source_documents.csv'), 'utf8'));
});

describe('extracted dataset', () => {
  it('has records', () => expect(records.length).toBeGreaterThan(500));
  it('has no duplicate year-campus-program-category-merit-phase keys', () => {
    const keys = records.map((r) => [r.academic_year_bs, r.campus_name, r.program_name, r.admission_category, r.merit_category, r.admission_phase].join('|'));
    expect(new Set(keys).size).toBe(keys.length);
  });
  it('every reported rank is a positive integer; unreported ranks are blank', () => {
    for (const r of records) {
      if (r.rank_status === 'reported') expect(/^[1-9]\d*$/.test(r.published_cutoff_rank), r.record_id).toBe(true);
      else expect(r.published_cutoff_rank, r.record_id).toBe('');
    }
  });
  it('every record references a registered source', () => {
    const ids = new Set(sources.map((s) => s.source_id));
    for (const r of records) expect(ids.has(r.source_id), r.record_id).toBe(true);
  });
  it('keeps Regular, Full Fee, Open and Female Open as separate coded values', () => {
    for (const r of records) {
      expect(['regular', 'full_fee']).toContain(r.admission_category);
      expect(['open', 'female_open']).toContain(r.merit_category);
    }
  });
  it('contains no 2083 figures (not yet researched) and no invented seat counts', () => {
    expect(records.filter((r) => r.academic_year_bs === '2083')).toHaveLength(0);
    expect(records.every((r) => r.reported_seat_count === '' && r.reported_vacancies === '')).toBe(true);
  });
  it('nothing is labelled official or verified', () => {
    expect(records.every((r) => r.verification_status.startsWith('secondary'))).toBe(true);
    expect(sources.every((s) => s.kind === 'secondary')).toBe(true);
  });
  it('Pulchowk 2082 values agree with the seed table (after documented position corrections)', () => {
    const get = (prog: string, cat: string, phase: string) =>
      records.find((r) => r.academic_year_bs === '2082' && r.campus_name === 'Pulchowk Campus' && r.program_name === prog && r.admission_category === cat && r.merit_category === 'open' && r.admission_phase === phase)?.published_cutoff_rank;
    expect(get('Civil Engineering', 'regular', 'list_1')).toBe('318');
    expect(get('Computer Engineering', 'regular', 'list_1')).toBe('27');
    expect(get('Computer Engineering', 'full_fee', 'list_4')).toBe('196');
    expect(get('Chemical Engineering', 'regular', 'list_4')).toBe('587');
    expect(get('Chemical Engineering', 'full_fee', 'list_3')).toBe('4112');
    expect(get('Mechanical Engineering', 'full_fee', 'max_reported')).toBe('844');
  });
  it('suspicious maximum figures are marked suspect, not trusted', () => {
    const r = records.find((x) => x.academic_year_bs === '2080' && x.campus_name === 'Pulchowk Campus' && x.admission_category === 'regular' && x.admission_phase === 'max_reported' && x.program_name.startsWith('Electronics'));
    expect(r?.published_cutoff_rank).toBe('32');
    expect(r?.verification_status).toBe('secondary_suspect');
  });
  it('covers all five campuses in at least one year (Chitwan only Architecture)', () => {
    const campuses = new Set(records.map((r) => r.campus_name));
    expect(campuses.size).toBe(5);
    const chitwan = new Set(records.filter((r) => r.campus_name === 'Chitwan Engineering Campus').map((r) => r.program_name));
    expect([...chitwan]).toEqual(['Architecture']);
  });
});

describe('database import', () => {
  it('is idempotent: importing twice does not create duplicates', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'rankscope-'));
    const dbPath = path.join(tmp, 'test.db');
    const a = importData(dbPath, dataDir, { reset: true });
    const b = importData(dbPath, dataDir);
    expect(b.records).toBe(a.records);
    expect(a.records).toBe(records.length);
    const db = new Database(dbPath, { readonly: true });
    const dupes = db.prepare('SELECT COUNT(*) c FROM (SELECT 1 FROM cutoff_records GROUP BY year_id,campus_id,program_id,category_id,merit_category,admission_phase HAVING COUNT(*)>1)').get() as { c: number };
    expect(dupes.c).toBe(0);
    const fk = db.pragma('foreign_key_check') as unknown[];
    expect(fk).toHaveLength(0);
    db.close();
    fs.rmSync(tmp, { recursive: true, force: true });
  });
  it('rejects a rank of zero at the database level', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'rankscope-'));
    const dbPath = path.join(tmp, 'test.db');
    importData(dbPath, dataDir, { reset: true });
    const db = new Database(dbPath);
    expect(() => db.prepare('UPDATE cutoff_records SET published_cutoff_rank = 0 WHERE id = 1').run()).toThrow();
    db.close();
    fs.rmSync(tmp, { recursive: true, force: true });
  });
});
