import { Router } from 'express';
import { z } from 'zod';
import * as s from '../lib/schemas';
import { requireAdmin } from '../middleware/auth';
import * as statsService from './stats.service';

export const statsRouter = Router();

statsRouter.get('/occupancy', requireAdmin, async (req, res) => {
  const q = z.object({ from: s.date.optional(), to: s.date.optional() }).parse(req.query);
  res.json(await statsService.occupancy(q));
});
