// Extracts structured cutoff records from the user-supplied secondary compilation.
// Usage: node scripts/extract.mjs
// Outputs (data/): cutoff_records.csv, source_documents.csv, verification_flags.csv, coverage_report.md
//
// Principles: never invent values; preserve original text; flag, don't silently fix.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const RAW = path.join(ROOT, 'data/raw/compilation_2080_2083.txt');
const SEED = path.join(ROOT, 'data/raw/pulchowk_2082_seed.csv');
const OUT = path.join(ROOT, 'data');

const SOURCES = {
  COMPILATION: {
    source_id: 'SRC-COMPILATION',
    title: 'Year-wise IOE cutoff ranks (2080-2083 B.S.) - user-supplied secondary compilation',
    url: '',
    kind: 'secondary',
    notes:
      'Text compilation supplied by the project owner. It cites other compilations (see SRC-A, SRC-B, and per-year citations) but no original admission-list PDFs. Not independently verified.',
  },
  SRC_A: {
    source_id: 'SRC-A',
    title: '2082-2080cutoffrank (Scribd compilation, 12 pages)',
    url: 'https://www.scribd.com/document/1070933460/2082-2080cutoffrank',
    kind: 'secondary',
    notes:
      'Referenced by the project owner as the origin of the Pulchowk 2082 seed table. The page body was not retrievable by the extraction tooling (Scribd gates the content), so figures were NOT read from it directly. Its public summary mentions 2081 and 2082 only.',
  },
  SRC_B: {
    source_id: 'SRC-B',
    title: 'CutOff 2081 (Scribd compilation, 1 page)',
    url: 'https://www.scribd.com/document/929383039/CutOff-2081',
    kind: 'secondary',
    notes: 'Referenced for 2081 cross-checking. Content not retrievable; no cross-check performed yet.',
  },
  SEED: {
    source_id: 'SRC-SEED-PUL-2082',
    title: 'Pulchowk Campus 2082 B.S. seed table (from Source A, supplied in project brief)',
    url: 'https://www.scribd.com/document/1070933460/2082-2080cutoffrank',
    kind: 'secondary',
    notes: 'Table transcribed by the project owner from Source A. Used to cross-check Pulchowk 2082 positions.',
  },
};

const YEAR_CITATION = {};

const CAMPUS_MAP = new Map([
  ['Pulchowk Campus', 'Pulchowk Campus'],
  ['Thapathali Campus', 'Thapathali Campus'],
  ['Paschimanchal Campus (WRC), Pokhara', 'Paschimanchal Campus (WRC), Pokhara'],
  ['Purwanchal Campus (ERC), Dharan', 'Purwanchal Campus (ERC), Dharan'],
  ['Chitwan Engineering Campus', 'Chitwan Engineering Campus'],
]);

const PROGRAM_MAP = new Map([
  ['Civil', 'Civil Engineering'],
  ['Architecture', 'Architecture'],
  ['Electrical', 'Electrical Engineering'],
  ['Electronics, Communication and Information', 'Electronics, Communication and Information Engineering'],
  ['Computer', 'Computer Engineering'],
  ['Mechanical', 'Mechanical Engineering'],
  ['Aerospace', 'Aerospace Engineering'],
  ['Chemical', 'Chemical Engineering'],
  ['Automobile', 'Automobile Engineering'],
  ['Industrial', 'Industrial Engineering'],
  ['Geomatics', 'Geomatics Engineering'],
  ['Agriculture', 'Agricultural Engineering'],
]);

const flags = []; // verification log
function flag(check, severity, key, message) {
  flags.push({ check, severity, record_key: key, message });
}

function csvCell(v) {
  if (v === null || v === undefined) return '';
  const s = String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}
function writeCsv(file, rows, cols) {
  const lines = [cols.join(',')];
  for (const r of rows) lines.push(cols.map((c) => csvCell(r[c])).join(','));
  fs.writeFileSync(file, lines.join('\n') + '\n');
}
function parseCsvLine(line) {
  const out = [];
  let cur = '';
  let q = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (q) {
      if (ch === '"' && line[i + 1] === '"') { cur += '"'; i++; }
      else if (ch === '"') q = false;
      else cur += ch;
    } else if (ch === '"') q = true;
    else if (ch === ',') { out.push(cur); cur = ''; }
    else cur += ch;
  }
  out.push(cur);
  return out;
}

// ---------- parse compilation ----------
const text = fs.readFileSync(RAW, 'utf8').split(/\r?\n/);
const entries = []; // one per (year,campus,program,category)
let year = null;
let campus = null;

const MAX_RE = /(?:;\s*|\.\s*|\s+)(?:reported\s+)?maximum(\s+column\s+reports)?\s+(\d+)(?:\s*\(F(?:\s+(\d+))?\))?(\s+as printed[^.;]*)?\.?/i;

for (const rawLine of text) {
  const line = rawLine.trim();
  if (!line) continue;
  let m = line.match(/^(\d{4}) B\.S\.$/);
  if (m) { year = Number(m[1]); campus = null; continue; }
  m = line.match(/^Source:\s*(.+)$/);
  if (m && year && !YEAR_CITATION[year]) { YEAR_CITATION[year] = m[1].trim(); continue; }
  if (CAMPUS_MAP.has(line)) { campus = CAMPUS_MAP.get(line); continue; }
  if (!line.startsWith('- ') || !year || !campus) continue;
  if (year === 2083) continue; // 2083 section contains instructions, not data

  const colon = line.indexOf(':');
  const sourceProgram = line.slice(2, colon).trim();
  if (!PROGRAM_MAP.has(sourceProgram)) {
    flag('parse', 'error', `${year}|${campus}|${sourceProgram}`, `Unknown program label "${sourceProgram}"`);
    continue;
  }
  const body = line.slice(colon + 1).trim();
  // split into category segments at "R —" / "FF —"
  const segRe = /(^|[\s.;])(FF|R)\s+—\s+/g;
  const marks = [];
  let sm;
  while ((sm = segRe.exec(body))) marks.push({ cat: sm[2], start: sm.index + sm[1].length, bodyStart: segRe.lastIndex });
  if (!marks.length) {
    flag('parse', 'error', `${year}|${campus}|${sourceProgram}`, 'No R/FF segment found');
    continue;
  }
  marks.forEach((mk, i) => {
    let seg = body.slice(mk.bodyStart, i + 1 < marks.length ? marks[i + 1].start : body.length).trim();
    const cat = mk.cat === 'R' ? 'regular' : 'full_fee';
    const e = {
      year, campus, sourceProgram, program: PROGRAM_MAP.get(sourceProgram), category: cat,
      segmentText: seg, tokens: [], max: null, notes: [],
    };
    const mm = seg.match(MAX_RE);
    if (mm) {
      const hasF = /\(F/.test(mm[0]);
      e.max = {
        value: Number(mm[2]),
        femaleValue: mm[3] ? Number(mm[3]) : null,
        bareFMarker: hasF && !mm[3], // "maximum 2664 (F)" - ambiguous marker
        asPrinted: !!mm[4],
        columnReports: !!mm[1],
        originalText: mm[0].replace(/^[;.\s]+/, '').replace(/\.$/, '').trim(),
      };
      seg = seg.replace(MAX_RE, '').trim();
    }
    if (/followed by unreported rounds/i.test(seg)) {
      e.notes.push('Source text says later rounds were unreported ("followed by unreported rounds"); number of rounds unknown, no placeholder records created.');
      seg = seg.replace(/,?\s*followed by unreported rounds/i, '').trim();
    }
    seg = seg.replace(/[.;]\s*$/, '').trim();
    const toks = seg.split(',').map((t) => t.trim()).filter((t) => t.length);
    toks.forEach((t, idx) => {
      const clean = t.replace(/[.;]$/, '').trim();
      if (clean === '–' || clean === '-' || clean === '—') {
        e.tokens.push({ pos: idx + 1, value: null, female: null, original: clean });
        return;
      }
      const tm = clean.match(/^(\d+)(?:\s*\(F\s+(\d+)\))?$/);
      if (!tm) {
        flag('parse', 'error', `${year}|${campus}|${sourceProgram}|${cat}`, `Unparseable token "${t}"`);
        return;
      }
      e.tokens.push({ pos: idx + 1, value: Number(tm[1]), female: tm[2] ? Number(tm[2]) : null, original: clean });
    });
    entries.push(e);
  });
}

// ---------- reconcile Pulchowk 2082 against seed table ----------
const seedRows = fs.readFileSync(SEED, 'utf8').trim().split(/\r?\n/).slice(1).map((l) => {
  const c = parseCsvLine(l);
  return { program: c[0], category: c[1], lists: c.slice(2, 6).map((x) => (x === '' ? null : Number(x))), max: c[6] === '' ? null : Number(c[6]) };
});
const seedMatched = new Set();
for (const s of seedRows) {
  const e = entries.find((x) => x.year === 2082 && x.campus === 'Pulchowk Campus' && x.program === s.program && x.category === s.category);
  const key = `2082|Pulchowk Campus|${s.program}|${s.category}`;
  if (!e) { flag('seed_crosscheck', 'error', key, 'Seed row has no matching compilation entry'); continue; }
  seedMatched.add(e);
  const comp = e.tokens.map((t) => t.value);
  const seedVals = s.lists.slice();
  while (seedVals.length && seedVals[seedVals.length - 1] === null) seedVals.pop();
  const compTrim = comp.slice();
  while (compTrim.length && compTrim[compTrim.length - 1] === null) compTrim.pop();
  const same = JSON.stringify(seedVals) === JSON.stringify(compTrim);
  if (same) {
    e.seedAgrees = true;
    flag('seed_crosscheck', 'info', key, `Open-list figures agree with seed table: ${JSON.stringify(seedVals)}`);
  } else {
    const a = [...comp.filter((v) => v !== null)].sort((x, y) => x - y).join(',');
    const b = [...s.lists.filter((v) => v !== null)].sort((x, y) => x - y).join(',');
    if (a === b) {
      // Same numbers, different round positions: the compilation text dropped a dash. Seed keeps explicit blanks.
      e.positionCorrection = {
        reason: 'Round positions taken from the seed table, which keeps explicit blank rounds; the compilation text omitted the dash so values shifted to an earlier round.',
        originalPositions: e.tokens.map((t) => `list_${t.pos}`),
      };
      const pool = e.tokens.filter((t) => t.value !== null);
      const rebuilt = [];
      s.lists.forEach((v, i) => {
        if (v === null) rebuilt.push({ pos: i + 1, value: null, female: null, original: '–(seed)' });
        else {
          const tok = pool.shift();
          rebuilt.push({ pos: i + 1, value: v, female: tok?.female ?? null, original: tok?.original ?? String(v), originalPos: tok?.pos });
        }
      });
      while (rebuilt.length && rebuilt[rebuilt.length - 1].value === null) rebuilt.pop();
      e.tokens = rebuilt;
      flag('seed_crosscheck', 'warning', key,
        `Position conflict: compilation lists ${JSON.stringify(compTrim)} but seed table has ${JSON.stringify(s.lists)}. Corrected to seed positions (original positions preserved in notes).`);
    } else {
      flag('seed_crosscheck', 'error', key, `Value conflict: compilation ${JSON.stringify(compTrim)} vs seed ${JSON.stringify(s.lists)}. Compilation values kept; flagged for manual review.`);
      e.valueConflict = true;
    }
  }
  if (s.max !== null) {
    if (e.max && e.max.value === s.max) flag('seed_crosscheck', 'info', key, `Max rank ${s.max} agrees with seed table`);
    else flag('seed_crosscheck', 'warning', key, `Max rank mismatch: compilation ${e.max?.value ?? 'none'} vs seed ${s.max}`);
  }
}
for (const e of entries) {
  if (e.year === 2082 && e.campus === 'Pulchowk Campus' && !seedMatched.has(e)) {
    flag('seed_crosscheck', 'warning', `2082|Pulchowk Campus|${e.program}|${e.category}`, 'Compilation entry has no seed row to cross-check');
  }
}

// ---------- build records ----------
const records = [];
let seq = 0;
function pushRecord(e, phase, merit, rank, originalText, extra = {}) {
  seq++;
  const src = e.year === 2082 && e.campus === 'Pulchowk Campus' && e.seedAgrees !== undefined ? SOURCES.COMPILATION : SOURCES.COMPILATION;
  records.push({
    record_id: `R${String(seq).padStart(5, '0')}`,
    academic_year_bs: e.year,
    campus_name: e.campus,
    program_name: e.program,
    program_source_label: e.sourceProgram,
    admission_category: e.category,
    merit_category: merit,
    admission_phase: phase,
    published_cutoff_rank: rank,
    rank_status: rank === null ? 'not_reported_in_source' : 'reported',
    original_value_text: originalText,
    overall_entrance_rank: '',
    category_merit_rank: '',
    reported_seat_count: '',
    reported_vacancies: '',
    source_id: src.source_id,
    source_document_url: src.url,
    source_document_title: src.title,
    source_cited_in_compilation: YEAR_CITATION[e.year] || '',
    publication_date: '',
    verification_status: 'secondary_unverified',
    extraction_notes: '',
    flags: '',
    ...extra,
  });
  return records[records.length - 1];
}

for (const e of entries) {
  const key = `${e.year}|${e.campus}|${e.program}|${e.category}`;
  const addNote = (r, n) => { r.extraction_notes = r.extraction_notes ? `${r.extraction_notes} ${n}` : n; };
  const addFlag = (r, f) => { r.flags = r.flags ? `${r.flags};${f}` : f; };
  const entryNotes = e.notes.join(' ');
  for (const t of e.tokens) {
    const phase = `list_${t.pos}`;
    const open = pushRecord(e, phase, 'open', t.value, t.value === null ? t.original : String(t.value));
    if (entryNotes) addNote(open, entryNotes);
    if (e.positionCorrection) {
      addNote(open, `Position corrected: ${e.positionCorrection.reason}`);
      addFlag(open, 'position_corrected');
      if (t.originalPos) addNote(open, `Original position in compilation text: list_${t.originalPos}.`);
    }
    if (e.seedAgrees) addNote(open, 'Open figure agrees with Pulchowk 2082 seed table.');
    if (e.valueConflict) addFlag(open, 'seed_value_conflict');
    if (t.female !== null) {
      const f = pushRecord(e, phase, 'female_open', t.female, `(F ${t.female})`);
      addNote(f, 'Female Open quota cutoff reported in parentheses beside the open figure.');
      if (e.positionCorrection) { addFlag(f, 'position_corrected'); addNote(f, `Position corrected with its open figure: ${e.positionCorrection.reason}`); }
      if (t.value !== null && t.female < t.value) { addFlag(f, 'female_below_open'); flag('open_female_mix', 'review', key + '|' + phase, `Female Open cutoff ${t.female} is below Open cutoff ${t.value}`); }
    }
  }
  if (e.max) {
    const mx = e.max;
    const maxRecs = [];
    const openMaxText = mx.originalText;
    if (mx.bareFMarker) {
      const r = pushRecord(e, 'max_reported', 'female_open', mx.value, openMaxText);
      addNote(r, 'Source printed a bare "(F)" marker with no separate figure; interpreted as the Female Open maximum. Ambiguous - needs manual review.');
      addFlag(r, 'ambiguous_f_marker');
      maxRecs.push(r);
    } else {
      const r = pushRecord(e, 'max_reported', 'open', mx.value, openMaxText);
      addNote(r, 'Source-reported maximum rank column. Not confirmed as a final closing rank.');
      maxRecs.push(r);
      if (mx.femaleValue !== null) {
        const fr = pushRecord(e, 'max_reported', 'female_open', mx.femaleValue, `(F ${mx.femaleValue})`);
        addNote(fr, 'Female Open maximum reported in parentheses.');
        maxRecs.push(fr);
      }
    }
    for (const r of maxRecs) {
      if (mx.asPrinted) { addFlag(r, 'as_printed_in_source'); addNote(r, 'Source annotated this figure "as printed" (likely inconsistent with the list figures).'); }
      if (mx.columnReports) addFlag(r, 'column_reports');
      // max below listed ranks (same merit) => suspect
      const listed = records.filter((x) => x.academic_year_bs === e.year && x.campus_name === e.campus && x.program_name === e.program && x.admission_category === e.category && x.merit_category === r.merit_category && /^list_/.test(x.admission_phase) && x.published_cutoff_rank !== null);
      const worstListed = listed.length ? Math.max(...listed.map((x) => x.published_cutoff_rank)) : null;
      if (worstListed !== null && r.published_cutoff_rank < worstListed) {
        addFlag(r, 'max_below_listed_rank');
        flag('max_vs_lists', 'review', key + '|' + r.merit_category, `Reported maximum ${r.published_cutoff_rank} is below the worst listed rank ${worstListed}; not treated as a reliable maximum.`);
      }
      if (mx.asPrinted || (worstListed !== null && r.published_cutoff_rank < worstListed) || mx.bareFMarker) r.verification_status = 'secondary_suspect';
    }
  }
}

// ---------- validation ----------
const seen = new Map();
for (const r of records) {
  const k = [r.academic_year_bs, r.campus_name, r.program_name, r.admission_category, r.merit_category, r.admission_phase].join('|');
  if (seen.has(k)) flag('duplicate', 'error', k, `Duplicate record ${seen.get(k)} and ${r.record_id}`);
  else seen.set(k, r.record_id);
  if (r.published_cutoff_rank !== null && !(Number.isInteger(r.published_cutoff_rank) && r.published_cutoff_rank > 0)) flag('rank_integer', 'error', k, 'Rank is not a positive integer');
  if (!r.source_id) flag('source_ref', 'error', k, 'Missing source reference');
}
// rank reversals between lists (per year/campus/program/category/merit)
const groups = new Map();
for (const r of records) {
  if (!/^list_\d$/.test(r.admission_phase) || r.published_cutoff_rank === null) continue;
  const gk = [r.academic_year_bs, r.campus_name, r.program_name, r.admission_category, r.merit_category].join('|');
  if (!groups.has(gk)) groups.set(gk, []);
  groups.get(gk).push(r);
}
for (const [gk, rs] of groups) {
  rs.sort((a, b) => a.admission_phase.localeCompare(b.admission_phase));
  for (let i = 1; i < rs.length; i++) {
    if (rs[i].published_cutoff_rank < rs[i - 1].published_cutoff_rank) {
      const n = parseInt(rs[i].admission_phase.slice(5), 10);
      flag('rank_reversal', 'review', `${gk}|${rs[i].admission_phase}`, `${rs[i].admission_phase} (${rs[i].published_cutoff_rank}) is better than ${rs[i - 1].admission_phase} (${rs[i - 1].published_cutoff_rank}); kept as published (list ${n} may be a different round type). Manual review.`);
      rs[i].flags = rs[i].flags ? `${rs[i].flags};rank_reversal` : 'rank_reversal';
    }
  }
}
// missing phases: entries with no list_1
for (const e of entries) {
  const key = `${e.year}|${e.campus}|${e.program}|${e.category}`;
  const have = new Set(records.filter((r) => r.academic_year_bs === e.year && r.campus_name === e.campus && r.program_name === e.program && r.admission_category === e.category && r.merit_category === 'open' && /^list_/.test(r.admission_phase) && r.published_cutoff_rank !== null).map((r) => r.admission_phase));
  const missing = ['list_1', 'list_2', 'list_3', 'list_4'].filter((p) => !have.has(p));
  if (missing.length) flag('missing_phase', 'info', key, `No open-list figure for: ${missing.join(', ')} (unreported in source or not extracted)`);
}
// program presence across years
const progYears = new Map();
for (const r of records) {
  const k = `${r.campus_name}|${r.program_name}`;
  if (!progYears.has(k)) progYears.set(k, new Set());
  progYears.get(k).add(r.academic_year_bs);
}
for (const [k, ys] of progYears) {
  const missing = [2080, 2081, 2082].filter((y) => !ys.has(y));
  if (missing.length) flag('program_presence', 'review', k, `No records for year(s) ${missing.join(', ')}. Cannot tell from this source whether the program was not offered, was cancelled, or was simply not extracted.`);
}
flag('coverage', 'warning', '2083', 'No 2083 B.S. cutoff records. The cycle was in progress at research time; no lists were obtained.');
flag('coverage', 'warning', 'Chitwan Engineering Campus', 'Only Architecture appears in the source (2080: lists 1-3 each category; 2081: none; 2082: partial). Other Chitwan programs, if offered, are not covered.');
flag('coverage', 'warning', 'all', 'Seat counts, vacancies and publication dates are not in the source; fields are blank, not zero.');
flag('coverage', 'warning', 'all', 'It is not stated whether the figures are overall entrance ranks or category merit ranks; treated as published cutoff ranks and the overall_entrance_rank column is left blank.');
flag('coverage', 'warning', 'Source A/B', 'Scribd compilations could not be read by tooling; no direct cross-check of 2081 against Source B was possible.');

// ---------- write outputs ----------
const cols = ['record_id','academic_year_bs','campus_name','program_name','program_source_label','admission_category','merit_category','admission_phase','published_cutoff_rank','rank_status','original_value_text','overall_entrance_rank','category_merit_rank','reported_seat_count','reported_vacancies','source_id','source_document_url','source_document_title','source_cited_in_compilation','publication_date','verification_status','extraction_notes','flags'];
writeCsv(path.join(OUT, 'cutoff_records.csv'), records, cols);
writeCsv(path.join(OUT, 'source_documents.csv'), Object.values(SOURCES), ['source_id', 'title', 'url', 'kind', 'notes']);
writeCsv(path.join(OUT, 'verification_flags.csv'), flags, ['check', 'severity', 'record_key', 'message']);

// coverage report
const withRank = records.filter((r) => r.published_cutoff_rank !== null);
const byYearCampus = new Map();
for (const r of withRank) {
  const k = `${r.academic_year_bs}|${r.campus_name}`;
  if (!byYearCampus.has(k)) byYearCampus.set(k, { progs: new Set(), n: 0, lists: new Set() });
  const g = byYearCampus.get(k);
  g.progs.add(r.program_name); g.n++; g.lists.add(r.admission_phase);
}
let md = `# Data coverage report\n\nGenerated by scripts/extract.mjs on ${new Date().toISOString().slice(0, 10)}.\n\n`;
md += `**Status: PROVISIONAL.** All ${records.length} records come from one secondary compilation. None has been verified against an original admission list. 2083 B.S. is not covered.\n\n`;
md += `| Year | Campus | Programs | Records with a rank | Phases seen |\n|---|---|---:|---:|---|\n`;
for (const y of [2080, 2081, 2082, 2083]) {
  for (const c of CAMPUS_MAP.values()) {
    const g = byYearCampus.get(`${y}|${c}`);
    md += g ? `| ${y} | ${c} | ${g.progs.size} | ${g.n} | ${[...g.lists].sort().join(', ')} |\n` : `| ${y} | ${c} | 0 | 0 | none |\n`;
  }
}
md += `\n## Flag summary\n\n`;
const counts = {};
for (const f of flags) { const k = `${f.check} / ${f.severity}`; counts[k] = (counts[k] || 0) + 1; }
for (const [k, v] of Object.entries(counts).sort()) md += `- ${k}: ${v}\n`;
md += `\nSee verification_flags.csv for every flag.\n`;

md += `\n## Conflicts and corrections\n\n`;
for (const f of flags.filter((x) => x.check === 'seed_crosscheck' && x.severity !== 'info')) md += `- **${f.record_key}**: ${f.message}\n`;
md += `\nOriginal compilation text is preserved in the original_value_text and extraction_notes columns of cutoff_records.csv.\n`;

const suspect = records.filter((r) => r.verification_status === 'secondary_suspect');
md += `\n## Suspect figures (kept, but excluded from predictions)\n\n${suspect.length} records. Reasons: source annotated "as printed", reported maximum below a listed rank, or ambiguous (F) marker.\n\n`;
md += `| Year | Campus | Program | Seat type | Quota | Figure | Flags |\n|---|---|---|---|---|---:|---|\n`;
for (const r of suspect) md += `| ${r.academic_year_bs} | ${r.campus_name} | ${r.program_name} | ${r.admission_category} | ${r.merit_category} | ${r.published_cutoff_rank} | ${r.flags} |\n`;

md += `\n## Not verified\n\n- Every record (secondary source only; Scribd Sources A and B were not readable by tooling).\n- 2083 B.S.: no lists obtained.\n- Seat counts, vacancies, publication dates: not in source.\n- Chitwan Engineering Campus: Architecture only.\n- Reserved quotas other than Female Open: not in source.\n`;
fs.writeFileSync(path.join(OUT, 'coverage_report.md'), md);

console.log(`entries: ${entries.length}`);
console.log(`records: ${records.length} (with rank: ${withRank.length})`);
console.log(`flags: ${flags.length}`);
console.log(counts);
const errs = flags.filter((f) => f.severity === 'error');
if (errs.length) { console.error('ERRORS:'); errs.forEach((e) => console.error(e)); process.exitCode = 1; }
