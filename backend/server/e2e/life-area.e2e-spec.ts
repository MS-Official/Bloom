import { afterEach, beforeEach, describe, expect, it } from '@jest/globals';
import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request = require('supertest');

import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';

describe('LifeAreasModule (Stage 1 PoC — unmocked guards, ownership, pagination, validation, soft-delete, locking)', () => {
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

  it('rejects client-supplied ownerId, blank names, and invalid colorHex with ADR-003 structured 400 errors', async () => {
    const ownerRes = await request(app.getHttpServer())
      .post('/api/life-areas')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ name: 'Spoofed', ownerId: 999 })
      .expect(400);
    expect(ownerRes.body.details.some((d: { field: string }) => d.field === 'ownerId')).toBe(true);

    const blankRes = await request(app.getHttpServer())
      .post('/api/life-areas')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ name: '   ' })
      .expect(400);
    expect(blankRes.body.details.some((d: { field: string }) => d.field === 'name')).toBe(true);

    const colorRes = await request(app.getHttpServer())
      .post('/api/life-areas')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ name: 'BadColor', colorHex: 'green' })
      .expect(400);
    expect(colorRes.body.details.some((d: { field: string }) => d.field === 'colorHex')).toBe(true);
  });

  it('rejects explicit null and whitespace-only names on PATCH while preserving nullable field clearing', async () => {
    const created = (
      await request(app.getHttpServer())
        .post('/api/life-areas')
        .set('Authorization', `Bearer ${userToken}`)
        .send({ name: 'Home', description: 'Calm space', icon: 'home', sortOrder: 1, isArchived: false })
        .expect(201)
    ).body;

    // Non-nullable fields explicitly set to null or blank -> 400 (never 500)
    await request(app.getHttpServer())
      .patch(`/api/life-areas/${created.id}`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ name: null, version: 1 })
      .expect(400);
    await request(app.getHttpServer())
      .patch(`/api/life-areas/${created.id}`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ name: '   ', version: 1 })
      .expect(400);
    await request(app.getHttpServer())
      .patch(`/api/life-areas/${created.id}`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ sortOrder: null, version: 1 })
      .expect(400);
    await request(app.getHttpServer())
      .patch(`/api/life-areas/${created.id}`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ isArchived: null, version: 1 })
      .expect(400);

    // Nullable fields can be intentionally cleared to null while omitting non-nullable fields
    const cleared = (
      await request(app.getHttpServer())
        .patch(`/api/life-areas/${created.id}`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ description: null, icon: null, version: 1 })
        .expect(200)
    ).body;
    expect(cleared.name).toBe('Home');
    expect(cleared.description).toBeNull();
    expect(cleared.icon).toBeNull();
    expect(cleared.version).toBe(2);
  });

  it('requires a valid positive integer version on PUT, PATCH, archive, and DELETE (structured HTTP 400 otherwise)', async () => {
    const created = (
      await request(app.getHttpServer())
        .post('/api/life-areas')
        .set('Authorization', `Bearer ${userToken}`)
        .send({ name: 'MandatoryVersion' })
        .expect(201)
    ).body;

    const invalidBodyVersions: unknown[] = [undefined, null, 0, -1, 1.5, 2147483648, 9007199254740992, '1', '2147483648', 'abc'];
    for (const badVersion of invalidBodyVersions) {
      const putPayload: Record<string, unknown> = { id: created.id, name: 'MandatoryVersion' };
      const patchPayload: Record<string, unknown> = { description: 'updated' };
      const archivePayload: Record<string, unknown> = {};
      if (badVersion !== undefined) {
        putPayload.version = badVersion;
        patchPayload.version = badVersion;
        archivePayload.version = badVersion;
      }

      const putRes = await request(app.getHttpServer())
        .put(`/api/life-areas/${created.id}`)
        .set('Authorization', `Bearer ${userToken}`)
        .send(putPayload)
        .expect(400);
      expect(putRes.body.details.some((d: { field: string }) => d.field === 'version')).toBe(true);

      const patchRes = await request(app.getHttpServer())
        .patch(`/api/life-areas/${created.id}`)
        .set('Authorization', `Bearer ${userToken}`)
        .send(patchPayload)
        .expect(400);
      expect(patchRes.body.details.some((d: { field: string }) => d.field === 'version')).toBe(true);

      const archiveRes = await request(app.getHttpServer())
        .post(`/api/life-areas/${created.id}/archive`)
        .set('Authorization', `Bearer ${userToken}`)
        .send(archivePayload)
        .expect(400);
      expect(archiveRes.body.details.some((d: { field: string }) => d.field === 'version')).toBe(true);
    }

    for (const badQuery of [
      '',
      '?version=',
      '?version=null',
      '?version=0',
      '?version=-2',
      '?version=1.5',
      '?version=2147483648',
      '?version=9007199254740992',
      '?version=99999999999999999999',
      '?version=abc',
    ]) {
      const delRes = await request(app.getHttpServer())
        .delete(`/api/life-areas/${created.id}${badQuery}`)
        .set('Authorization', `Bearer ${userToken}`)
        .expect(400);
      expect(delRes.body.details.some((d: { field: string }) => d.field === 'version')).toBe(true);
    }

    // Record remains completely unmodified at version 1
    const intact = (
      await request(app.getHttpServer()).get(`/api/life-areas/${created.id}`).set('Authorization', `Bearer ${userToken}`).expect(200)
    ).body;
    expect(intact.version).toBe(1);
    expect(intact.isArchived).toBe(false);
  });

  it('supports full CRUD, archive, JSON envelope pagination, filtering, and id ASC/DESC sorting', async () => {
    const created1 = (
      await request(app.getHttpServer())
        .post('/api/life-areas')
        .set('Authorization', `Bearer ${userToken}`)
        .send({ name: 'Health & Rest', description: 'Sleep and gentle walks', colorHex: '#10B981', icon: 'leaf', sortOrder: 2 })
        .expect(201)
    ).body;

    const created2 = (
      await request(app.getHttpServer())
        .post('/api/life-areas')
        .set('Authorization', `Bearer ${userToken}`)
        .send({ name: 'Creative Play', sortOrder: 1 })
        .expect(201)
    ).body;

    const created3 = (
      await request(app.getHttpServer())
        .post('/api/life-areas')
        .set('Authorization', `Bearer ${userToken}`)
        .send({ name: 'Relationships', sortOrder: 3 })
        .expect(201)
    ).body;

    // Duplicate active name -> 409 Conflict
    await request(app.getHttpServer())
      .post('/api/life-areas')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ name: 'health & rest' })
      .expect(409);

    // Explicit id ASC vs id DESC across pagination boundaries
    const ascPage0 = (
      await request(app.getHttpServer())
        .get('/api/life-areas?page=0&size=2&sort=id,ASC')
        .set('Authorization', `Bearer ${userToken}`)
        .expect(200)
    ).body;
    expect(ascPage0.data.map((a: { id: number }) => a.id)).toEqual([created1.id, created2.id]);
    expect(ascPage0.meta).toEqual({ page: 0, size: 2, total: 3, totalPages: 2 });

    const descPage0 = (
      await request(app.getHttpServer())
        .get('/api/life-areas?page=0&size=2&sort=id,DESC')
        .set('Authorization', `Bearer ${userToken}`)
        .expect(200)
    ).body;
    expect(descPage0.data.map((a: { id: number }) => a.id)).toEqual([created3.id, created2.id]);

    const descPage1 = (
      await request(app.getHttpServer())
        .get('/api/life-areas?page=1&size=2&sort=id,DESC')
        .set('Authorization', `Bearer ${userToken}`)
        .expect(200)
    ).body;
    expect(descPage1.data.map((a: { id: number }) => a.id)).toEqual([created1.id]);

    // Search filter
    const searchRes = (
      await request(app.getHttpServer()).get('/api/life-areas?search=gentle').set('Authorization', `Bearer ${userToken}`).expect(200)
    ).body;
    expect(searchRes.meta.total).toBe(1);
    expect(searchRes.data[0].id).toBe(created1.id);

    // Invalid sort field -> 400
    await request(app.getHttpServer()).get('/api/life-areas?sort=ownerId,ASC').set('Authorization', `Bearer ${userToken}`).expect(400);

    // Archive with version check & isArchived filter
    const archived = (
      await request(app.getHttpServer())
        .post(`/api/life-areas/${created2.id}/archive`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ version: 1 })
        .expect(200)
    ).body;
    expect(archived.isArchived).toBe(true);
    expect(archived.version).toBe(2);

    // Stale archive -> 409
    await request(app.getHttpServer())
      .post(`/api/life-areas/${created2.id}/archive`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ version: 1 })
      .expect(409);

    const activeOnly = (
      await request(app.getHttpServer()).get('/api/life-areas?isArchived=false').set('Authorization', `Bearer ${userToken}`).expect(200)
    ).body;
    expect(activeOnly.meta.total).toBe(2);
  });

  it('enforces strict cross-user ownership isolation (404 on foreign read/update/archive/delete)', async () => {
    const userArea = (
      await request(app.getHttpServer())
        .post('/api/life-areas')
        .set('Authorization', `Bearer ${userToken}`)
        .send({ name: 'Private Sanctuary' })
        .expect(201)
    ).body;

    const adminList = (await request(app.getHttpServer()).get('/api/life-areas').set('Authorization', `Bearer ${adminToken}`).expect(200))
      .body;
    expect(adminList.meta.total).toBe(0);

    await request(app.getHttpServer()).get(`/api/life-areas/${userArea.id}`).set('Authorization', `Bearer ${adminToken}`).expect(404);
    await request(app.getHttpServer())
      .put(`/api/life-areas/${userArea.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ id: userArea.id, name: 'Hijacked', version: 1 })
      .expect(404);
    await request(app.getHttpServer())
      .patch(`/api/life-areas/${userArea.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Hijacked', version: 1 })
      .expect(404);
    await request(app.getHttpServer())
      .post(`/api/life-areas/${userArea.id}/archive`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ version: 1 })
      .expect(404);
    await request(app.getHttpServer())
      .delete(`/api/life-areas/${userArea.id}?version=1`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(404);
  });

  it('enforces atomic optimistic locking (409 on stale version) and soft deletion with name reuse', async () => {
    const created = (
      await request(app.getHttpServer())
        .post('/api/life-areas')
        .set('Authorization', `Bearer ${userToken}`)
        .send({ name: 'Learning' })
        .expect(201)
    ).body;
    expect(created.version).toBe(1);

    const replaced = (
      await request(app.getHttpServer())
        .put(`/api/life-areas/${created.id}`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ id: created.id, name: 'Learning & Growth', version: 1 })
        .expect(200)
    ).body;
    expect(replaced.version).toBe(2);

    // Stale PATCH and stale DELETE -> 409 Conflict
    await request(app.getHttpServer())
      .patch(`/api/life-areas/${created.id}`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ description: 'Stale write', version: 1 })
      .expect(409);

    await request(app.getHttpServer())
      .delete(`/api/life-areas/${created.id}?version=1`)
      .set('Authorization', `Bearer ${userToken}`)
      .expect(409);

    // Soft delete with current version -> 204, subsequent GET -> 404, name reusable
    await request(app.getHttpServer())
      .delete(`/api/life-areas/${created.id}?version=2`)
      .set('Authorization', `Bearer ${userToken}`)
      .expect(204);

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
