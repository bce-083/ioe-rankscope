import path from 'node:path';
import fs from 'node:fs';
import Database from 'better-sqlite3';
import type { CutoffRow } from './predict';

export const DB_PATH = process.env.RANKSCOPE_DB ?? path.join(process.cwd(), 'data', 'rankscope.db');

let cached: Database.Database | null = null;

export function getDb(): Database.Database {
  if (cached) return cached;
  if (!fs.existsSync(DB_PATH)) {
    throw new Error('Database not found. Run "npm run setup" to build data/rankscope.db.');
  }
  cached = new Database(DB_PATH, { readonly: true, fileMustExist: true });
  return cached;
}

const ROW_SQL = `
  SELECT y.year_bs AS year, c.name AS campus, p.name AS program, ac.code AS category, r.merit_category AS merit,
         r.admission_phase AS phase, r.published_cutoff_rank AS rank, r.verification_status AS status, r.flags AS flags,
         s.source_id AS sourceId, s.title AS sourceTitle, s.url AS sourceUrl
  FROM cutoff_records r
  JOIN academic_years y ON y.id = r.year_id
  JOIN campuses c ON c.id = r.campus_id
  JOIN programs p ON p.id = r.program_id
  JOIN admission_categories ac ON ac.id = r.category_id
  JOIN source_documents s ON s.id = r.source_id`;

export function getAllRows(): CutoffRow[] {
  return getDb().prepare(`${ROW_SQL} ORDER BY y.year_bs, c.id, p.name, ac.code, r.merit_category, r.admission_phase`).all() as CutoffRow[];
}

export function getRowsFor(campus?: string, program?: string): CutoffRow[] {
  const where: string[] = [];
  const args: string[] = [];
  if (campus) { where.push('c.name = ?'); args.push(campus); }
  if (program) { where.push('p.name = ?'); args.push(program); }
  const sql = `${ROW_SQL} ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY y.year_bs, c.id, p.name, ac.code, r.merit_category, r.admission_phase`;
  return getDb().prepare(sql).all(...args) as CutoffRow[];
}

export interface SiteStats {
  records: number;
  recordsWithRank: number;
  years: number[];
  programs: number;
  campuses: number;
  officialSources: number;
  secondarySources: number;
  flags: number;
  suspectRecords: number;
}

export function getStats(): SiteStats {
  const db = getDb();
  const one = (sql: string) => (db.prepare(sql).get() as { c: number }).c;
  return {
    records: one('SELECT COUNT(*) c FROM cutoff_records'),
    recordsWithRank: one('SELECT COUNT(*) c FROM cutoff_records WHERE published_cutoff_rank IS NOT NULL'),
    years: (db.prepare("SELECT year_bs y FROM academic_years WHERE status='has_data' ORDER BY y").all() as { y: number }[]).map((r) => r.y),
    programs: one('SELECT COUNT(DISTINCT program_id) c FROM cutoff_records WHERE published_cutoff_rank IS NOT NULL'),
    campuses: one('SELECT COUNT(DISTINCT campus_id) c FROM cutoff_records WHERE published_cutoff_rank IS NOT NULL'),
    officialSources: one("SELECT COUNT(*) c FROM source_documents WHERE kind IN ('official','archived_official')"),
    secondarySources: one("SELECT COUNT(*) c FROM source_documents WHERE kind NOT IN ('official','archived_official')"),
    flags: one("SELECT COUNT(*) c FROM data_verification_log WHERE severity IN ('warning','review','error')"),
    suspectRecords: one("SELECT COUNT(*) c FROM cutoff_records WHERE verification_status = 'secondary_suspect'"),
  };
}

export function getCampuses() {
  return getDb().prepare('SELECT id, name, short_name AS shortName, website FROM campuses ORDER BY id').all() as { id: number; name: string; shortName: string; website: string }[];
}
export function getPrograms() {
  return getDb().prepare('SELECT name FROM programs ORDER BY name').all().map((r: any) => r.name as string);
}
export function getSources() {
  return getDb().prepare('SELECT source_id AS sourceId, title, url, kind, notes FROM source_documents ORDER BY id').all() as { sourceId: string; title: string; url: string | null; kind: string; notes: string | null }[];
}
export function getFlags(severities?: string[]) {
  const rows = getDb().prepare('SELECT check_name AS checkName, severity, record_key AS key, message FROM data_verification_log ORDER BY id').all() as { checkName: string; severity: string; key: string | null; message: string }[];
  return severities ? rows.filter((r) => severities.includes(r.severity)) : rows;
}
export function getCoverage() {
  return getDb().prepare(`
    SELECT y.year_bs AS year, c.name AS campus, COUNT(DISTINCT p.id) AS programs, COUNT(*) AS records
    FROM cutoff_records r
    JOIN academic_years y ON y.id = r.year_id JOIN campuses c ON c.id = r.campus_id JOIN programs p ON p.id = r.program_id
    WHERE r.published_cutoff_rank IS NOT NULL
    GROUP BY y.year_bs, c.id ORDER BY y.year_bs, c.id`).all() as { year: number; campus: string; programs: number; records: number }[];
}
