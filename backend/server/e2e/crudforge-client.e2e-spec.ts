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

/**
 * Resolves the pinned CRUDForge 1.0.3 CLI executable without adding generator dependencies
 * to backend/package.json.
 */
function resolveCrudForgeBin(): string {
  if (process.env.BLOOM_CRUDFORGE_BIN && fs.existsSync(process.env.BLOOM_CRUDFORGE_BIN)) {
    return process.env.BLOOM_CRUDFORGE_BIN;
  }
  const candidates = [
    '/opt/homebrew/bin/crudforge',
    '/usr/local/bin/crudforge',
    '/opt/homebrew/lib/node_modules/@team-codeme/crud-forge/cli.js',
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }
  throw new Error('Pinned CRUDForge 1.0.3 CLI not found. Set BLOOM_CRUDFORGE_BIN or install @team-codeme/crud-forge@1.0.3.');
}

class ShimHttpHeaders {
  private readonly map = new Map<string, string>();
  constructor(init?: Record<string, string>) {
    if (init) {
      for (const [k, v] of Object.entries(init)) {
        this.map.set(k.toLowerCase(), v);
      }
    }
  }
  get(name: string): string | null {
    return this.map.get(name.toLowerCase()) ?? null;
  }
}

class ShimHttpParams {
  private readonly entries: Array<[string, string]> = [];
  set(key: string, value: unknown): ShimHttpParams {
    const next = new ShimHttpParams();
    for (const [k, v] of this.entries) {
      if (k !== key) next.entries.push([k, v]);
    }
    next.entries.push([key, String(value)]);
    return next;
  }
  toQueryString(): string {
    if (this.entries.length === 0) return '';
    return `?${this.entries.map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`).join('&')}`;
  }
}

class ShimHttpResponse<T> {
  readonly body: T | null;
  readonly status: number;
  readonly headers: ShimHttpHeaders;
  constructor(init: { body: T | null; status: number; headers?: ShimHttpHeaders }) {
    this.body = init.body;
    this.status = init.status;
    this.headers = init.headers ?? new ShimHttpHeaders();
  }
  clone<U = T>(update: { body?: U | null; headers?: ShimHttpHeaders }): ShimHttpResponse<U> {
    return new ShimHttpResponse<U>({
      body: update.body !== undefined ? update.body : (this.body as unknown as U | null),
      status: this.status,
      headers: update.headers ?? this.headers,
    });
  }
}

/**
 * Minimal Bloom Angular HttpInterceptor + HttpClient test harness that runs the ACTUAL
 * CRUDForge 1.0.3 generated LifeAreaService against the live NestJS HTTP server.
 *
 * Responsibilities mirrored from docs/architecture/crudforge-compatibility.md:
 * 1. Rewrite CRUDForge microservice prefix `/services/<entity>/api/...` -> `/api/...`
 * 2. Attach `Authorization: Bearer <jwt>`
 * 3. Strip CRUDForge `id: null` on POST and read-only audit metadata on POST/PUT so NestJS
 *    `forbidNonWhitelisted: true` accepts payloads cleanly
 * 4. Unwrap Bloom ADR-002 `{ data, meta }` envelope into `body: data` + `X-Total-Count`
 * 5. Preserve structured HTTP 400/401/404/409 `ErrorResponseDto` payloads on errors
 */
class BloomAdaptedHttpClient {
  public token: string | null = null;
  constructor(private readonly server: ReturnType<INestApplication['getHttpServer']>) {}

  private rewriteUrl(url: string): string {
    return url.replace(/^\/services\/[^/]+(\/api\/)/, '$1');
  }

  private sanitizeOutgoingBody(method: 'POST' | 'PUT' | 'PATCH', body: Record<string, unknown> | undefined): Record<string, unknown> {
    if (!body || typeof body !== 'object') return {};
    const copy: Record<string, unknown> = { ...body };
    delete copy.createdBy;
    delete copy.createdDate;
    delete copy.lastModifiedBy;
    delete copy.lastModifiedDate;
    if (method === 'POST' && copy.id === null) {
      delete copy.id;
    }
    return copy;
  }

  private execute(
    method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE',
    url: string,
    body?: Record<string, unknown>,
    options?: { params?: ShimHttpParams },
  ): Observable<ShimHttpResponse<unknown>> {
    return new Observable(subscriber => {
      const targetUrl = `${this.rewriteUrl(url)}${options?.params ? options.params.toQueryString() : ''}`;
      let req = request(this.server)[method.toLowerCase() as 'get' | 'post' | 'put' | 'patch' | 'delete'](targetUrl);
      if (this.token) {
        req = req.set('Authorization', `Bearer ${this.token}`);
      }
      if (method === 'POST' || method === 'PUT' || method === 'PATCH') {
        req = req.send(this.sanitizeOutgoingBody(method, body));
      }

      req
        .then(res => {
          if (res.status >= 400) {
            subscriber.error({ status: res.status, error: res.body });
            return;
          }
          const rawBody = res.body;
          if (
            method === 'GET' &&
            rawBody &&
            typeof rawBody === 'object' &&
            Array.isArray(rawBody.data) &&
            rawBody.meta &&
            typeof rawBody.meta.total === 'number'
          ) {
            subscriber.next(
              new ShimHttpResponse({
                status: res.status,
                body: rawBody.data,
                headers: new ShimHttpHeaders({ 'X-Total-Count': String(rawBody.meta.total) }),
              }),
            );
          } else {
            subscriber.next(new ShimHttpResponse({ status: res.status, body: rawBody }));
          }
          subscriber.complete();
        })
        .catch(err => subscriber.error(err));
    });
  }

  get(url: string, options?: { params?: ShimHttpParams }): Observable<ShimHttpResponse<unknown>> {
    return this.execute('GET', url, undefined, options);
  }
  post(url: string, body: Record<string, unknown>, options?: { params?: ShimHttpParams }): Observable<ShimHttpResponse<unknown>> {
    return this.execute('POST', url, body, options);
  }
  put(url: string, body: Record<string, unknown>, options?: { params?: ShimHttpParams }): Observable<ShimHttpResponse<unknown>> {
    return this.execute('PUT', url, body, options);
  }
  patch(url: string, body: Record<string, unknown>, options?: { params?: ShimHttpParams }): Observable<ShimHttpResponse<unknown>> {
    return this.execute('PATCH', url, body, options);
  }
  delete(url: string, options?: { params?: ShimHttpParams }): Observable<ShimHttpResponse<unknown>> {
    return this.execute('DELETE', url, undefined, options);
  }
}

interface GeneratedLifeAreaServiceInstance {
  resourceUrl: string;
  http: BloomAdaptedHttpClient;
  create(payload: Record<string, unknown>): Observable<ShimHttpResponse<Record<string, unknown>>>;
  update(payload: Record<string, unknown>): Observable<ShimHttpResponse<Record<string, unknown>>>;
  find(id: number): Observable<ShimHttpResponse<Record<string, unknown>>>;
  query(req?: Record<string, unknown>): Observable<ShimHttpResponse<Array<Record<string, unknown>>>>;
  delete(id: number): Observable<ShimHttpResponse<unknown>>;
  convertDateFromClient(entity: Record<string, unknown>): Record<string, unknown>;
  convertResponseFromServer(res: ShimHttpResponse<Record<string, unknown>>): ShimHttpResponse<Record<string, unknown>>;
}

function loadGeneratedLifeAreaService(generatedServicePath: string, httpClient: BloomAdaptedHttpClient): GeneratedLifeAreaServiceInstance {
  const source = fs.readFileSync(generatedServicePath, 'utf8');
  const compiled = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      experimentalDecorators: true,
    },
  }).outputText;

  const dayjsStub = Object.assign(
    (v?: unknown) => ({
      __isDayjs: true,
      value: v,
      toJSON: () => (v instanceof Date ? v.toISOString() : String(v)),
    }),
    { isDayjs: (v: unknown) => Boolean(v && typeof v === 'object' && '__isDayjs' in v) },
  );

  const customRequire = (specifier: string): unknown => {
    if (specifier === '@angular/core') {
      return {
        Injectable: () => (target: unknown) => target,
        inject: () => httpClient,
      };
    }
    if (specifier === '@angular/common/http') {
      return {
        HttpClient: BloomAdaptedHttpClient,
        HttpResponse: ShimHttpResponse,
        HttpParams: ShimHttpParams,
        HttpHeaders: ShimHttpHeaders,
      };
    }
    if (specifier === 'rxjs') return require('rxjs');
    if (specifier === 'rxjs/operators') return require('rxjs/operators');
    if (specifier === 'dayjs/esm') return { __esModule: true, default: dayjsStub };
    if (specifier.endsWith('input-format')) {
      return { normalizeInputFields: (entity: Record<string, unknown>) => ({ ...entity }) };
    }
    if (specifier.endsWith('settings.config')) {
      return { lifeAreaSettings: { fields: [] } };
    }
    if (specifier.endsWith('life-area.model')) {
      return {};
    }
    return require(specifier);
  };

  const mod: { exports: { LifeAreaService?: new () => GeneratedLifeAreaServiceInstance } } = { exports: {} };
  vm.runInNewContext(compiled, { require: customRequire, module: mod, exports: mod.exports }, { filename: generatedServicePath });
  if (!mod.exports.LifeAreaService) {
    throw new Error('Generated LifeAreaService class not found in transpiled module');
  }
  return new mod.exports.LifeAreaService();
}

describe('CRUDForge 1.0.3 Actual Generated LifeArea Client Contract E2E', () => {
  let app: INestApplication;
  let tmpDir: string;
  let generatedServicePath: string;
  let generatedModelPath: string;
  let httpClient: BloomAdaptedHttpClient;
  let generatedService: GeneratedLifeAreaServiceInstance;
  let userToken: string;
  let adminToken: string;

  const loginAs = async (username: string, password: string): Promise<string> => {
    const res = await request(app.getHttpServer()).post('/api/authenticate').send({ username, password, rememberMe: false }).expect(200);
    return res.body.id_token as string;
  };

  beforeAll(async () => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'bloom-crudforge-e2e-'));
    const repoRoot = path.resolve(__dirname, '..', '..', '..');
    const extractScript = path.join(repoRoot, 'backend', 'jdl', 'scripts', 'extract-jdl.mjs');
    const sliceJdlPath = path.join(tmpDir, 'life-area.jdl');

    execFileSync(process.execPath, [extractScript, '--entities', 'LifeArea', '--target', 'crudforge', '--out', sliceJdlPath], {
      cwd: repoRoot,
      stdio: 'pipe',
    });

    const crudforgeBin = resolveCrudForgeBin();
    execFileSync(process.execPath, [crudforgeBin, sliceJdlPath, '--entities-only', '--force'], {
      cwd: tmpDir,
      stdio: 'pipe',
    });

    generatedModelPath = path.join(tmpDir, 'generated-app', 'entities', 'life-area', 'life-area.model.ts');
    generatedServicePath = path.join(tmpDir, 'generated-app', 'entities', 'life-area', 'service', 'life-area.service.ts');
    expect(fs.existsSync(generatedModelPath)).toBe(true);
    expect(fs.existsSync(generatedServicePath)).toBe(true);

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleFixture.createNestApplication();
    configureApp(app);
    await app.init();

    httpClient = new BloomAdaptedHttpClient(app.getHttpServer());
    generatedService = loadGeneratedLifeAreaService(generatedServicePath, httpClient);
    userToken = await loginAs('user', 'user');
    adminToken = await loginAs('admin', 'admin');
  });

  afterAll(async () => {
    await app?.close();
    if (tmpDir && fs.existsSync(tmpDir)) {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('verifies generated CRUDForge 1.0.3 LifeArea model and service defaults before adaptation', () => {
    const modelSrc = fs.readFileSync(generatedModelPath, 'utf8');
    expect(modelSrc).toContain('id?: number;');
    expect(modelSrc).toContain('cforge-custom-code-start:model-additions');
    // Confirm documented CRUDForge 1.0.3 limitation: default service URL has microservice prefix
    expect(generatedService.resourceUrl).toBe('/services/life-area/api/life-areas');
  });

  it('executes actual generated LifeAreaService + Bloom adapter against live NestJS API', async () => {
    // Minimal Bloom extension methods for PATCH, archive, and versioned DELETE
    const partialUpdate = (id: number, patch: Record<string, unknown>) =>
      firstValueFrom(httpClient.patch(`${generatedService.resourceUrl}/${id}`, patch));
    const archive = (id: number, version: number) =>
      firstValueFrom(httpClient.post(`${generatedService.resourceUrl}/${id}/archive`, { version }));
    const deleteWithVersion = (id: number, version: number) =>
      firstValueFrom(httpClient.delete(`${generatedService.resourceUrl}/${id}`, { params: new ShimHttpParams().set('version', version) }));

    // 1. Unauthenticated request via generated query() -> 401
    httpClient.token = null;
    await expect(firstValueFrom(generatedService.query())).rejects.toMatchObject({
      status: 401,
      error: { statusCode: 401 },
    });

    // 2. Authenticated create() using CRUDForge NewLifeArea shape ({ id: null, ... })
    httpClient.token = userToken;
    const createRes = await firstValueFrom(
      generatedService.create({
        id: null,
        name: 'CRUDForge Interop',
        description: 'Generated client verification',
        colorHex: '#10B981',
        icon: 'leaf',
        sortOrder: 1,
        isArchived: false,
      }),
    );
    expect(createRes.status).toBe(201);
    expect(typeof createRes.body?.id).toBe('number');
    expect(createRes.body?.version).toBe(1);
    const createdId = createRes.body?.id as number;

    // 3. Generated query() adapts Bloom { data, meta } envelope -> array body + X-Total-Count header
    const listRes = await firstValueFrom(generatedService.query({ page: 0, size: 10 }));
    expect(listRes.status).toBe(200);
    expect(listRes.headers.get('X-Total-Count')).toBe('1');
    expect(Array.isArray(listRes.body)).toBe(true);
    expect(listRes.body?.[0]?.id).toBe(createdId);
    expect(listRes.body?.[0]?.version).toBe(1);

    // 4. Generated find(id) returns numeric ID and preserves version
    const findRes = await firstValueFrom(generatedService.find(createdId));
    expect(findRes.status).toBe(200);
    expect(findRes.body?.id).toBe(createdId);
    expect(findRes.body?.version).toBe(1);

    // 5. Generated update() (PUT) echoes id + version -> version 2
    const putRes = await firstValueFrom(
      generatedService.update({
        ...findRes.body,
        name: 'CRUDForge Updated',
        version: 1,
      }),
    );
    expect(putRes.status).toBe(200);
    expect(putRes.body?.name).toBe('CRUDForge Updated');
    expect(putRes.body?.version).toBe(2);

    // 6. Adapted PATCH with version 2 -> version 3
    const patchRes = await partialUpdate(createdId, { description: 'Patched via adapter', version: 2 });
    expect(patchRes.status).toBe(200);
    expect((patchRes.body as Record<string, unknown>).version).toBe(3);

    // 7. Stale version via generated update() preserves structured 409 ErrorResponseDto
    await expect(
      firstValueFrom(
        generatedService.update({
          id: createdId,
          name: 'Stale PUT',
          version: 1,
        }),
      ),
    ).rejects.toMatchObject({
      status: 409,
      error: { statusCode: 409, error: 'Conflict' },
    });

    // 8. Raw unversioned generated delete(id) is rejected with structured 400 ErrorResponseDto
    await expect(firstValueFrom(generatedService.delete(createdId))).rejects.toMatchObject({
      status: 400,
      error: { statusCode: 400 },
    });

    // 9. Adapted archive(id, 3) -> isArchived: true, version 4
    const archiveRes = await archive(createdId, 3);
    expect(archiveRes.status).toBe(200);
    expect((archiveRes.body as Record<string, unknown>).isArchived).toBe(true);
    expect((archiveRes.body as Record<string, unknown>).version).toBe(4);

    // 10. Cross-user access via generated find(id) -> 404
    httpClient.token = adminToken;
    await expect(firstValueFrom(generatedService.find(createdId))).rejects.toMatchObject({
      status: 404,
      error: { statusCode: 404 },
    });

    // 11. Adapted versioned delete(id, 4) -> 204, subsequent find(id) -> 404
    httpClient.token = userToken;
    const delRes = await deleteWithVersion(createdId, 4);
    expect(delRes.status).toBe(204);
    await expect(firstValueFrom(generatedService.find(createdId))).rejects.toMatchObject({
      status: 404,
      error: { statusCode: 404 },
    });
  });
});
