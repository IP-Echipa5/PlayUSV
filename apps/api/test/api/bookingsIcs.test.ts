import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { app } from '../../src/app';
import { dbDate } from '../../src/lib/time';
import { bearer, createFacility, createUser, inDays, prisma, resetDb } from '../helpers';

beforeEach(resetDb);

async function setup() {
  const pool = await createFacility();
  const unitId = pool.units[0].id;
  const student = await createUser('STUDENT');
  const other = await createUser('STUDENT');
  const mk = (userId: string, days: number, startTime: number, extra: object = {}) =>
    prisma.booking.create({
      data: {
        userId,
        unitId,
        date: dbDate(inDays(days)),
        startTime,
        endTime: startTime + 60,
        ...extra,
      },
    });
  const upcoming = await mk(student.id, 1, 1080);
  await mk(student.id, 2, 1140, { status: 'CANCELLED', cancelledBy: 'USER' });
  await mk(student.id, -1, 1080);
  const foreign = await mk(other.id, 1, 1200);
  return { student, other, upcoming, foreign };
}

describe('GET /bookings/me/ics', () => {
  it('downloads only upcoming active bookings as text/calendar', async () => {
    const { student, upcoming } = await setup();
    const res = await request(app)
      .get('/api/bookings/me/ics')
      .set('Authorization', bearer(student));
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/^text\/calendar/);
    expect(res.headers['content-disposition']).toContain('rezervari-playusv.ics');
    const events = res.text.match(/BEGIN:VEVENT/g) ?? [];
    expect(events).toHaveLength(1);
    expect(res.text).toContain(`UID:${upcoming.id}@playusv`);
  });

  it('needs a token', async () => {
    expect((await request(app).get('/api/bookings/me/ics')).status).toBe(401);
  });
});

describe('GET /bookings/:id/ics', () => {
  it('works for the owner and for admins, not for other users', async () => {
    const { student, other, upcoming } = await setup();
    const url = `/api/bookings/${upcoming.id}/ics`;
    const own = await request(app).get(url).set('Authorization', bearer(student));
    expect(own.status).toBe(200);
    expect(own.text).toContain('SUMMARY:Bazin de înot');

    const admin = await createUser('ADMIN');
    expect((await request(app).get(url).set('Authorization', bearer(admin))).status).toBe(200);
    expect((await request(app).get(url).set('Authorization', bearer(other))).status).toBe(403);
  });

  it('returns 404 for an unknown booking', async () => {
    const student = await createUser('STUDENT');
    const res = await request(app)
      .get('/api/bookings/00000000-0000-4000-8000-000000000000/ics')
      .set('Authorization', bearer(student));
    expect(res.status).toBe(404);
  });
});
