import { afterEach, beforeEach, describe, expect, it } from '@jest/globals';
import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request = require('supertest');

import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';

describe('Stage 0 Security, Validation & Error Contract (unmocked guards)', () => {
  let app: INestApplication;

  const loginAs = async (username: string, password: string): Promise<string> => {
    const res = await request(app.getHttpServer()).post('/api/authenticate').send({ username, password, rememberMe: false }).expect(200);
    return res.body.id_token as string;
  };

  beforeEach(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    configureApp(app);
    await app.init();
  });

  afterEach(async () => {
    await app?.close();
  });

  it('rejects unauthenticated GET /api/users with structured 401 error (ADR-005)', async () => {
    const res = await request(app.getHttpServer()).get('/api/users').expect(401);

    expect(res.body).toMatchObject({
      statusCode: 401,
      path: '/api/users',
    });
    expect(typeof res.body.timestamp).toBe('string');
  });

  it('returns restricted { id, login } projection for authenticated GET /api/users (ADR-005)', async () => {
    const userToken = await loginAs('user', 'user');
    const res = await request(app.getHttpServer()).get('/api/users').set('Authorization', `Bearer ${userToken}`).expect(200);

    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body.length).toBeGreaterThan(0);
    for (const item of res.body) {
      expect(Object.keys(item).sort()).toEqual(['id', 'login']);
      expect(item.email).toBeUndefined();
      expect(item.authorities).toBeUndefined();
      expect(item.password).toBeUndefined();
    }
  });

  it('enforces real RolesGuard: ROLE_USER is forbidden from /api/admin/users while ROLE_ADMIN succeeds', async () => {
    const userToken = await loginAs('user', 'user');
    const adminToken = await loginAs('admin', 'admin');

    const forbiddenRes = await request(app.getHttpServer()).get('/api/admin/users').set('Authorization', `Bearer ${userToken}`).expect(403);
    expect(forbiddenRes.body).toMatchObject({
      statusCode: 403,
      path: '/api/admin/users',
    });

    const okRes = await request(app.getHttpServer()).get('/api/admin/users').set('Authorization', `Bearer ${adminToken}`).expect(200);
    expect(Array.isArray(okRes.body)).toBe(true);
  });

  it('returns ADR-003 structured field-level validation errors without leaking values', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/register')
      .send({ login: 123, email: 'not-an-email', password: 'secret-value-123' })
      .expect(400);

    expect(res.body).toMatchObject({
      statusCode: 400,
      error: 'Bad Request',
      message: 'Validation failed',
      path: '/api/register',
    });
    expect(Array.isArray(res.body.details)).toBe(true);
    const fields = res.body.details.map((d: { field: string }) => d.field);
    expect(fields).toContain('login');
    expect(fields).toContain('email');
    expect(JSON.stringify(res.body)).not.toContain('secret-value-123');
  });

  it('rejects unknown non-whitelisted properties on input DTOs', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/authenticate')
      .send({ username: 'user', password: 'user', isAdmin: true })
      .expect(400);

    expect(res.body.statusCode).toBe(400);
    expect(res.body.details.some((d: { field: string }) => d.field === 'isAdmin')).toBe(true);
  });

  it('sanitizes 500 error responses on unsupported account stubs', async () => {
    const userToken = await loginAs('user', 'user');
    const res = await request(app.getHttpServer())
      .post('/api/account/reset-password/init')
      .set('Authorization', `Bearer ${userToken}`)
      .send({})
      .expect(500);

    expect(res.body).toMatchObject({
      statusCode: 500,
      error: 'Internal Server Error',
      message: 'Internal server error',
      path: '/api/account/reset-password/init',
    });
    expect(res.body.stack).toBeUndefined();
  });
});
