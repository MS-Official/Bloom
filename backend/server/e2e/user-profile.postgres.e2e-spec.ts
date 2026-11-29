import { afterAll, beforeAll, describe, expect, it, jest } from '@jest/globals';
import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request = require('supertest');
import { DataSource } from 'typeorm';

import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';
import { MAX_ENTITY_VERSION } from '../src/common/validation/version.util';
import { UserProfileService } from '../src/modules/user-profiles/services/user-profile.service';

describe('UserProfilesModule — Real PostgreSQL 18 Concurrency, Response Isolation, Boundaries & Cross-Entity Cleanup', () => {
  let app: INestApplication;
  let dataSource: DataSource;
  let userToken: string;
  let adminToken: string;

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
    adminToken = await loginAs('admin', 'admin');
  });

  afterAll(async () => {
    await app?.close();
  });

  it('provisions exactly one profile under concurrent first-access GET /api/profile requests (D-1)', async () => {
    // Ensure clean slate for user
    const [{ id: userId }] = await dataSource.query(`SELECT id FROM jhi_user WHERE login = 'user'`);
    await dataSource.query('DELETE FROM user_profiles WHERE owner_id = $1', [userId]);

    const responses = await Promise.all([
      request(app.getHttpServer()).get('/api/profile').set('Authorization', `Bearer ${userToken}`),
      request(app.getHttpServer()).get('/api/profile').set('Authorization', `Bearer ${userToken}`),
      request(app.getHttpServer()).get('/api/profile').set('Authorization', `Bearer ${userToken}`),
    ]);

    for (const res of responses) {
      expect(res.status).toBe(200);
      expect(res.body.version).toBe(1);
      expect(res.body.timezone).toBe('UTC');
    }
    expect(new Set(responses.map(r => r.body.id)).size).toBe(1);

    const [{ count }] = await dataSource.query('SELECT COUNT(*)::int AS count FROM user_profiles WHERE owner_id = $1', [userId]);
    expect(count).toBe(1);
  });

  it('guarantees atomic optimistic locking on concurrent same-version updates (one 200, one 409)', async () => {
    const profile = (await request(app.getHttpServer()).get('/api/profile').set('Authorization', `Bearer ${userToken}`).expect(200)).body;

    const [resA, resB] = await Promise.all([
      request(app.getHttpServer())
        .patch('/api/profile')
        .set('Authorization', `Bearer ${userToken}`)
        .send({ displayName: 'Writer-A', version: profile.version }),
      request(app.getHttpServer())
        .patch('/api/profile')
        .set('Authorization', `Bearer ${userToken}`)
        .send({ displayName: 'Writer-B', version: profile.version }),
    ]);

    const statuses = [resA.status, resB.status].sort((a, b) => a - b);
    expect(statuses).toEqual([200, 409]);

    const winner = resA.status === 200 ? resA.body : resB.body;
    expect(winner.version).toBe(profile.version + 1);

    const persisted = (await request(app.getHttpServer()).get('/api/profile').set('Authorization', `Bearer ${userToken}`).expect(200)).body;
    expect(persisted.version).toBe(winner.version);
    expect(persisted.displayName).toBe(winner.displayName);
  });

  it('guarantees mutation response isolation via UPDATE ... RETURNING across interleaved sequential writes', async () => {
    const profile = (await request(app.getHttpServer()).get('/api/profile').set('Authorization', `Bearer ${userToken}`).expect(200)).body;
    const vStart = profile.version as number;

    const findOneSpy = jest.spyOn(dataSource.getRepository('UserProfile'), 'findOne');

    let releaseFirst!: () => void;
    let firstCommitted!: () => void;
    const firstCommittedPromise = new Promise<void>(resolve => {
      firstCommitted = resolve;
    });
    const releaseFirstPromise = new Promise<void>(resolve => {
      releaseFirst = resolve;
    });

    const service = app.get(UserProfileService);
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
        .patch('/api/profile')
        .set('Authorization', `Bearer ${userToken}`)
        .send({ displayName: 'First-Isolated', version: vStart })
        .expect(200)
        .then(res => res);

      await firstCommittedPromise;

      const res2 = await request(app.getHttpServer())
        .patch('/api/profile')
        .set('Authorization', `Bearer ${userToken}`)
        .send({ displayName: 'Second-Isolated', version: vStart + 1 })
        .expect(200);

      releaseFirst();
      const res1 = await req1Promise;

      expect(res1.body.version).toBe(vStart + 1);
      expect(res1.body.displayName).toBe('First-Isolated');
      expect(res1.body.ownerId).toBeUndefined();

      expect(res2.body.version).toBe(vStart + 2);
      expect(res2.body.displayName).toBe('Second-Isolated');

      expect(findOneSpy).not.toHaveBeenCalled();
    } finally {
      updateSpy.mockRestore();
      findOneSpy.mockRestore();
    }
  });

  it('supports maximum valid increment (2147483646 -> 2147483647), guards exhaustion at 2147483647 (409), and rejects out-of-range versions (400)', async () => {
    const profile = (await request(app.getHttpServer()).get('/api/profile').set('Authorization', `Bearer ${userToken}`).expect(200)).body;

    // Position at MAX_ENTITY_VERSION - 1 and verify valid increment to MAX_ENTITY_VERSION
    await dataSource.query('UPDATE user_profiles SET version = $1 WHERE id = $2', [MAX_ENTITY_VERSION - 1, profile.id]);

    const reachedMax = (
      await request(app.getHttpServer())
        .patch('/api/profile')
        .set('Authorization', `Bearer ${userToken}`)
        .send({ displayName: 'AtMax', version: MAX_ENTITY_VERSION - 1 })
        .expect(200)
    ).body;
    expect(reachedMax.version).toBe(MAX_ENTITY_VERSION);
    expect(reachedMax.displayName).toBe('AtMax');

    // Out-of-range and unsafe versions rejected before SQL with structured 400
    for (const badVersion of [MAX_ENTITY_VERSION + 1, 9007199254740992, 0, -1, 1.5, null]) {
      const res = await request(app.getHttpServer())
        .patch('/api/profile')
        .set('Authorization', `Bearer ${userToken}`)
        .send({ displayName: 'ShouldNotPersist', version: badVersion })
        .expect(400);
      expect(res.body).toMatchObject({ statusCode: 400, error: 'Bad Request' });
    }

    // Mutations at stored version 2147483647 return structured 409 Version exhausted (never PG 22003 / 500)
    const patchExhausted = await request(app.getHttpServer())
      .patch('/api/profile')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ displayName: 'OverflowAttempt', version: MAX_ENTITY_VERSION })
      .expect(409);
    expect(patchExhausted.body.message).toContain('Version exhausted');

    const putExhausted = await request(app.getHttpServer())
      .put('/api/profile')
      .set('Authorization', `Bearer ${userToken}`)
      .send({
        displayName: 'OverflowPut',
        timezone: 'UTC',
        locale: 'en',
        weekStartsOn: 'MONDAY',
        themePreference: 'SYSTEM',
        gentleModeEnabled: true,
        notificationsEnabled: true,
        version: MAX_ENTITY_VERSION,
      })
      .expect(409);
    expect(putExhausted.body.message).toContain('Version exhausted');

    // Verify business & audit fields remained completely unchanged
    const intact = (await request(app.getHttpServer()).get('/api/profile').set('Authorization', `Bearer ${userToken}`).expect(200)).body;
    expect(intact.version).toBe(MAX_ENTITY_VERSION);
    expect(intact.displayName).toBe('AtMax');

    // Reset version to 1 for subsequent tests
    await dataSource.query('UPDATE user_profiles SET version = 1 WHERE id = $1', [profile.id]);
  });

  it('handles transactional defaultLifeAreaId cleanup, MAX_ENTITY_VERSION rollback, concurrent archive/delete races, and cross-user isolation (D-2)', async () => {
    const profile = (await request(app.getHttpServer()).get('/api/profile').set('Authorization', `Bearer ${userToken}`).expect(200)).body;

    // 1. Cross-user LifeArea rejected with 400
    const adminArea = (
      await request(app.getHttpServer())
        .post('/api/life-areas')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ name: `AdminArea-${Date.now()}` })
        .expect(201)
    ).body;
    await request(app.getHttpServer())
      .patch('/api/profile')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ defaultLifeAreaId: adminArea.id, version: profile.version })
      .expect(400);

    // 2. Concurrent defaultLifeAreaId selection vs LifeArea archival
    const raceArchiveArea = (
      await request(app.getHttpServer())
        .post('/api/life-areas')
        .set('Authorization', `Bearer ${userToken}`)
        .send({ name: `ArchiveRace-${Date.now()}` })
        .expect(201)
    ).body;
    const [selectRes, archiveRes] = await Promise.all([
      request(app.getHttpServer())
        .patch('/api/profile')
        .set('Authorization', `Bearer ${userToken}`)
        .send({ defaultLifeAreaId: raceArchiveArea.id, version: profile.version }),
      request(app.getHttpServer())
        .post(`/api/life-areas/${raceArchiveArea.id}/archive`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ version: 1 }),
    ]);
    expect(archiveRes.status).toBe(200);
    // Either profile selected before archive (200) or archive committed first and profile rejected (400)
    expect([200, 400]).toContain(selectRes.status);

    // 3. Transactional cleanup on soft delete + rollback when profile is at MAX_ENTITY_VERSION
    const currentProfile = (await request(app.getHttpServer()).get('/api/profile').set('Authorization', `Bearer ${userToken}`).expect(200))
      .body;
    const activeArea = (
      await request(app.getHttpServer())
        .post('/api/life-areas')
        .set('Authorization', `Bearer ${userToken}`)
        .send({ name: `DeleteCleanup-${Date.now()}` })
        .expect(201)
    ).body;

    const linkedProfile = (
      await request(app.getHttpServer())
        .patch('/api/profile')
        .set('Authorization', `Bearer ${userToken}`)
        .send({ defaultLifeAreaId: activeArea.id, version: currentProfile.version })
        .expect(200)
    ).body;
    expect(linkedProfile.defaultLifeAreaId).toBe(activeArea.id);

    // Force profile to MAX_ENTITY_VERSION: soft-deleting activeArea MUST fail with 409 and roll back BOTH rows
    await dataSource.query('UPDATE user_profiles SET version = $1 WHERE id = $2', [MAX_ENTITY_VERSION, linkedProfile.id]);
    const blockedDelete = await request(app.getHttpServer())
      .delete(`/api/life-areas/${activeArea.id}?version=1`)
      .set('Authorization', `Bearer ${userToken}`)
      .expect(409);
    expect(blockedDelete.body.message).toContain('Version exhausted');

    // Confirm LifeArea is still live (transaction rolled back) and UserProfile still references it at MAX_ENTITY_VERSION
    const stillLiveArea = (
      await request(app.getHttpServer()).get(`/api/life-areas/${activeArea.id}`).set('Authorization', `Bearer ${userToken}`).expect(200)
    ).body;
    expect(stillLiveArea.version).toBe(1);
    const stillMaxProfile = (await request(app.getHttpServer()).get('/api/profile').set('Authorization', `Bearer ${userToken}`).expect(200))
      .body;
    expect(stillMaxProfile.defaultLifeAreaId).toBe(activeArea.id);
    expect(stillMaxProfile.version).toBe(MAX_ENTITY_VERSION);

    // Restore normal version and verify soft delete clears defaultLifeAreaId and increments version once
    await dataSource.query('UPDATE user_profiles SET version = 10 WHERE id = $1', [linkedProfile.id]);
    await request(app.getHttpServer())
      .delete(`/api/life-areas/${activeArea.id}?version=1`)
      .set('Authorization', `Bearer ${userToken}`)
      .expect(204);

    const cleanedProfile = (await request(app.getHttpServer()).get('/api/profile').set('Authorization', `Bearer ${userToken}`).expect(200))
      .body;
    expect(cleanedProfile.defaultLifeAreaId).toBeNull();
    expect(cleanedProfile.version).toBe(11);

    // 4. Concurrent profile update selecting defaultLifeAreaId vs LifeArea soft-delete
    const raceDeleteArea = (
      await request(app.getHttpServer())
        .post('/api/life-areas')
        .set('Authorization', `Bearer ${userToken}`)
        .send({ name: `DeleteRace-${Date.now()}` })
        .expect(201)
    ).body;
    const [selDelRes, delRaceRes] = await Promise.all([
      request(app.getHttpServer())
        .patch('/api/profile')
        .set('Authorization', `Bearer ${userToken}`)
        .send({ defaultLifeAreaId: raceDeleteArea.id, version: cleanedProfile.version }),
      request(app.getHttpServer()).delete(`/api/life-areas/${raceDeleteArea.id}?version=1`).set('Authorization', `Bearer ${userToken}`),
    ]);
    expect(delRaceRes.status).toBe(204);
    expect([200, 400]).toContain(selDelRes.status);
    // In either serialization order, after delete completes, profile MUST NOT point to the deleted LifeArea
    const finalProfile = (await request(app.getHttpServer()).get('/api/profile').set('Authorization', `Bearer ${userToken}`).expect(200))
      .body;
    expect(finalProfile.defaultLifeAreaId).toBeNull();
  });
});
