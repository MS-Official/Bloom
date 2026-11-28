import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request = require('supertest');
import { DataSource } from 'typeorm';

import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';

describe('LifeAreasModule — Real PostgreSQL 18 Concurrency & Unique-Index Regression', () => {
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
});
