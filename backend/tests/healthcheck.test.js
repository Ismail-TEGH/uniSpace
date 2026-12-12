import { describe, test, expect } from 'vitest';
import request from 'supertest';
import app from '../src/app.js';

describe('healthcheck and response shape', () => {
  test('GET /api/healthcheck returns the success envelope', async () => {
    const res = await request(app).get('/api/healthcheck');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      statusCode: 200,
      data: { status: 'ok' },
      message: 'OK',
      success: true,
    });
  });

  test('unknown route returns the error envelope with code NOT_FOUND', async () => {
    const res = await request(app).get('/api/nope');
    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
    expect(res.body.data).toBeNull();
    expect(res.body.error.code).toBe('NOT_FOUND');
  });

  test('malformed JSON body returns 400 VALIDATION_ERROR', async () => {
    const res = await request(app)
      .post('/api/healthcheck')
      .set('Content-Type', 'application/json')
      .send('{ bad json');
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });
});
