import { afterAll, beforeAll, describe, expect, it, jest } from '@jest/globals';
import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request = require('supertest');
import { DataSource } from 'typeorm';

import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';
import { LifeAreaService } from '../src/modules/life-areas/services/life-area.service';

describe('LifeAreasModule — Real PostgreSQL 18 Concurrency, Response Isolation & Unique-Index Regression', () => {
  let app: INestApplication;
  let dataSource: DataSource;
  let userToken: string;

  const loginAs = async (username: string, password: string): Promise<string> => {
    const res = await request(app.getHttpServer()).post('/api/authenticate').send({ username, password, rememberMe: false }).expect(200);
    return res.body.id_token as string;
  };

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    configureApp(app);
    await app.init();

    dataSource = moduleFixture.get(DataSource);
    expect(dataSource.options.type).toBe('postgres');
    userToken = await loginAs('user', 'user');
  });

  afterAll(async () => {
    await app?.close();
  });

  it('guarantees atomic optimistic locking on concurrent PATCH updates with the same initial version', async () => {
    const created = (
      await request(app.getHttpServer())
        .post('/api/life-areas')
        .set('Authorization', `Bearer ${userToken}`)
        .send({ name: `ConcurrentPatch-${Date.now()}`, description: 'initial', sortOrder: 1 })
        .expect(201)
    ).body;
    expect(created.version).toBe(1);

    const [resA, resB] = await Promise.all([
      request(app.getHttpServer())
        .patch(`/api/life-areas/${created.id}`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ description: 'winner-A', sortOrder: 10, version: 1 }),
      request(app.getHttpServer())
        .patch(`/api/life-areas/${created.id}`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ description: 'winner-B', sortOrder: 20, version: 1 }),
    ]);

    const statuses = [resA.status, resB.status].sort((a, b) => a - b);
    expect(statuses).toEqual([200, 409]);

    const winner = resA.status === 200 ? resA.body : resB.body;
    expect(winner.version).toBe(2);

    const persisted = (
      await request(app.getHttpServer()).get(`/api/life-areas/${created.id}`).set('Authorization', `Bearer ${userToken}`).expect(200)
    ).body;
    expect(persisted.version).toBe(2);
    expect(persisted.description).toBe(winner.description);
    expect(persisted.sortOrder).toBe(winner.sortOrder);
  });

  it('guarantees atomic optimistic locking on concurrent archive vs update', async () => {
    const created = (
      await request(app.getHttpServer())
        .post('/api/life-areas')
        .set('Authorization', `Bearer ${userToken}`)
        .send({ name: `ConcurrentArchive-${Date.now()}` })
        .expect(201)
    ).body;

    const [archiveRes, patchRes] = await Promise.all([
      request(app.getHttpServer())
        .post(`/api/life-areas/${created.id}/archive`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ version: 1 }),
      request(app.getHttpServer())
        .patch(`/api/life-areas/${created.id}`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ description: 'updated-concurrently', version: 1 }),
    ]);

    const statuses = [archiveRes.status, patchRes.status].sort((a, b) => a - b);
    expect(statuses).toEqual([200, 409]);

    const persisted = (
      await request(app.getHttpServer()).get(`/api/life-areas/${created.id}`).set('Authorization', `Bearer ${userToken}`).expect(200)
    ).body;
    expect(persisted.version).toBe(2);
  });

  it('maps concurrent duplicate active-name creates and renames to structured HTTP 409 (never 500)', async () => {
    const baseName = `UniqueRace-${Date.now()}`;
    const [createA, createB] = await Promise.all([
      request(app.getHttpServer()).post('/api/life-areas').set('Authorization', `Bearer ${userToken}`).send({ name: baseName }),
      request(app.getHttpServer())
        .post('/api/life-areas')
        .set('Authorization', `Bearer ${userToken}`)
        .send({ name: baseName.toLowerCase() }),
    ]);

    const createStatuses = [createA.status, createB.status].sort((a, b) => a - b);
    expect(createStatuses).toEqual([201, 409]);
    const conflictCreate = createA.status === 409 ? createA.body : createB.body;
    expect(conflictCreate).toMatchObject({ statusCode: 409, error: 'Conflict' });

    // Concurrent renames of two distinct areas to the same normalized target name
    const area1 = (
      await request(app.getHttpServer())
        .post('/api/life-areas')
        .set('Authorization', `Bearer ${userToken}`)
        .send({ name: `RenameSrc1-${Date.now()}` })
        .expect(201)
    ).body;
    const area2 = (
      await request(app.getHttpServer())
        .post('/api/life-areas')
        .set('Authorization', `Bearer ${userToken}`)
        .send({ name: `RenameSrc2-${Date.now()}` })
        .expect(201)
    ).body;

    const targetName = `RenameTarget-${Date.now()}`;
    const [renA, renB] = await Promise.all([
      request(app.getHttpServer())
        .patch(`/api/life-areas/${area1.id}`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ name: targetName, version: 1 }),
      request(app.getHttpServer())
        .patch(`/api/life-areas/${area2.id}`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ name: targetName.toLowerCase(), version: 1 }),
    ]);

    const renameStatuses = [renA.status, renB.status].sort((a, b) => a - b);
    expect(renameStatuses).toEqual([200, 409]);
  });

  it('guarantees mutation response isolation via UPDATE ... RETURNING under interleaved sequential writes', async () => {
    const created = (
      await request(app.getHttpServer())
        .post('/api/life-areas')
        .set('Authorization', `Bearer ${userToken}`)
        .send({ name: `ResponseIso-${Date.now()}`, description: 'v1', sortOrder: 1 })
        .expect(201)
    ).body;

    // Verify PostgreSQL UPDATE ... RETURNING performs zero post-update findOne calls
    const findOneSpy = jest.spyOn(dataSource.getRepository('LifeArea'), 'findOne');

    // Pause Request 1 AFTER PostgreSQL commits UPDATE ... RETURNING and before HTTP response returns
    let releaseFirst!: () => void;
    let firstCommitted!: () => void;
    const firstCommittedPromise = new Promise<void>(resolve => {
      firstCommitted = resolve;
    });
    const releaseFirstPromise = new Promise<void>(resolve => {
      releaseFirst = resolve;
    });

    const service = app.get(LifeAreaService);
    const originalUpdate = service.update.bind(service);
    let callCount = 0;
    const updateSpy = jest.spyOn(service, 'update').mockImplementation(async (...args) => {
      callCount += 1;
      const result = await originalUpdate(...args);
      if (callCount === 1) {
        firstCommitted();
        await releaseFirstPromise;
      }
      return result;
    });

    try {
      const req1Promise = request(app.getHttpServer())
        .patch(`/api/life-areas/${created.id}`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ description: 'first-write', sortOrder: 10, version: 1 })
        .expect(200)
        .then(res => res);

      await firstCommittedPromise;

      // Second request runs to completion (v2 -> v3) while Request 1 is still in flight
      const res2 = await request(app.getHttpServer())
        .patch(`/api/life-areas/${created.id}`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ description: 'second-write', sortOrder: 20, version: 2 })
        .expect(200);

      releaseFirst();
      const res1 = await req1Promise;

      // Each request MUST return its own exact committed row and version
      expect(res1.body.version).toBe(2);
      expect(res1.body.description).toBe('first-write');
      expect(res1.body.sortOrder).toBe(10);
      expect(res1.body.ownerId).toBeUndefined();
      expect(res1.body.deletedAt).toBeUndefined();

      expect(res2.body.version).toBe(3);
      expect(res2.body.description).toBe('second-write');
      expect(res2.body.sortOrder).toBe(20);

      expect(findOneSpy).not.toHaveBeenCalled();
    } finally {
      updateSpy.mockRestore();
      findOneSpy.mockRestore();
    }
  });

  it('preserves update response isolation when a subsequent soft-delete commits before the update response returns', async () => {
    const created = (
      await request(app.getHttpServer())
        .post('/api/life-areas')
        .set('Authorization', `Bearer ${userToken}`)
        .send({ name: `UpdateVsDelete-${Date.now()}`, description: 'v1' })
        .expect(201)
    ).body;

    let releaseUpdate!: () => void;
    let updateCommitted!: () => void;
    const updateCommittedPromise = new Promise<void>(resolve => {
      updateCommitted = resolve;
    });
    const releaseUpdatePromise = new Promise<void>(resolve => {
      releaseUpdate = resolve;
    });

    const service = app.get(LifeAreaService);
    const originalUpdate = service.update.bind(service);
    const updateSpy = jest.spyOn(service, 'update').mockImplementation(async (...args) => {
      const result = await originalUpdate(...args);
      updateCommitted();
      await releaseUpdatePromise;
      return result;
    });

    try {
      const updatePromise = request(app.getHttpServer())
        .patch(`/api/life-areas/${created.id}`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ description: 'updated-before-delete', version: 1 })
        .expect(200)
        .then(res => res);

      await updateCommittedPromise;

      // Soft-delete the updated row (v2) before the PATCH response returns
      await request(app.getHttpServer())
        .delete(`/api/life-areas/${created.id}?version=2`)
        .set('Authorization', `Bearer ${userToken}`)
        .expect(204);

      releaseUpdate();
      const updateRes = await updatePromise;
      expect(updateRes.body.version).toBe(2);
      expect(updateRes.body.description).toBe('updated-before-delete');

      // Row is now soft-deleted
      await request(app.getHttpServer()).get(`/api/life-areas/${created.id}`).set('Authorization', `Bearer ${userToken}`).expect(404);
    } finally {
      updateSpy.mockRestore();
    }
  });

  it('enforces mandatory version and atomic PUT vs DELETE locking on PostgreSQL', async () => {
    const created = (
      await request(app.getHttpServer())
        .post('/api/life-areas')
        .set('Authorization', `Bearer ${userToken}`)
        .send({ name: `PutVsDelete-${Date.now()}` })
        .expect(201)
    ).body;

    // Unversioned mutations are rejected with HTTP 400 and never modify the row
    await request(app.getHttpServer())
      .put(`/api/life-areas/${created.id}`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ id: created.id, name: created.name })
      .expect(400);
    await request(app.getHttpServer()).delete(`/api/life-areas/${created.id}`).set('Authorization', `Bearer ${userToken}`).expect(400);

    // Concurrent PUT (v1) vs DELETE (v1): exactly one wins (200+409 or 204+404)
    const [putRes, delRes] = await Promise.all([
      request(app.getHttpServer())
        .put(`/api/life-areas/${created.id}`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ id: created.id, name: `${created.name}-replaced`, version: 1 }),
      request(app.getHttpServer()).delete(`/api/life-areas/${created.id}?version=1`).set('Authorization', `Bearer ${userToken}`),
    ]);

    const pair = [putRes.status, delRes.status];
    expect((pair[0] === 200 && pair[1] === 409) || (pair[0] === 204 && pair[1] === 404) || (pair[0] === 404 && pair[1] === 204)).toBe(true);
  });
});
