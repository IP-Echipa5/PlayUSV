import type { toBookingDto } from './bookings.service';

type Row = ReturnType<typeof toBookingDto>;

const STATUS: Record<string, string> = {
  ACTIVE: 'activa',
  COMPLETED: 'finalizata',
  CANCELLED: 'anulata',
};
const CANCELLED_BY: Record<string, string> = {
  USER: 'utilizator',
  ADMIN: 'administrator',
  MAINTENANCE: 'mentenanta',
};

/**
 * O celula CSV: intre ghilimele daca are separator, ghilimele sau rand nou.
 * Valorile care incep cu = + - @ (tab, CR) primesc un ' in fata, ca Excel sa nu le ruleze
 * ca formule (CSV injection: numele vine din contul Google, nu il controlam noi).
 */
export function cell(value: string | number | null | undefined): string {
  let s = value === null || value === undefined ? '' : String(value);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[;"\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

const HEADER = [
  'id',
  'data',
  'inceput',
  'sfarsit',
  'baza',
  'teren',
  'utilizator',
  'status',
  'anulata_de',
  'creata_la',
];

/**
 * Separator ; si BOM UTF-8: asa deschide Excel-ul in romana fisierul direct, cu diacritice,
 * fiecare camp in coloana lui.
 */
export function toCsv(rows: Row[]): string {
  const lines = rows.map((b) =>
    [
      b.id,
      b.date,
      b.startTime,
      b.endTime,
      b.facilityName,
      b.unitName,
      b.user.name,
      STATUS[b.status] ?? b.status,
      b.cancelledBy ? CANCELLED_BY[b.cancelledBy] : '',
      b.createdAt,
    ]
      .map(cell)
      .join(';'),
  );
  return '\uFEFF' + [HEADER.join(';'), ...lines].join('\r\n') + '\r\n';
}
