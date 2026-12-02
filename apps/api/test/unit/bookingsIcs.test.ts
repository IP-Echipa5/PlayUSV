import { describe, expect, it } from 'vitest';
import { escapeText, fold, toIcs } from '../../src/bookings/bookings.ics';

const booking = {
  id: 'b1',
  facilityName: 'Teren de baschet',
  unitName: 'Terenul 1',
  date: '2026-12-03',
  startTime: '18:00',
  endTime: '19:00',
  status: 'ACTIVE',
};
const stamp = new Date('2026-12-02T10:00:00Z');

describe('toIcs', () => {
  it('writes one VEVENT per booking with UTC times and CRLF lines', () => {
    const ics = toIcs([booking], stamp);
    expect(ics.startsWith('BEGIN:VCALENDAR\r\nVERSION:2.0\r\n')).toBe(true);
    expect(ics.endsWith('END:VCALENDAR\r\n')).toBe(true);
    expect(ics).not.toMatch(/[^\r]\n/);
    // decembrie: bucuresti e UTC+2
    expect(ics).toContain('DTSTART:20261203T160000Z');
    expect(ics).toContain('DTEND:20261203T170000Z');
    expect(ics).toContain('DTSTAMP:20261202T100000Z');
    expect(ics).toContain('UID:b1@playusv');
    expect(ics).toContain('SUMMARY:Teren de baschet · Terenul 1');
    expect(ics).toContain('STATUS:CONFIRMED');
  });

  it('uses summer time and midnight end correctly', () => {
    const ics = toIcs([{ ...booking, date: '2027-07-01', startTime: '23:30', endTime: '00:00' }]);
    expect(ics).toContain('DTSTART:20270701T203000Z'); // UTC+3 vara
    expect(ics).toContain('DTEND:20270701T210000Z');
  });

  it('keeps only the facility name when the unit has the same name and marks cancellations', () => {
    const ics = toIcs([{ ...booking, unitName: 'Teren de baschet', status: 'CANCELLED' }]);
    expect(ics).toContain('SUMMARY:Teren de baschet\r\n');
    expect(ics).toContain('STATUS:CANCELLED');
  });

  it('returns an empty calendar for no bookings', () => {
    expect(toIcs([])).not.toContain('VEVENT');
  });
});

describe('escapeText / fold', () => {
  it('escapes backslash, semicolon, comma and newlines', () => {
    expect(escapeText('a\\b;c,d\ne')).toBe('a\\\\b\\;c\\,d\\ne');
  });

  it('folds lines over 75 bytes without splitting multi-byte characters', () => {
    const line = 'DESCRIPTION:' + 'ă'.repeat(60); // 12 + 120 octeti
    const folded = fold(line);
    const parts = folded.split('\r\n');
    expect(parts.length).toBeGreaterThan(1);
    for (const p of parts) expect(Buffer.byteLength(p)).toBeLessThanOrEqual(75);
    expect(parts.slice(1).every((p) => p.startsWith(' '))).toBe(true);
    expect(parts.map((p, i) => (i ? p.slice(1) : p)).join('')).toBe(line);
  });
});
