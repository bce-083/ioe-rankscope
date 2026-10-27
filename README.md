# IOE RankScope

*Know Your Rank. Explore Your Future.*

Historical cutoff explorer and rank-based prediction for IOE (Tribhuvan University) B.E./B.Arch admission at the five constituent campuses. Next.js + TypeScript + Tailwind, SQLite, Recharts, Vitest. The prediction engine is deterministic and needs no paid API or AI service.

## Data status (read this first)

- All 940 ranked records come from **one secondary compilation** and are labelled *Provisional*. None has been checked against an original IOE admission list.
- Years with data: 2080, 2081, 2082 B.S. **2083 B.S. is not included.**
- Chitwan Engineering Campus has Architecture only. Reserved quotas other than Female Open, seat counts and vacancies are not in the data.
- The two Scribd compilations (Sources A and B) could not be read by the tooling, so their contents were not extracted directly.
- See `data/coverage_report.md` and `data/verification_flags.csv` for exactly what was checked and what conflicts were found.

## Run locally on Windows

Requirements: [Node.js 20 or newer](https://nodejs.org/) (LTS recommended).

```powershell
cd ioe-rankscope
npm install
npm run setup     # rebuilds the CSVs from data/raw and creates data/rankscope.db
npm run dev       # http://localhost:3000
```

Other commands:

```powershell
npm test          # engine + data validation tests
npm run typecheck
npm run build
npm start         # production server (after npm run build)
```

If `npm install` fails building `better-sqlite3`, install the "Desktop development with C++" workload from Visual Studio Build Tools, or use a Node LTS release that has a prebuilt binary.

## Project layout

| Path | Purpose |
|---|---|
| `data/raw/compilation_2080_2083.txt` | Source text exactly as supplied |
| `data/raw/pulchowk_2082_seed.csv` | Seed table used to cross-check Pulchowk 2082 |
| `scripts/extract.mjs` | Parses the source into CSVs and runs validation checks |
| `data/cutoff_records.csv` | Extracted records (one row per quota per list) |
| `data/source_documents.csv` | Source register |
| `data/verification_flags.csv`, `data/coverage_report.md` | Verification output |
| `scripts/import-data.ts`, `src/lib/importer.ts` | Idempotent SQLite import (`--reset` for a fresh database) |
| `src/lib/predict.ts` | Prediction engine |
| `src/app/` | Pages: home, predict, explore, data, methodology; `/api/predict`, `/api/export/[name]` |
| `tests/` | Engine tests and dataset/import validation tests |

## Adding verified data

1. Add rows to `data/cutoff_records.csv` (or extend `scripts/extract.mjs`) with `verification_status` of `official` or `archived_official`, a real `source_document_url`, and a matching entry in `data/source_documents.csv` with `kind` of `official`.
2. Run `npm run db:reset`, then `npm test`.
3. The home-page "Official lists verified" counter and the "Provisional" labels update automatically from the database.

Note: `npm run extract` regenerates the CSVs from `data/raw` and will overwrite manual edits to them; if you add official rows by hand, stop using `npm run extract` or move those rows into a separate importer.

## Deploy online

The app reads a SQLite file at runtime, so choose a host that runs Node and has the database file available.

**Vercel (simplest):**
1. Push the project to GitHub (CSV files in `data/` are committed; `rankscope.db` is git-ignored).
2. Import the repository in Vercel.
3. Set the build command to `npm run setup && npm run build`. The database is built during deployment from the committed CSVs and bundled with the server functions.
4. Deploy. The database is read-only at runtime, which is all the site needs.

**Any Node host (Render, Railway, a VPS):** run `npm install && npm run setup && npm run build`, then `npm start` (set `PORT`). To keep the database elsewhere, set `RANKSCOPE_DB=/path/to/rankscope.db`.

For a large production data set you may prefer PostgreSQL; the schema in `src/lib/schema.ts` is plain SQL and the queries in `src/lib/db.ts` are the only code that touches the database.
