import { Router } from 'express';
import { z } from 'zod';
import * as s from '../lib/schemas';
import { toEndMinutes, toMinutes } from '../lib/time';
import { requireAdmin } from '../middleware/auth';
import { toCsv } from './bookings.csv';
import * as bookingsService from './bookings.service';

export const bookingsRouter = Router();

const bookingCreate = z
  .object({
    unitId: s.uuid,
    date: s.date,
    startTime: s.time,
    endTime: s.time,
    userId: s.uuid.optional(),
  })
  .refine((b) => toEndMinutes(b.endTime) > toMinutes(b.startTime), {
    message: 'Ora de sfârșit trebuie să fie după ora de început.',
  });

const bookingId = (params: unknown) => z.object({ bookingId: s.uuid }).parse(params).bookingId;

bookingsRouter.post('/', async (req, res) => {
  res.status(201).json(await bookingsService.create(req.user, bookingCreate.parse(req.body)));
});

const listQuery = z
  .object({
    facilityId: s.uuid.optional(),
    date: s.date.optional(),
    from: s.date.optional(),
    to: s.date.optional(),
    userId: s.uuid.optional(),
    status: z.enum(['ACTIVE', 'CANCELLED', 'COMPLETED']).optional(),
  })
  .refine((q) => !q.from || !q.to || q.from <= q.to, {
    message: 'Data de început trebuie să fie înainte de data de sfârșit.',
  });

bookingsRouter.get('/', requireAdmin, async (req, res) => {
  res.json(await bookingsService.list(listQuery.parse(req.query)));
});

// aceleasi filtre ca GET /bookings, ca fisier pt excel
bookingsRouter.get('/export.csv', requireAdmin, async (req, res) => {
  const q = listQuery.parse(req.query);
  const rows = await bookingsService.list(q);
  const name = q.date ?? [q.from, q.to].filter(Boolean).join('_');
  res
    .type('text/csv; charset=utf-8')
    .attachment(`rezervari${name ? `-${name}` : ''}.csv`)
    .send(toCsv(rows));
});

bookingsRouter.get('/me', async (req, res) => {
  const { scope } = z
    .object({ scope: z.enum(['upcoming', 'past']).default('upcoming') })
    .parse(req.query);
  res.json(await bookingsService.listMine(req.user, scope));
});

bookingsRouter.get('/:bookingId', async (req, res) => {
  res.json(await bookingsService.get(req.user, bookingId(req.params)));
});

bookingsRouter.post('/:bookingId/cancel', async (req, res) => {
  res.json(await bookingsService.cancel(req.user, bookingId(req.params)));
});
