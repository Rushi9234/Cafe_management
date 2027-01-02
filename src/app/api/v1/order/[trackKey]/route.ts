import { createHash } from 'node:crypto';
import { NextResponse, type NextRequest } from 'next/server';
import { AppError } from '@/lib/errors';
import { getOrderByTrackKey } from '@/server/orders';

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ trackKey: string }> }
) {
  try {
    const { trackKey } = await context.params;
    const order = await getOrderByTrackKey(trackKey);
    if (!order) {
      return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 });
    }

    const etag = `"${createHash('sha1')
      .update(`${order.status}:${order.updatedAt}:${order.paidAt ?? ''}`)
      .digest('hex')}"`;

    if (request.headers.get('if-none-match') === etag) {
      return new NextResponse(null, {
        status: 304,
        headers: { ETag: etag, 'Cache-Control': 'no-store' },
      });
    }

    return NextResponse.json(order, {
      status: 200,
      headers: {
        ETag: etag,
        'Cache-Control': 'no-store',
      },
    });
  } catch (err) {
    if (err instanceof AppError) {
      return NextResponse.json({ error: err.code }, { status: err.status });
    }
    return NextResponse.json({ error: 'UNKNOWN' }, { status: 500 });
  }
}
