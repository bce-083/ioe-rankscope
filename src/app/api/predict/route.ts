import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getAllRows, getCampuses, getPrograms } from '@/lib/db';
import { predictAll } from '@/lib/predict';

export const dynamic = 'force-dynamic';

const Body = z.object({
  rank: z.number().int().min(1, 'Rank must be at least 1').max(20000, 'Rank looks too large'),
  categories: z.array(z.enum(['regular', 'full_fee'])).min(1).max(2).default(['regular', 'full_fee']),
  campuses: z.array(z.string().max(80)).max(10).default([]),
  programs: z.array(z.string().max(120)).max(20).default([]),
  femaleQuota: z.boolean().default(false),
});

export async function POST(req: Request) {
  let json: unknown;
  try {
    json = await req.json();
  } catch {
    return NextResponse.json({ error: 'Request body must be JSON' }, { status: 400 });
  }
  const parsed = Body.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid input', issues: parsed.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })) }, { status: 400 });
  }
  const { rank, categories, campuses, programs, femaleQuota } = parsed.data;

  const knownCampuses = new Set(getCampuses().map((c) => c.name));
  const knownPrograms = new Set(getPrograms());
  const badCampus = campuses.find((c) => !knownCampuses.has(c));
  const badProgram = programs.find((p) => !knownPrograms.has(p));
  if (badCampus || badProgram) {
    return NextResponse.json({ error: `Unknown ${badCampus ? 'campus' : 'program'}: ${badCampus ?? badProgram}` }, { status: 400 });
  }

  const predictions = predictAll(getAllRows(), rank, { campuses, programs, categories }, femaleQuota);
  return NextResponse.json({ rank, count: predictions.length, predictions });
}
