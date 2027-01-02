import { timingSafeEqual } from 'node:crypto';
import { NextResponse, type NextRequest } from 'next/server';
import { AppError } from '@/lib/errors';
import { getSupabaseAdmin } from '@/server/db';
import { getFullEnv } from '@/server/env';

export async function GET(request: NextRequest) {
  try {
    const env = getFullEnv();
    const auth = request.headers.get('authorization') ?? '';
    const expected = `Bearer ${env.CRON_SECRET}`;

    const a = Buffer.from(auth, 'utf8');
    const b = Buffer.from(expected, 'utf8');
    if (a.length !== b.length || !timingSafeEqual(a, b)) {
      return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 });
    }

    const admin = getSupabaseAdmin();
    const { data, error } = await admin.rpc('forget_guests', { p_days: 90 });
    if (error) {
      return NextResponse.json({ error: 'UNKNOWN' }, { status: 500 });
    }

    return NextResponse.json({ ok: true, scrubbed: Number(data ?? 0) });
  } catch (err) {
    if (err instanceof AppError) {
      return NextResponse.json({ error: err.code }, { status: err.status });
    }
    return NextResponse.json({ error: 'UNKNOWN' }, { status: 500 });
  }
}
