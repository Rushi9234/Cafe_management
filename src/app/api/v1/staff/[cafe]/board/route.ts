import { createHash } from 'node:crypto';
import { NextResponse, type NextRequest } from 'next/server';
import { AppError } from '@/lib/errors';
import { getKitchenBoard } from '@/server/staff-ops';

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ cafe: string }> }
) {
  try {
    const { cafe } = await context.params;
    const orders = await getKitchenBoard(cafe);
    const fingerprint = orders
      .map((o) => `${o.id}:${o.status}:${o.updatedAt}:${o.paidAt ?? ''}`)
      .join('|');
    const etag = `"${createHash('sha1').update(fingerprint).digest('hex')}"`;

    if (request.headers.get('if-none-match') === etag) {
      return new NextResponse(null, {
        status: 304,
        headers: { ETag: etag, 'Cache-Control': 'no-store' },
      });
    }

    return NextResponse.json(
      { orders },
      { status: 200, headers: { ETag: etag, 'Cache-Control': 'no-store' } }
    );
  } catch (err) {
    if (err instanceof AppError) {
      return NextResponse.json({ error: err.code }, { status: err.status });
    }
    return NextResponse.json({ error: 'UNKNOWN' }, { status: 500 });
  }
}
