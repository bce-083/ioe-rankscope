import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';
import { parseCsv } from './csv';
import { SCHEMA_SQL } from './schema';

export const CAMPUSES = [
  { name: 'Pulchowk Campus', short: 'Pulchowk', website: 'https://pcampus.edu.np/' },
  { name: 'Thapathali Campus', short: 'Thapathali', website: 'https://tcioe.edu.np/' },
  { name: 'Paschimanchal Campus (WRC), Pokhara', short: 'Paschimanchal', website: 'https://ioepas.edu.np/' },
  { name: 'Purwanchal Campus (ERC), Dharan', short: 'Purwanchal', website: 'https://ioepc.edu.np/' },
  { name: 'Chitwan Engineering Campus', short: 'Chitwan', website: 'https://www.ioecc.edu.np/' },
];

export interface ImportSummary {
  records: number;
  withRank: number;
  sources: number;
  flags: number;
  years: number[];
}

/** Idempotent import: re-running updates existing rows (matched by the unique cell key) and never duplicates. */
export function importData(dbPath: string, dataDir: string, opts: { reset?: boolean } = {}): ImportSummary {
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  if (opts.reset) for (const f of [dbPath, `${dbPath}-wal`, `${dbPath}-shm`]) if (fs.existsSync(f)) fs.rmSync(f);
  const db = new Database(dbPath);
  db.pragma('journal_mode = WAL');
  db.exec(SCHEMA_SQL);

  const records = parseCsv(fs.readFileSync(path.join(dataDir, 'cutoff_records.csv'), 'utf8'));
  const sources = parseCsv(fs.readFileSync(path.join(dataDir, 'source_documents.csv'), 'utf8'));
  const flags = parseCsv(fs.readFileSync(path.join(dataDir, 'verification_flags.csv'), 'utf8'));

  const tx = db.transaction(() => {
    const insCampus = db.prepare('INSERT INTO campuses (name, short_name, website) VALUES (?,?,?) ON CONFLICT(name) DO UPDATE SET short_name=excluded.short_name, website=excluded.website');
    for (const c of CAMPUSES) insCampus.run(c.name, c.short, c.website);

    const insProgram = db.prepare('INSERT INTO programs (name) VALUES (?) ON CONFLICT(name) DO NOTHING');
    for (const p of new Set(records.map((r) => r.program_name))) insProgram.run(p);

    const insCat = db.prepare('INSERT INTO admission_categories (code, label) VALUES (?,?) ON CONFLICT(code) DO UPDATE SET label=excluded.label');
    insCat.run('regular', 'Regular');
    insCat.run('full_fee', 'Full Fee');

    const years = new Set(records.filter((r) => r.published_cutoff_rank !== '').map((r) => Number(r.academic_year_bs)));
    const insYear = db.prepare('INSERT INTO academic_years (year_bs, status, notes) VALUES (?,?,?) ON CONFLICT(year_bs) DO UPDATE SET status=excluded.status, notes=excluded.notes');
    for (const y of [2080, 2081, 2082, 2083]) {
      if (years.has(y)) insYear.run(y, 'has_data', 'Provisional secondary-source data');
      else if (y === 2083) insYear.run(y, 'in_progress_no_data', '2083 B.S. admission cycle: no lists obtained yet');
      else insYear.run(y, 'no_data', null);
    }

    const insSrc = db.prepare('INSERT INTO source_documents (source_id, title, url, kind, notes) VALUES (?,?,?,?,?) ON CONFLICT(source_id) DO UPDATE SET title=excluded.title, url=excluded.url, kind=excluded.kind, notes=excluded.notes');
    for (const s of sources) insSrc.run(s.source_id, s.title, s.url || null, s.kind, s.notes || null);

    const ids = {
      campus: new Map(db.prepare('SELECT id, name FROM campuses').all().map((r: any) => [r.name, r.id])),
      program: new Map(db.prepare('SELECT id, name FROM programs').all().map((r: any) => [r.name, r.id])),
      category: new Map(db.prepare('SELECT id, code FROM admission_categories').all().map((r: any) => [r.code, r.id])),
      year: new Map(db.prepare('SELECT id, year_bs FROM academic_years').all().map((r: any) => [r.year_bs, r.id])),
      source: new Map(db.prepare('SELECT id, source_id FROM source_documents').all().map((r: any) => [r.source_id, r.id])),
    };

    const up = db.prepare(`
      INSERT INTO cutoff_records (record_id, year_id, campus_id, program_id, category_id, merit_category, admission_phase,
        published_cutoff_rank, rank_status, original_value_text, overall_entrance_rank, category_merit_rank,
        reported_seat_count, reported_vacancies, source_id, source_cited, publication_date, verification_status, extraction_notes, flags)
      VALUES (@record_id,@year_id,@campus_id,@program_id,@category_id,@merit_category,@admission_phase,
        @rank,@rank_status,@original,@overall,@catrank,@seats,@vacancies,@source_id,@cited,@pubdate,@status,@notes,@flags)
      ON CONFLICT(year_id, campus_id, program_id, category_id, merit_category, admission_phase) DO UPDATE SET
        record_id=excluded.record_id, published_cutoff_rank=excluded.published_cutoff_rank, rank_status=excluded.rank_status,
        original_value_text=excluded.original_value_text, overall_entrance_rank=excluded.overall_entrance_rank,
        category_merit_rank=excluded.category_merit_rank, reported_seat_count=excluded.reported_seat_count,
        reported_vacancies=excluded.reported_vacancies, source_id=excluded.source_id, source_cited=excluded.source_cited,
        publication_date=excluded.publication_date, verification_status=excluded.verification_status,
        extraction_notes=excluded.extraction_notes, flags=excluded.flags`);
    const intOrNull = (v: string) => (v === '' ? null : Number(v));
    for (const r of records) {
      const need = (m: Map<any, number>, k: any, what: string) => {
        const v = m.get(k);
        if (v === undefined) throw new Error(`Unknown ${what}: ${k} (record ${r.record_id})`);
        return v;
      };
      up.run({
        record_id: r.record_id,
        year_id: need(ids.year, Number(r.academic_year_bs), 'year'),
        campus_id: need(ids.campus, r.campus_name, 'campus'),
        program_id: need(ids.program, r.program_name, 'program'),
        category_id: need(ids.category, r.admission_category, 'category'),
        merit_category: r.merit_category,
        admission_phase: r.admission_phase,
        rank: intOrNull(r.published_cutoff_rank),
        rank_status: r.rank_status,
        original: r.original_value_text || null,
        overall: intOrNull(r.overall_entrance_rank),
        catrank: intOrNull(r.category_merit_rank),
        seats: intOrNull(r.reported_seat_count),
        vacancies: intOrNull(r.reported_vacancies),
        source_id: need(ids.source, r.source_id, 'source'),
        cited: r.source_cited_in_compilation || null,
        pubdate: r.publication_date || null,
        status: r.verification_status,
        notes: r.extraction_notes || null,
        flags: r.flags || null,
      });
    }

    db.exec('DELETE FROM data_verification_log');
    const insFlag = db.prepare('INSERT INTO data_verification_log (check_name, severity, record_key, message) VALUES (?,?,?,?)');
    for (const f of flags) insFlag.run(f.check, f.severity, f.record_key || null, f.message);
  });
  tx();

  const summary: ImportSummary = {
    records: (db.prepare('SELECT COUNT(*) c FROM cutoff_records').get() as any).c,
    withRank: (db.prepare('SELECT COUNT(*) c FROM cutoff_records WHERE published_cutoff_rank IS NOT NULL').get() as any).c,
    sources: (db.prepare('SELECT COUNT(*) c FROM source_documents').get() as any).c,
    flags: (db.prepare('SELECT COUNT(*) c FROM data_verification_log').get() as any).c,
    years: (db.prepare("SELECT year_bs y FROM academic_years WHERE status='has_data' ORDER BY y").all() as any[]).map((r) => r.y),
  };
  db.close();
  return summary;
}
