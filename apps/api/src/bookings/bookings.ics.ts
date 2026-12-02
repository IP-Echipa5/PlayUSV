import { toEndMinutes, toInstant, toMinutes } from '../lib/time';

/** Ce trebuie pt un eveniment; vine din toBookingDto. */
export type IcsBooking = {
  id: string;
  facilityName: string;
  unitName: string;
  date: string;
  startTime: string;
  endTime: string;
  status: string;
};

const LOCATION = 'Universitatea Ștefan cel Mare din Suceava';

// 20261203T160000Z
const utc = (d: Date) =>
  d
    .toISOString()
    .replace(/[-:]/g, '')
    .replace(/\.\d{3}/, '');

/** RFC 5545 §3.3.11: \ ; , si newline se scapa. */
export const escapeText = (s: string) =>
  s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');

/** RFC 5545 §3.1: linii de max 75 de octeti, continuarea incepe cu un spatiu. */
export function fold(line: string): string {
  const out: string[] = [];
  let current = '';
  let bytes = 0;
  for (const ch of line) {
    const size = Buffer.byteLength(ch);
    if (bytes + size > (out.length ? 74 : 75)) {
      out.push(current);
      current = '';
      bytes = 0;
    }
    current += ch;
    bytes += size;
  }
  out.push(current);
  return out.join('\r\n ');
}

function event(b: IcsBooking, stamp: Date) {
  const start = toInstant(b.date, toMinutes(b.startTime));
  const end = toInstant(b.date, toEndMinutes(b.endTime));
  const summary =
    b.unitName && b.unitName !== b.facilityName
      ? `${b.facilityName} · ${b.unitName}`
      : b.facilityName;
  return [
    'BEGIN:VEVENT',
    `UID:${b.id}@playusv`,
    `DTSTAMP:${utc(stamp)}`,
    `DTSTART:${utc(start)}`,
    `DTEND:${utc(end)}`,
    `SUMMARY:${escapeText(summary)}`,
    `LOCATION:${escapeText(LOCATION)}`,
    `DESCRIPTION:${escapeText(`Rezervare PlayUSV, ${b.startTime}–${b.endTime}`)}`,
    `STATUS:${b.status === 'CANCELLED' ? 'CANCELLED' : 'CONFIRMED'}`,
    'END:VEVENT',
  ];
}

/** Un calendar iCalendar cu cate un eveniment pe rezervare (orele in UTC). */
export function toIcs(bookings: IcsBooking[], stamp = new Date()) {
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Echipa 5//PlayUSV//RO',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'X-WR-CALNAME:Rezervări PlayUSV',
    ...bookings.flatMap((b) => event(b, stamp)),
    'END:VCALENDAR',
  ];
  return lines.map(fold).join('\r\n') + '\r\n';
}
