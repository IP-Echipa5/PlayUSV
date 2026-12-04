import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { app } from '../../src/app';

// corpul cererii e citit inainte de autentificare, deci merge pe orice ruta POST
describe('request body errors', () => {
  it('returns 400 VALIDATION_ERROR for malformed JSON', async () => {
    const res = await request(app)
      .post('/api/auth/google')
      .set('Content-Type', 'application/json')
      .send('{"idToken":');
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('VALIDATION_ERROR');
  });

  it('returns 413 PAYLOAD_TOO_LARGE instead of 500 for a body over 100kb', async () => {
    const res = await request(app)
      .post('/api/auth/google')
      .set('Content-Type', 'application/json')
      .send(JSON.stringify({ idToken: 'a'.repeat(200_000) }));
    expect(res.status).toBe(413);
    expect(res.body).toEqual({
      code: 'PAYLOAD_TOO_LARGE',
      message: 'Corpul cererii este prea mare.',
    });
  });
});
