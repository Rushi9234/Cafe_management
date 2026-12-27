import { NextResponse, type NextRequest } from 'next/server';
import writeXlsxFile from 'write-excel-file/node';
import { z } from 'zod';
import { todayIstDate } from '@/lib/dates';
import { AppError } from '@/lib/errors';
import { buildSalesWorkbookData } from '@/lib/sales-export';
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
    const sheets = buildSalesWorkbookData(report);
    const buf = await writeXlsxFile(
      sheets as unknown as Parameters<typeof writeXlsxFile>[0]
    ).toBuffer();

    return new NextResponse(new Uint8Array(buf), {
      status: 200,
      headers: {
        'Content-Type':
          'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename="${cafe}-sales-${from}-to-${to}.xlsx"`,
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
