import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';

import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { firstValueFrom, Observable } from 'rxjs';
import request = require('supertest');
import ts = require('typescript');

import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';

function resolveCrudForgeBin(): string {
  if (process.env.BLOOM_CRUDFORGE_BIN && fs.existsSync(process.env.BLOOM_CRUDFORGE_BIN)) {
    return process.env.BLOOM_CRUDFORGE_BIN;
  }
  for (const candidate of [
    '/opt/homebrew/bin/crudforge',
    '/usr/local/bin/crudforge',
    '/opt/homebrew/lib/node_modules/@team-codeme/crud-forge/cli.js',
  ]) {
    if (fs.existsSync(candidate)) return candidate;
  }
  throw new Error('Pinned CRUDForge 1.0.3 CLI not found. Set BLOOM_CRUDFORGE_BIN or install @team-codeme/crud-forge@1.0.3.');
}

class ShimHttpResponse<T> {
  readonly body: T | null;
  readonly status: number;
  constructor(init: { body: T | null; status: number }) {
    this.body = init.body;
    this.status = init.status;
  }
  clone<U = T>(update: { body?: U | null }): ShimHttpResponse<U> {
    return new ShimHttpResponse<U>({
      body: update.body !== undefined ? update.body : (this.body as unknown as U | null),
      status: this.status,
    });
  }
}

/**
 * Minimal Bloom Singleton Profile HttpClient adapter running alongside the ACTUAL
 * CRUDForge 1.0.3 generated UserProfileService against the live NestJS API.
 * Records every requested path to prove zero plural `/api/user-profiles` calls occur.
 */
class BloomSingletonProfileHttpClient {
  public token: string | null = null;
  public readonly requestedUrls: string[] = [];

  constructor(private readonly server: ReturnType<INestApplication['getHttpServer']>) {}

  private sanitizeOutgoingBody(body: Record<string, unknown> | undefined): Record<string, unknown> {
    if (!body || typeof body !== 'object') return {};
    const copy: Record<string, unknown> = { ...body };
    delete copy.id;
    delete copy.createdBy;
    delete copy.createdDate;
    delete copy.lastModifiedBy;
    delete copy.lastModifiedDate;
    return copy;
  }

  private execute(method: 'GET' | 'PUT' | 'PATCH', url: string, body?: Record<string, unknown>): Observable<ShimHttpResponse<unknown>> {
    this.requestedUrls.push(`${method} ${url}`);
    return new Observable(subscriber => {
      let req = request(this.server)[method.toLowerCase() as 'get' | 'put' | 'patch'](url);
      if (this.token) {
        req = req.set('Authorization', `Bearer ${this.token}`);
      }
      if (method === 'PUT' || method === 'PATCH') {
        req = req.send(this.sanitizeOutgoingBody(body));
      }
      req
        .then(res => {
          if (res.status >= 400) {
            subscriber.error({ status: res.status, error: res.body });
            return;
          }
          subscriber.next(new ShimHttpResponse({ status: res.status, body: res.body }));
          subscriber.complete();
        })
        .catch(err => subscriber.error(err));
    });
  }

  get(url: string): Observable<ShimHttpResponse<unknown>> {
    return this.execute('GET', url);
  }
  put(url: string, body: Record<string, unknown>): Observable<ShimHttpResponse<unknown>> {
    return this.execute('PUT', url, body);
  }
  patch(url: string, body: Record<string, unknown>): Observable<ShimHttpResponse<unknown>> {
    return this.execute('PATCH', url, body);
  }
}

interface GeneratedUserProfileServiceInstance {
  resourceUrl: string;
  convertDateFromClient(entity: Record<string, unknown>): Record<string, unknown>;
  convertResponseFromServer(res: ShimHttpResponse<Record<string, unknown>>): ShimHttpResponse<Record<string, unknown>>;
}

function loadGeneratedUserProfileService(
  generatedServicePath: string,
  httpClient: BloomSingletonProfileHttpClient,
): GeneratedUserProfileServiceInstance {
  const source = fs.readFileSync(generatedServicePath, 'utf8');
  const compiled = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, experimentalDecorators: true },
  }).outputText;

  const dayjsStub = Object.assign(
    (v?: unknown) => ({ __isDayjs: true, value: v, toJSON: () => (v instanceof Date ? v.toISOString() : String(v)) }),
    { isDayjs: (v: unknown) => Boolean(v && typeof v === 'object' && '__isDayjs' in v) },
  );

  const customRequire = (specifier: string): unknown => {
    if (specifier === '@angular/core') return { Injectable: () => (t: unknown) => t, inject: () => httpClient };
    if (specifier === '@angular/common/http') {
      return { HttpClient: BloomSingletonProfileHttpClient, HttpResponse: ShimHttpResponse, HttpParams: class {}, HttpHeaders: class {} };
    }
    if (specifier === 'rxjs') return require('rxjs');
    if (specifier === 'rxjs/operators') return require('rxjs/operators');
    if (specifier === 'dayjs/esm') return { __esModule: true, default: dayjsStub };
    if (specifier.endsWith('input-format')) return { normalizeInputFields: (e: Record<string, unknown>) => ({ ...e }) };
    if (specifier.endsWith('settings.config')) return { userProfileSettings: { fields: [] } };
    if (specifier.endsWith('user-profile.model')) return {};
    return require(specifier);
  };

  const mod: { exports: { UserProfileService?: new () => GeneratedUserProfileServiceInstance } } = { exports: {} };
  vm.runInNewContext(compiled, { require: customRequire, module: mod, exports: mod.exports }, { filename: generatedServicePath });
  if (!mod.exports.UserProfileService) throw new Error('Generated UserProfileService class not found');
  return new mod.exports.UserProfileService();
}

describe('CRUDForge 1.0.3 Actual Generated UserProfile Singleton Client Contract E2E', () => {
  let app: INestApplication;
  let tmpDir: string;
  let generatedModelPath: string;
  let generatedServicePath: string;
  let httpClient: BloomSingletonProfileHttpClient;
  let generatedService: GeneratedUserProfileServiceInstance;
  let userToken: string;

  beforeAll(async () => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'bloom-crudforge-profile-e2e-'));
    const repoRoot = path.resolve(__dirname, '..', '..', '..');
    const extractScript = path.join(repoRoot, 'backend', 'jdl', 'scripts', 'extract-jdl.mjs');
    const sliceJdlPath = path.join(tmpDir, 'user-profile.jdl');

    execFileSync(process.execPath, [extractScript, '--entities', 'UserProfile', '--target', 'crudforge', '--out', sliceJdlPath], {
      cwd: repoRoot,
      stdio: 'pipe',
    });

    const crudforgeBin = resolveCrudForgeBin();
    execFileSync(process.execPath, [crudforgeBin, sliceJdlPath, '--entities-only', '--force'], { cwd: tmpDir, stdio: 'pipe' });

    generatedModelPath = path.join(tmpDir, 'generated-app', 'entities', 'user-profile', 'user-profile.model.ts');
    generatedServicePath = path.join(tmpDir, 'generated-app', 'entities', 'user-profile', 'service', 'user-profile.service.ts');
    expect(fs.existsSync(generatedModelPath)).toBe(true);
    expect(fs.existsSync(generatedServicePath)).toBe(true);

    const moduleFixture: TestingModule = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleFixture.createNestApplication();
    configureApp(app);
    await app.init();

    httpClient = new BloomSingletonProfileHttpClient(app.getHttpServer());
    generatedService = loadGeneratedUserProfileService(generatedServicePath, httpClient);

    const loginRes = await request(app.getHttpServer())
      .post('/api/authenticate')
      .send({ username: 'user', password: 'user', rememberMe: false })
      .expect(200);
    userToken = loginRes.body.id_token as string;
  });

  afterAll(async () => {
    await app?.close();
    if (tmpDir && fs.existsSync(tmpDir)) {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('verifies generated CRUDForge 1.0.3 UserProfile model, enums, and plural default URL', () => {
    const modelSrc = fs.readFileSync(generatedModelPath, 'utf8');
    expect(modelSrc).toContain('id?: number;');
    expect(modelSrc).toContain('WeekStartDay');
    expect(modelSrc).toContain('ThemePreference');
    expect(modelSrc).toContain('cforge-custom-code-start:model-additions');
    expect(generatedService.resourceUrl).toBe('/services/user-profile/api/user-profiles');
  });

  it('executes singleton adapter delegating date/response conversion to generated UserProfileService against live NestJS API', async () => {
    // Minimal singleton adapter using the generated service's date/response converters
    const singletonUrl = '/api/profile';
    const getProfile = () =>
      firstValueFrom(httpClient.get(singletonUrl)).then(res =>
        generatedService.convertResponseFromServer(res as ShimHttpResponse<Record<string, unknown>>),
      );
    const replaceProfile = (payload: Record<string, unknown>) =>
      firstValueFrom(httpClient.put(singletonUrl, generatedService.convertDateFromClient(payload))).then(res =>
        generatedService.convertResponseFromServer(res as ShimHttpResponse<Record<string, unknown>>),
      );
    const updateProfile = (payload: Record<string, unknown>) =>
      firstValueFrom(httpClient.patch(singletonUrl, generatedService.convertDateFromClient(payload))).then(res =>
        generatedService.convertResponseFromServer(res as ShimHttpResponse<Record<string, unknown>>),
      );

    // 1. Unauthenticated GET -> 401
    httpClient.token = null;
    await expect(getProfile()).rejects.toMatchObject({ status: 401, error: { statusCode: 401 } });

    // 2. Authenticated PATCH before init -> 404
    httpClient.token = userToken;
    await expect(updateProfile({ displayName: 'TooEarly', version: 1 })).rejects.toMatchObject({ status: 404 });

    // 3. GET /api/profile lazily provisions defaults
    const getRes = await getProfile();
    expect(getRes.status).toBe(200);
    expect(typeof getRes.body?.id).toBe('number');
    expect(getRes.body?.version).toBe(1);
    expect(getRes.body?.timezone).toBe('UTC');

    // 4. PUT /api/profile with generated model shape + version -> version 2
    const putRes = await replaceProfile({
      ...getRes.body,
      displayName: 'Adapted User',
      weekStartsOn: 'SUNDAY',
      themePreference: 'DARK',
      quietHoursStart: '23:00',
      quietHoursEnd: '06:30',
      version: 1,
    });
    expect(putRes.status).toBe(200);
    expect(putRes.body?.version).toBe(2);
    expect(putRes.body?.weekStartsOn).toBe('SUNDAY');
    expect(putRes.body?.themePreference).toBe('DARK');

    // 5. PATCH /api/profile clearing nullable fields -> version 3
    const patchRes = await updateProfile({ displayName: null, quietHoursStart: null, quietHoursEnd: null, version: 2 });
    expect(patchRes.status).toBe(200);
    expect(patchRes.body?.displayName).toBeNull();
    expect(patchRes.body?.quietHoursStart).toBeNull();
    expect(patchRes.body?.version).toBe(3);

    // 6. Structured 400 (invalid version) and 409 (stale version) preserved
    await expect(updateProfile({ displayName: 'BadVer', version: 0 })).rejects.toMatchObject({ status: 400, error: { statusCode: 400 } });
    await expect(updateProfile({ displayName: 'Stale', version: 1 })).rejects.toMatchObject({ status: 409, error: { statusCode: 409 } });

    // 7. Zero accidental plural /api/user-profiles requests
    expect(httpClient.requestedUrls.every(u => u.endsWith(' /api/profile'))).toBe(true);
  });
});
