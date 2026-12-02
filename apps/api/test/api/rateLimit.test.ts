import express from 'express';
import request from 'supertest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { app } from '../../src/app';
import { errorHandler } from '../../src/middleware/errorHandler';
import { authRateLimit } from '../../src/middleware/authRateLimit';
import { rateLimit } from '../../src/middleware/rateLimit';

afterEach(() => {
  authRateLimit.reset();
  vi.useRealTimers();
});

function tinyApp(max: number, windowMs: number) {
  const a = express();
  a.get('/x', rateLimit({ max, windowMs }), (_req, res) => {
    res.json({ ok: true });
  });
  a.use(errorHandler);
  return a;
}

describe('rateLimit', () => {
  it('lets max requests through, then answers 429 with Retry-After', async () => {
    const a = tinyApp(3, 60_000);
    for (let i = 0; i < 3; i++) {
      const res = await request(a).get('/x');
      expect(res.status).toBe(200);
      expect(res.headers['ratelimit-remaining']).toBe(String(2 - i));
    }
    const res = await request(a).get('/x');
    expect(res.status).toBe(429);
    expect(res.body.code).toBe('TOO_MANY_REQUESTS');
    expect(Number(res.headers['retry-after'])).toBeGreaterThan(0);
  });

  it('opens again after the window', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    const a = tinyApp(1, 1_000);
    expect((await request(a).get('/x')).status).toBe(200);
    expect((await request(a).get('/x')).status).toBe(429);
    vi.advanceTimersByTime(1_001);
    expect((await request(a).get('/x')).status).toBe(200);
  });
});

describe('POST /api/auth/google limit', () => {
  it('blocks the 21st login attempt in a minute', async () => {
    const codes: number[] = [];
    for (let i = 0; i < 21; i++) {
      const res = await request(app).post('/api/auth/google').send({});
      codes.push(res.status);
    }
    expect(codes.slice(0, 20).every((c) => c === 400)).toBe(true);
    expect(codes[20]).toBe(429);
  });

  it('does not limit the rest of the api', async () => {
    for (let i = 0; i < 25; i++) await request(app).post('/api/auth/google').send({});
    const res = await request(app).get('/api/health');
    expect(res.status).not.toBe(429);
  });
});
