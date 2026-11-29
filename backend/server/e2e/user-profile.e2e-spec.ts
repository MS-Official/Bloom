import { afterEach, beforeEach, describe, expect, it } from '@jest/globals';
import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request = require('supertest');

import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';
import { MAX_ENTITY_VERSION } from '../src/common/validation/version.util';

describe('UserProfilesModule (Wave 2 — singleton API, lazy provisioning, quiet hours, defaultLifeArea, locking)', () => {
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

  it('requires JWT authentication and does not expose unsupported profile CRUD routes (D-3)', async () => {
    await request(app.getHttpServer()).get('/api/profile').expect(401);
    await request(app.getHttpServer()).put('/api/profile').send({ version: 1 }).expect(401);
    await request(app.getHttpServer()).patch('/api/profile').send({ version: 1 }).expect(401);

    await request(app.getHttpServer()).post('/api/profile').set('Authorization', `Bearer ${userToken}`).send({}).expect(404);
    await request(app.getHttpServer()).delete('/api/profile').set('Authorization', `Bearer ${userToken}`).expect(404);
    await request(app.getHttpServer()).get('/api/profile/1').set('Authorization', `Bearer ${userToken}`).expect(404);
    await request(app.getHttpServer()).get('/api/user-profiles').set('Authorization', `Bearer ${userToken}`).expect(404);
  });

  it('returns 404 on PUT/PATCH before initialization, then lazily provisions approved defaults on GET (D-1, D-5)', async () => {
    await request(app.getHttpServer())
      .put('/api/profile')
      .set('Authorization', `Bearer ${userToken}`)
      .send({
        timezone: 'UTC',
        locale: 'en',
        weekStartsOn: 'MONDAY',
        themePreference: 'SYSTEM',
        gentleModeEnabled: true,
        notificationsEnabled: true,
        version: 1,
      })
      .expect(404);

    await request(app.getHttpServer())
      .patch('/api/profile')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ displayName: 'BeforeInit', version: 1 })
      .expect(404);

    const firstRes = await request(app.getHttpServer()).get('/api/profile').set('Authorization', `Bearer ${userToken}`).expect(200);
    expect(firstRes.headers['cache-control']).toContain('no-store');
    expect(firstRes.body).toMatchObject({
      displayName: null,
      bio: null,
      timezone: 'UTC',
      locale: 'en',
      weekStartsOn: 'MONDAY',
      themePreference: 'SYSTEM',
      gentleModeEnabled: true,
      notificationsEnabled: true,
      quietHoursStart: '22:00',
      quietHoursEnd: '07:00',
      defaultLifeAreaId: null,
      version: 1,
    });
    expect(firstRes.body.ownerId).toBeUndefined();
    expect(firstRes.body.deletedAt).toBeUndefined();

    // Repeated GET returns the exact same singleton profile
    const secondRes = await request(app.getHttpServer()).get('/api/profile').set('Authorization', `Bearer ${userToken}`).expect(200);
    expect(secondRes.body.id).toBe(firstRes.body.id);
    expect(secondRes.body.version).toBe(1);

    // Cross-user isolation: admin gets its own distinct singleton profile
    const adminRes = await request(app.getHttpServer()).get('/api/profile').set('Authorization', `Bearer ${adminToken}`).expect(200);
    expect(adminRes.body.id).not.toBe(firstRes.body.id);
  });

  it('supports PUT replacement, PATCH partial updates, quiet-hours merged validation, and mandatory version bounds (D-4)', async () => {
    await request(app.getHttpServer()).get('/api/profile').set('Authorization', `Bearer ${userToken}`).expect(200);

    // Reject client-supplied ownerId (mass assignment)
    await request(app.getHttpServer())
      .patch('/api/profile')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ ownerId: 999, version: 1 })
      .expect(400);

    // Reject invalid timezone, locale, enum, and quiet hours
    await request(app.getHttpServer())
      .patch('/api/profile')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ timezone: 'Mars/Olympus', version: 1 })
      .expect(400);
    await request(app.getHttpServer())
      .patch('/api/profile')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ locale: 'en_US', version: 1 })
      .expect(400);
    await request(app.getHttpServer())
      .patch('/api/profile')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ quietHoursStart: '25:00', version: 1 })
      .expect(400);
    // Merged-state quiet-hours validation: clearing only one side while other is set -> 400
    await request(app.getHttpServer())
      .patch('/api/profile')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ quietHoursStart: null, version: 1 })
      .expect(400);
    // Identical start/end after merge (existing quietHoursEnd is 07:00) -> 400
    await request(app.getHttpServer())
      .patch('/api/profile')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ quietHoursStart: '07:00', version: 1 })
      .expect(400);
    // Non-nullable field explicitly null on PATCH -> 400
    await request(app.getHttpServer())
      .patch('/api/profile')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ timezone: null, version: 1 })
      .expect(400);

    // Missing / invalid / out-of-range / unsafe version -> 400
    for (const badVersion of [undefined, null, 0, -1, 1.5, MAX_ENTITY_VERSION + 1, 9007199254740992, '1']) {
      const payload: Record<string, unknown> = { displayName: 'Test' };
      if (badVersion !== undefined) payload.version = badVersion;
      await request(app.getHttpServer()).patch('/api/profile').set('Authorization', `Bearer ${userToken}`).send(payload).expect(400);
    }

    // Valid PUT (replaces full state, resets omitted bio to null, disables quiet hours with both null)
    const putRes = (
      await request(app.getHttpServer())
        .put('/api/profile')
        .set('Authorization', `Bearer ${userToken}`)
        .send({
          displayName: '  Maya  ',
          timezone: 'America/New_York',
          locale: 'en-US',
          weekStartsOn: 'SUNDAY',
          themePreference: 'DARK',
          gentleModeEnabled: false,
          notificationsEnabled: true,
          quietHoursStart: null,
          quietHoursEnd: null,
          version: 1,
        })
        .expect(200)
    ).body;
    expect(putRes).toMatchObject({
      displayName: 'Maya',
      bio: null,
      timezone: 'America/New_York',
      locale: 'en-US',
      weekStartsOn: 'SUNDAY',
      themePreference: 'DARK',
      gentleModeEnabled: false,
      notificationsEnabled: true,
      quietHoursStart: null,
      quietHoursEnd: null,
      version: 2,
    });

    // Stale version -> 409 Conflict
    await request(app.getHttpServer())
      .patch('/api/profile')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ bio: 'stale', version: 1 })
      .expect(409);

    // Valid PATCH setting daytime quiet hours + bio
    const patchRes = (
      await request(app.getHttpServer())
        .patch('/api/profile')
        .set('Authorization', `Bearer ${userToken}`)
        .send({ bio: 'Calm progress', quietHoursStart: '09:00', quietHoursEnd: '17:00', version: 2 })
        .expect(200)
    ).body;
    expect(patchRes).toMatchObject({
      displayName: 'Maya',
      bio: 'Calm progress',
      quietHoursStart: '09:00',
      quietHoursEnd: '17:00',
      version: 3,
    });

    // Clear nullable bio & displayName with explicit null on PATCH
    const cleared = (
      await request(app.getHttpServer())
        .patch('/api/profile')
        .set('Authorization', `Bearer ${userToken}`)
        .send({ displayName: null, bio: null, version: 3 })
        .expect(200)
    ).body;
    expect(cleared.displayName).toBeNull();
    expect(cleared.bio).toBeNull();
    expect(cleared.version).toBe(4);
  });

  it('enforces defaultLifeAreaId ownership, archive preservation, and transactional soft-delete cleanup (D-2)', async () => {
    await request(app.getHttpServer()).get('/api/profile').set('Authorization', `Bearer ${userToken}`).expect(200);

    const userArea = (
      await request(app.getHttpServer())
        .post('/api/life-areas')
        .set('Authorization', `Bearer ${userToken}`)
        .send({ name: 'Health' })
        .expect(201)
    ).body;

    const archivedArea = (
      await request(app.getHttpServer())
        .post('/api/life-areas')
        .set('Authorization', `Bearer ${userToken}`)
        .send({ name: 'Old Area', isArchived: true })
        .expect(201)
    ).body;

    const adminArea = (
      await request(app.getHttpServer())
        .post('/api/life-areas')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ name: 'Admin Private' })
        .expect(201)
    ).body;

    // Foreign, archived, and non-existent LifeArea IDs all return uniform structured 400
    for (const badId of [adminArea.id, archivedArea.id, 999999]) {
      const badRes = await request(app.getHttpServer())
        .patch('/api/profile')
        .set('Authorization', `Bearer ${userToken}`)
        .send({ defaultLifeAreaId: badId, version: 1 })
        .expect(400);
      expect(badRes.body.details.some((d: { field: string }) => d.field === 'defaultLifeAreaId')).toBe(true);
    }

    // Selecting owned active LifeArea succeeds
    const selected = (
      await request(app.getHttpServer())
        .patch('/api/profile')
        .set('Authorization', `Bearer ${userToken}`)
        .send({ defaultLifeAreaId: userArea.id, version: 1 })
        .expect(200)
    ).body;
    expect(selected.defaultLifeAreaId).toBe(userArea.id);
    expect(selected.version).toBe(2);

    // Archiving selected LifeArea preserves stored defaultLifeAreaId
    await request(app.getHttpServer())
      .post(`/api/life-areas/${userArea.id}/archive`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ version: 1 })
      .expect(200);
    const afterArchive = (await request(app.getHttpServer()).get('/api/profile').set('Authorization', `Bearer ${userToken}`).expect(200))
      .body;
    expect(afterArchive.defaultLifeAreaId).toBe(userArea.id);
    expect(afterArchive.version).toBe(2);

    // Soft-deleting selected LifeArea clears defaultLifeAreaId to null and increments profile version once
    await request(app.getHttpServer())
      .delete(`/api/life-areas/${userArea.id}?version=2`)
      .set('Authorization', `Bearer ${userToken}`)
      .expect(204);
    const afterDelete = (await request(app.getHttpServer()).get('/api/profile').set('Authorization', `Bearer ${userToken}`).expect(200))
      .body;
    expect(afterDelete.defaultLifeAreaId).toBeNull();
    expect(afterDelete.version).toBe(3);

    // Soft-deleted LifeArea cannot be re-selected
    await request(app.getHttpServer())
      .patch('/api/profile')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ defaultLifeAreaId: userArea.id, version: 3 })
      .expect(400);
  });
});
