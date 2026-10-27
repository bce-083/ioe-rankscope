import fs from 'node:fs';
import path from 'node:path';
import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

const FILES: Record<string, string> = {
  cutoffs: 'cutoff_records.csv',
  sources: 'source_documents.csv',
  flags: 'verification_flags.csv',
  coverage: 'coverage_report.md',
};

export async function GET(_req: Request, ctx: { params: Promise<{ name: string }> }) {
  const { name } = await ctx.params;
  const file = FILES[name];
  if (!file) return NextResponse.json({ error: 'Unknown export' }, { status: 404 });
  const full = path.join(process.cwd(), 'data', file);
  if (!fs.existsSync(full)) return NextResponse.json({ error: 'File not built yet' }, { status: 404 });
  return new NextResponse(fs.readFileSync(full), {
    headers: {
      'Content-Type': file.endsWith('.csv') ? 'text/csv; charset=utf-8' : 'text/markdown; charset=utf-8',
      'Content-Disposition': `attachment; filename="${file}"`,
    },
  });
}
