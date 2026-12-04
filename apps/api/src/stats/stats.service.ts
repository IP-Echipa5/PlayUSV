import type { Role } from '@prisma/client';
import * as facilitiesRepo from '../facilities/facilities.repository';
import { validation } from '../lib/errors';
import { SLOT, addDays, daysBetween, nowLocal, toHHMM } from '../lib/time';
import * as statsRepo from './stats.repository';

export const MAX_RANGE_DAYS = 92;

type Booking = Awaited<ReturnType<typeof statsRepo.bookingsBetween>>[number];

/** Minute-persoana rezervate pe fiecare ora a zilei (0–23), impartite pe intervale de 30 min. */
function minutesByHour(bookings: Booking[]) {
  const hours = new Array<number>(24).fill(0);
  for (const b of bookings) {
    for (let t = b.startTime; t < b.endTime; t += SLOT) hours[Math.floor(t / 60) % 24] += SLOT;
  }
  return hours;
}

const round = (x: number, digits = 3) => Math.round(x * 10 ** digits) / 10 ** digits;

/**
 * Grad de ocupare pe baza intre doua zile (inclusiv): minute-persoana rezervate fata de
 * capacitatea teoretica (program × locuri pe interval × terenuri × zile).
 * Mentenanta nu se scade din capacitate; rezervarile anulate se numara separat.
 */
export async function occupancy(input: { from?: string; to?: string }) {
  const to = input.to ?? nowLocal().date;
  const from = input.from ?? addDays(to, -6);
  const days = daysBetween(from, to) + 1;
  if (days < 1) throw validation('Data de început trebuie să fie înainte de data de sfârșit.');
  if (days > MAX_RANGE_DAYS) {
    throw validation(`Intervalul poate avea cel mult ${MAX_RANGE_DAYS} de zile.`);
  }

  const [facilities, bookings] = await Promise.all([
    facilitiesRepo.list(),
    statsRepo.bookingsBetween(from, to),
  ]);

  const result = facilities.map((f) => {
    const mine = bookings.filter((b) => b.unit.facilityId === f.id);
    const active = mine.filter((b) => b.status !== 'CANCELLED');
    const cancelled = mine.filter((b) => b.status === 'CANCELLED');
    const bookedMinutes = active.reduce((sum, b) => sum + b.endTime - b.startTime, 0);
    const capacityMinutes =
      days * (f.closeTime - f.openTime) * f.capacityPerSlot * Math.max(1, f.units.length);

    const byRole: Record<Role, number> = { STUDENT: 0, TEACHER: 0, ADMIN: 0 };
    for (const b of active) byRole[b.user.role] += b.endTime - b.startTime;

    const hours = minutesByHour(active);
    const peak = Math.max(...hours);

    return {
      facilityId: f.id,
      facilityName: f.name,
      type: f.type,
      bookings: active.length,
      cancelled: cancelled.length,
      cancelledByMaintenance: cancelled.filter((b) => b.cancelledBy === 'MAINTENANCE').length,
      bookedMinutes,
      capacityMinutes,
      occupancy: capacityMinutes ? round(bookedMinutes / capacityMinutes) : 0,
      minutesByRole: byRole,
      busiestHour: peak > 0 ? toHHMM(hours.indexOf(peak) * 60) : null,
    };
  });

  const booked = result.reduce((s, r) => s + r.bookedMinutes, 0);
  const capacity = result.reduce((s, r) => s + r.capacityMinutes, 0);
  return {
    from,
    to,
    days,
    total: {
      bookings: result.reduce((s, r) => s + r.bookings, 0),
      cancelled: result.reduce((s, r) => s + r.cancelled, 0),
      bookedMinutes: booked,
      capacityMinutes: capacity,
      occupancy: capacity ? round(booked / capacity) : 0,
    },
    facilities: result,
  };
}
