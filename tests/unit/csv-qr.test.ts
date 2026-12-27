import { describe, expect, it } from 'vitest';
import { csvCell, toCsv } from '@/lib/csv';
import { signTableToken, verifyTableToken } from '@/server/table-sig';

describe('CSV formula protection and signed table QR tokens', () => {
  it('prefixes dangerous spreadsheet formula characters with an apostrophe', () => {
    expect(csvCell('=CMD("calc")')).toBe('"\'=CMD(""calc"")"');
    expect(csvCell('+1+1')).toBe('"\'+1+1"');
    expect(csvCell('-100')).toBe('"\'-100"');
    expect(csvCell('@SUM(A1)')).toBe('"\'@SUM(A1)"');
    expect(csvCell('Margherita')).toBe('"Margherita"');

    const csv = toCsv(['Item', 'Total'], [['=1+1', 99]]);
    expect(csv).toContain('"\'=1+1","99"');
  });

  it('signs and verifies table QR links and invalidates old tokens when secret rotates', () => {
    const secret1 = 'secret_one_123456';
    const secret2 = 'secret_two_654321';
    const sig = signTableToken('bombay', 4, secret1);

    expect(verifyTableToken('bombay', 4, secret1, sig)).toBe(true);
    expect(verifyTableToken('bombay', 5, secret1, sig)).toBe(false);
    expect(verifyTableToken('mauli', 4, secret1, sig)).toBe(false);
    expect(verifyTableToken('bombay', 4, secret2, sig)).toBe(false);
    expect(verifyTableToken('bombay', 4, secret1, 'bad')).toBe(false);
  });
});
