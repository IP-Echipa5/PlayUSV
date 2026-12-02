import type { RequestHandler } from 'express';
import { AppError } from '../lib/errors';

/**
 * Limitare simpla pe IP, fereastra fixa, tinuta in memorie (un singur proces pe server).
 * Pusa pe /api/auth: la testul de penetrare 30 de login-uri la rand treceau toate.
 */
export function rateLimit({ max, windowMs }: { max: number; windowMs: number }) {
  const hits = new Map<string, { count: number; resetAt: number }>();

  const handler: RequestHandler & { reset: () => void } = Object.assign(
    ((req, res, next) => {
      const now = Date.now();
      const key = req.ip ?? 'unknown';
      let entry = hits.get(key);
      if (!entry || entry.resetAt <= now) {
        entry = { count: 0, resetAt: now + windowMs };
        hits.set(key, entry);
      }
      entry.count++;

      const retryAfter = Math.ceil((entry.resetAt - now) / 1000);
      res.setHeader('RateLimit-Limit', String(max));
      res.setHeader('RateLimit-Remaining', String(Math.max(0, max - entry.count)));
      res.setHeader('RateLimit-Reset', String(retryAfter));
      if (entry.count > max) {
        res.setHeader('Retry-After', String(retryAfter));
        throw new AppError(
          429,
          'TOO_MANY_REQUESTS',
          `Prea multe încercări. Încearcă din nou peste ${retryAfter} s.`,
        );
      }

      // curatam din cand in cand intrarile expirate ca harta sa nu creasca la infinit
      if (hits.size > 10_000) {
        for (const [k, v] of hits) if (v.resetAt <= now) hits.delete(k);
      }
      next();
    }) satisfies RequestHandler,
    { reset: () => hits.clear() },
  );
  return handler;
}
