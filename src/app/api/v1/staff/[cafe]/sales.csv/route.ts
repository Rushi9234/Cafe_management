import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { toCsv } from '@/lib/csv';
import { todayIstDate } from '@/lib/dates';
import { AppError } from '@/lib/errors';
import { getOwnerSalesReport, shiftIstDate } from '@/server/reports';

const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ cafe: string }> }
) {
  try {
    const { cafe } = await context.params;
    const sp = request.nextUrl.searchParams;
    const today = todayIstDate();
    const from = dateSchema.safeParse(sp.get('from')).success
      ? sp.get('from')!
      : shiftIstDate(today, -6);
    const to = dateSchema.safeParse(sp.get('to')).success
      ? sp.get('to')!
      : today;

    const report = await getOwnerSalesReport(cafe, from, to);

    const rows: Array<Array<string | number>> = [];
    for (const d of report.byDay) {
      rows.push(['By day', d.day, d.orders, (d.totalPaise / 100).toFixed(2)]);
    }
    for (const i of report.byItem) {
      rows.push(['By item', i.name, i.qty, (i.totalPaise / 100).toFixed(2)]);
    }
    for (const c of report.byCategory) {
      rows.push(['By category', c.category, c.qty, (c.totalPaise / 100).toFixed(2)]);
    }
    for (const m of report.byMode) {
      rows.push(['By mode', m.mode, m.orders, (m.totalPaise / 100).toFixed(2)]);
    }
    for (const p of report.byPay) {
      rows.push(['By pay', p.pay, p.orders, (p.totalPaise / 100).toFixed(2)]);
    }
    for (const x of report.cancellations) {
      rows.push([
        'Cancelled',
        `${x.reason} (${x.staffName})`,
        x.orders,
        (x.totalPaise / 100).toFixed(2),
      ]);
    }

    const csv = toCsv(['Section', 'Label', 'Count', 'Total INR'], rows);
    return new NextResponse(csv, {
      status: 200,
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="${cafe}-sales-${from}-to-${to}.csv"`,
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
