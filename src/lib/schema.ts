export const SCHEMA_SQL = `
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS campuses (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  short_name TEXT NOT NULL,
  website TEXT
);

CREATE TABLE IF NOT EXISTS programs (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS academic_years (
  id INTEGER PRIMARY KEY,
  year_bs INTEGER NOT NULL UNIQUE,
  status TEXT NOT NULL CHECK (status IN ('has_data', 'in_progress_no_data', 'no_data')),
  notes TEXT
);

CREATE TABLE IF NOT EXISTS admission_categories (
  id INTEGER PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  label TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS source_documents (
  id INTEGER PRIMARY KEY,
  source_id TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  url TEXT,
  kind TEXT NOT NULL CHECK (kind IN ('official', 'archived_official', 'secondary', 'unverified')),
  notes TEXT
);

CREATE TABLE IF NOT EXISTS cutoff_records (
  id INTEGER PRIMARY KEY,
  record_id TEXT NOT NULL,
  year_id INTEGER NOT NULL REFERENCES academic_years(id),
  campus_id INTEGER NOT NULL REFERENCES campuses(id),
  program_id INTEGER NOT NULL REFERENCES programs(id),
  category_id INTEGER NOT NULL REFERENCES admission_categories(id),
  merit_category TEXT NOT NULL CHECK (merit_category IN ('open', 'female_open')),
  admission_phase TEXT NOT NULL,
  published_cutoff_rank INTEGER CHECK (published_cutoff_rank IS NULL OR published_cutoff_rank > 0),
  rank_status TEXT NOT NULL CHECK (rank_status IN ('reported', 'not_reported_in_source')),
  original_value_text TEXT,
  overall_entrance_rank INTEGER,
  category_merit_rank INTEGER,
  reported_seat_count INTEGER,
  reported_vacancies INTEGER,
  source_id INTEGER NOT NULL REFERENCES source_documents(id),
  source_cited TEXT,
  publication_date TEXT,
  verification_status TEXT NOT NULL CHECK (verification_status IN ('official', 'archived_official', 'secondary_unverified', 'secondary_suspect')),
  extraction_notes TEXT,
  flags TEXT,
  UNIQUE (year_id, campus_id, program_id, category_id, merit_category, admission_phase)
);

CREATE INDEX IF NOT EXISTS idx_cutoff_cell ON cutoff_records (campus_id, program_id, category_id);

CREATE TABLE IF NOT EXISTS data_verification_log (
  id INTEGER PRIMARY KEY,
  check_name TEXT NOT NULL,
  severity TEXT NOT NULL,
  record_key TEXT,
  message TEXT NOT NULL
);
`;
