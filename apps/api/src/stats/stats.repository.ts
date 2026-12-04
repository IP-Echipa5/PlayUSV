import { prisma } from '../lib/prisma';
import { dbDate } from '../lib/time';

/** Toate rezervarile dintr-un interval de zile (si anulate), cu baza si rolul utilizatorului. */
export const bookingsBetween = (from: string, to: string) =>
  prisma.booking.findMany({
    where: { date: { gte: dbDate(from), lte: dbDate(to) } },
    select: {
      startTime: true,
      endTime: true,
      status: true,
      cancelledBy: true,
      user: { select: { role: true } },
      unit: { select: { facilityId: true } },
    },
  });
