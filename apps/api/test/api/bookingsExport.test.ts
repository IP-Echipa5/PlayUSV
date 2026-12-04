import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { app } from '../../src/app';
import { dbDate } from '../../src/lib/time';
import { bearer, createFacility, createUser, inDays, prisma, resetDb } from '../helpers';

beforeEach(resetDb);

async function setup() {
  const admin = await createUser('ADMIN');
  const student = await createUser('STUDENT', { name: '=cmd|calc' });
  const pool = await createFacility();
  for (const days of [1, 2, 5]) {
    await prisma.booking.create({
      data: {
        userId: student.id,
        unitId: pool.units[0].id,
        date: dbDate(inDays(days)),
        startTime: 1080,
        endTime: 1140,
      },
    });
  }
  return { admin, student };
}

const rows = (text: string) =>
  text
    .replace(/^\uFEFF/, '')
    .trimEnd()
    .split('\r\n')
    .slice(1);

describe('GET /bookings/export.csv', () => {
  it('exports bookings as csv for excel, with formulas neutralised', async () => {
    const { admin } = await setup();
    const res = await request(app)
      .get('/api/bookings/export.csv')
      .set('Authorization', bearer(admin));
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/^text\/csv/);
    expect(res.headers['content-disposition']).toContain('rezervari.csv');
    expect(rows(res.text)).toHaveLength(3);
    expect(rows(res.text)[0]).toContain(";'=cmd|calc;");
  });

  it('filters by from / to and names the file after the range', async () => {
    const { admin } = await setup();
    const res = await request(app)
      .get(`/api/bookings/export.csv?from=${inDays(1)}&to=${inDays(2)}`)
      .set('Authorization', bearer(admin));
    expect(rows(res.text)).toHaveLength(2);
    expect(res.headers['content-disposition']).toContain(`rezervari-${inDays(1)}_${inDays(2)}.csv`);
  });

  it('applies from / to to the json list too and rejects a reversed range', async () => {
    const { admin } = await setup();
    const list = await request(app)
      .get(`/api/bookings?from=${inDays(2)}`)
      .set('Authorization', bearer(admin));
    expect(list.body).toHaveLength(2);
    const bad = await request(app)
      .get(`/api/bookings/export.csv?from=${inDays(3)}&to=${inDays(1)}`)
      .set('Authorization', bearer(admin));
    expect(bad.status).toBe(400);
  });

  it('is only for admins', async () => {
    const { student } = await setup();
    const res = await request(app)
      .get('/api/bookings/export.csv')
      .set('Authorization', bearer(student));
    expect(res.status).toBe(403);
  });
});
