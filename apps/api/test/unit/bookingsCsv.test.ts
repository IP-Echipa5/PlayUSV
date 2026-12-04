import { describe, expect, it } from 'vitest';
import { cell, toCsv } from '../../src/bookings/bookings.csv';

describe('cell', () => {
  it('quotes values with separator, quotes or newlines', () => {
    expect(cell('Bazin de înot')).toBe('Bazin de înot');
    expect(cell('a;b')).toBe('"a;b"');
    expect(cell('zis "ok"')).toBe('"zis ""ok"""');
    expect(cell('a\nb')).toBe('"a\nb"');
    expect(cell(null)).toBe('');
  });

  it('neutralises formulas (CSV injection)', () => {
    expect(cell('=HYPERLINK("http://x","click")')).toBe('"\'=HYPERLINK(""http://x"",""click"")"');
    expect(cell('+40 721')).toBe("'+40 721");
    expect(cell('-1')).toBe("'-1");
    expect(cell('@SUM(A1)')).toBe("'@SUM(A1)");
  });
});

describe('toCsv', () => {
  it('writes BOM, header and one ; separated row per booking', () => {
    const csv = toCsv([
      {
        id: 'b1',
        user: { id: 'u1', name: 'Ana Popescu' },
        facilityId: 'f1',
        facilityName: 'Bazin de înot',
        unitId: 'un1',
        unitName: 'Bazinul',
        date: '2026-12-03',
        startTime: '18:00',
        endTime: '19:00',
        status: 'CANCELLED',
        cancelledBy: 'MAINTENANCE',
        createdAt: '2026-12-01T10:00:00.000Z',
      },
    ]);
    expect(csv.startsWith('\uFEFFid;data;inceput;')).toBe(true);
    const lines = csv.slice(1).trimEnd().split('\r\n');
    expect(lines).toHaveLength(2);
    expect(lines[1]).toBe(
      'b1;2026-12-03;18:00;19:00;Bazin de înot;Bazinul;Ana Popescu;anulata;mentenanta;2026-12-01T10:00:00.000Z',
    );
  });
});
