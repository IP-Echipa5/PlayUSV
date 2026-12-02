import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { app } from '../../src/app';
import { dbDate } from '../../src/lib/time';
import { bearer, createFacility, createUser, inDays, prisma, resetDb } from '../helpers';

beforeEach(resetDb);

const get = (token: string, query = '') =>
  request(app).get(`/api/stats/occupancy${query}`).set('Authorization', token);

async function book(
  userId: string,
  unitId: string,
  date: string,
  startTime: number,
  endTime: number,
  extra: object = {},
) {
  await prisma.booking.create({
    data: { userId, unitId, date: dbDate(date), startTime, endTime, ...extra },
  });
}

describe('GET /stats/occupancy', () => {
  it('computes occupancy, roles and busiest hour per facility', async () => {
    const admin = await createUser('ADMIN');
    const student = await createUser('STUDENT');
    const teacher = await createUser('TEACHER');
    const pool = await createFacility(); // 08:00–22:00, 10 locuri, 1 teren
    const courts = await createFacility({ name: 'Baschet', capacityPerSlot: 1 }, ['T1', 'T2']);
    const day = inDays(1);

    await book(student.id, pool.units[0].id, day, 1080, 1140); // 18:00–19:00
    await book(teacher.id, pool.units[0].id, day, 1050, 1110); // 17:30–18:30
    await book(student.id, pool.units[0].id, day, 1200, 1260, {
      status: 'CANCELLED',
      cancelledBy: 'MAINTENANCE',
    });
    await book(student.id, courts.units[1].id, day, 1140, 1200); // 19:00–20:00
    await book(student.id, pool.units[0].id, inDays(5), 1080, 1110); // in afara intervalului

    const res = await get(bearer(admin), `?from=${day}&to=${day}`);
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ from: day, to: day, days: 1 });

    const p = res.body.facilities.find((f: { facilityId: string }) => f.facilityId === pool.id);
    expect(p).toMatchObject({
      bookings: 2,
      cancelled: 1,
      cancelledByMaintenance: 1,
      bookedMinutes: 120,
      capacityMinutes: 8400,
      occupancy: 0.014,
      minutesByRole: { STUDENT: 60, TEACHER: 60, ADMIN: 0 },
      busiestHour: '18:00', // 18:00–18:30 doi oameni + 18:30–19:00 unul = 90 min
    });

    const c = res.body.facilities.find((f: { facilityId: string }) => f.facilityId === courts.id);
    expect(c).toMatchObject({ bookedMinutes: 60, capacityMinutes: 1680, occupancy: 0.036 });

    expect(res.body.total).toMatchObject({
      bookings: 3,
      cancelled: 1,
      bookedMinutes: 180,
      capacityMinutes: 10080,
    });
  });

  it('defaults to the last 7 days and reports no busiest hour when empty', async () => {
    const admin = await createUser('ADMIN');
    await createFacility();
    const res = await get(bearer(admin));
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ from: inDays(-6), to: inDays(0), days: 7 });
    expect(res.body.facilities[0]).toMatchObject({ bookings: 0, occupancy: 0, busiestHour: null });
  });

  it('rejects reversed or too long ranges', async () => {
    const admin = await createUser('ADMIN');
    const reversed = await get(bearer(admin), `?from=${inDays(2)}&to=${inDays(1)}`);
    expect(reversed.status).toBe(400);
    const long = await get(bearer(admin), `?from=${inDays(-100)}&to=${inDays(0)}`);
    expect(long.status).toBe(400);
    expect(long.body.code).toBe('VALIDATION_ERROR');
  });

  it('is only for admins', async () => {
    const student = await createUser('STUDENT');
    expect((await get(bearer(student))).status).toBe(403);
    expect((await request(app).get('/api/stats/occupancy')).status).toBe(401);
  });
});
