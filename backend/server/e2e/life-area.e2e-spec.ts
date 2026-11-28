import { afterEach, beforeEach, describe, expect, it } from '@jest/globals';
import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request = require('supertest');

import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';

describe('LifeAreasModule (Stage 1 PoC — unmocked guards, ownership, pagination, soft-delete, locking)', () => {
  let app: INestApplication;
  let userToken: string;
  let adminToken: string;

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

    userToken = await loginAs('user', 'user');
    adminToken = await loginAs('admin', 'admin');
  });

  afterEach(async () => {
    await app?.close();
  });

  it('requires JWT authentication on all LifeArea endpoints', async () => {
    await request(app.getHttpServer()).get('/api/life-areas').expect(401);
    await request(app.getHttpServer()).post('/api/life-areas').send({ name: 'Health' }).expect(401);
  });

  it('rejects client-supplied ownerId and invalid colorHex with ADR-003 structured errors', async () => {
    const ownerRes = await request(app.getHttpServer())
      .post('/api/life-areas')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ name: 'Spoofed', ownerId: 999 })
      .expect(400);
    expect(ownerRes.body.details.some((d: { field: string }) => d.field === 'ownerId')).toBe(true);

    const colorRes = await request(app.getHttpServer())
      .post('/api/life-areas')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ name: 'BadColor', colorHex: 'green' })
      .expect(400);
    expect(colorRes.body.details.some((d: { field: string }) => d.field === 'colorHex')).toBe(true);
  });

  it('supports full CRUD, archive, JSON envelope pagination, filtering, and allow-listed sorting', async () => {
    const created1 = (
      await request(app.getHttpServer())
        .post('/api/life-areas')
        .set('Authorization', `Bearer ${userToken}`)
        .send({ name: 'Health & Rest', description: 'Sleep and gentle walks', colorHex: '#10B981', icon: 'leaf', sortOrder: 2 })
        .expect(201)
    ).body;

    expect(typeof created1.id).toBe('number');
    expect(created1.version).toBe(1);
    expect(created1.ownerId).toBeUndefined();
    expect(created1.createdBy).toBe('user');

    const created2 = (
      await request(app.getHttpServer())
        .post('/api/life-areas')
        .set('Authorization', `Bearer ${userToken}`)
        .send({ name: 'Creative Play', sortOrder: 1 })
        .expect(201)
    ).body;

    // Duplicate active name -> 409 Conflict
    await request(app.getHttpServer())
      .post('/api/life-areas')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ name: 'health & rest' })
      .expect(409);

    // JSON envelope pagination & sorting
    const listRes = (
      await request(app.getHttpServer())
        .get('/api/life-areas?page=0&size=1&sort=sortOrder,ASC')
        .set('Authorization', `Bearer ${userToken}`)
        .expect(200)
    ).body;

    expect(listRes.meta).toEqual({ page: 0, size: 1, total: 2, totalPages: 2 });
    expect(listRes.data.map((a: { id: number }) => a.id)).toEqual([created2.id]);

    // Search filter
    const searchRes = (
      await request(app.getHttpServer()).get('/api/life-areas?search=gentle').set('Authorization', `Bearer ${userToken}`).expect(200)
    ).body;
    expect(searchRes.meta.total).toBe(1);
    expect(searchRes.data[0].id).toBe(created1.id);

    // Invalid sort field -> 400
    await request(app.getHttpServer()).get('/api/life-areas?sort=ownerId,ASC').set('Authorization', `Bearer ${userToken}`).expect(400);

    // Archive & isArchived filter
    const archived = (
      await request(app.getHttpServer())
        .post(`/api/life-areas/${created2.id}/archive`)
        .set('Authorization', `Bearer ${userToken}`)
        .expect(200)
    ).body;
    expect(archived.isArchived).toBe(true);
    expect(archived.version).toBe(2);

    const activeOnly = (
      await request(app.getHttpServer()).get('/api/life-areas?isArchived=false').set('Authorization', `Bearer ${userToken}`).expect(200)
    ).body;
    expect(activeOnly.meta.total).toBe(1);
    expect(activeOnly.data[0].id).toBe(created1.id);
  });

  it('enforces strict cross-user ownership isolation (404 on foreign read/update/archive/delete)', async () => {
    const userArea = (
      await request(app.getHttpServer())
        .post('/api/life-areas')
        .set('Authorization', `Bearer ${userToken}`)
        .send({ name: 'Private Sanctuary' })
        .expect(201)
    ).body;

    // Admin (different owner) sees empty list and gets 404 on user's record
    const adminList = (await request(app.getHttpServer()).get('/api/life-areas').set('Authorization', `Bearer ${adminToken}`).expect(200))
      .body;
    expect(adminList.meta.total).toBe(0);

    await request(app.getHttpServer()).get(`/api/life-areas/${userArea.id}`).set('Authorization', `Bearer ${adminToken}`).expect(404);
    await request(app.getHttpServer())
      .put(`/api/life-areas/${userArea.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ id: userArea.id, name: 'Hijacked' })
      .expect(404);
    await request(app.getHttpServer())
      .patch(`/api/life-areas/${userArea.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Hijacked' })
      .expect(404);
    await request(app.getHttpServer())
      .post(`/api/life-areas/${userArea.id}/archive`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(404);
    await request(app.getHttpServer()).delete(`/api/life-areas/${userArea.id}`).set('Authorization', `Bearer ${adminToken}`).expect(404);
  });

  it('enforces optimistic locking (version conflict -> 409) and soft deletion with name reuse', async () => {
    const created = (
      await request(app.getHttpServer())
        .post('/api/life-areas')
        .set('Authorization', `Bearer ${userToken}`)
        .send({ name: 'Learning' })
        .expect(201)
    ).body;
    expect(created.version).toBe(1);

    // PUT update increments version to 2 (CRUDForge compatible payload with id)
    const replaced = (
      await request(app.getHttpServer())
        .put(`/api/life-areas/${created.id}`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ id: created.id, name: 'Learning & Growth', version: 1 })
        .expect(200)
    ).body;
    expect(replaced.version).toBe(2);

    // Stale PATCH with version: 1 -> 409 Conflict
    await request(app.getHttpServer())
      .patch(`/api/life-areas/${created.id}`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ description: 'Stale write', version: 1 })
      .expect(409);

    // Current PATCH with version: 2 -> 200 OK (version 3)
    const patched = (
      await request(app.getHttpServer())
        .patch(`/api/life-areas/${created.id}`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ description: 'Fresh write', version: 2 })
        .expect(200)
    ).body;
    expect(patched.version).toBe(3);

    // Soft delete -> 204, subsequent GET -> 404, name can be reused
    await request(app.getHttpServer()).delete(`/api/life-areas/${created.id}`).set('Authorization', `Bearer ${userToken}`).expect(204);
    await request(app.getHttpServer()).get(`/api/life-areas/${created.id}`).set('Authorization', `Bearer ${userToken}`).expect(404);

    const recreated = (
      await request(app.getHttpServer())
        .post('/api/life-areas')
        .set('Authorization', `Bearer ${userToken}`)
        .send({ name: 'Learning & Growth' })
        .expect(201)
    ).body;
    expect(recreated.id).not.toBe(created.id);
  });
});
