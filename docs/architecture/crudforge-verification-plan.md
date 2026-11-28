# Bloom — Evidence-Based CRUDForge Verification Plan

- **Project:** Bloom (`MS-Official/Bloom`)
- **Inspected Package:** `@team-codeme/crud-forge@1.0.3` (`/opt/homebrew/lib/node_modules/@team-codeme/crud-forge`)
- **Purpose:** Resolve `VQ-1` through `VQ-8` using direct source-code evidence (zero assumptions) and define the Stage 1 compatibility spike using `LifeArea`.

---

## 1. Evidence-Based Resolution of VQ-1 through VQ-8

All findings below were verified directly from the installed `@team-codeme/crud-forge@1.0.3` source code and EJS templates:

| ID | Question | Verified Behavior in `@team-codeme/crud-forge@1.0.3` | Source Evidence | Impact & Action for Bloom |
| --- | --- | --- | --- | --- |
| **VQ-1** | Pagination response format | Expects **raw JSON array body** (`HttpResponse<IEntity[]>`) + **`X-Total-Count`** HTTP response header. Does **NOT** parse `{ data, meta }` envelopes natively. | `_entity_-list.component.ts.ejs:306-307`, `_entity_.service.ts.ejs:34,101` | **High impact on AD-2:** Either use header-based pagination (`X-Total-Count` + CORS `exposedHeaders`) OR add an Angular `HttpInterceptor` to unwrap `{ data, meta }` into `body` + `X-Total-Count`. |
| **VQ-2** | Page indexing | **`0`-based** (`page: 0`, `size: 20`). | `_entity_-list.component.ts.ejs:295-296`, `_entity_.service.ts.ejs:74-75` | **Compatible** with Bloom's existing `PageRequest` (`page=0`, `size=20`). |
| **VQ-3** | Primary key type | **Hardcodes `id?: number`** in models, `find(id: number)`, `delete(id: number)`, and calls `Number(id)` in list/drawer routes. | `_entity_.model.ts.ejs:27`, `_entity_.service.ts.ejs:61,104`, `_entity_-list.component.ts.ejs:275,342` | **Critical impact on AD-1:** Passing a UUID `string` into `Number(id)` yields `NaN`. Must either patch/adapt `id: string` in generated entity files/templates during the spike OR decide on numeric PKs (PO decision ADR-001). |
| **VQ-4** | Update HTTP verb | Generates **`PUT ${resourceUrl}/${payload.id}`** (`POST`, `PUT /:id`, `GET /:id`, `GET /`, `DELETE /:id`). Does **NOT** emit a `PATCH` method in `_entity_.service.ts.ejs`. | `_entity_.service.ts.ejs:48,58,68,101,110` | **Compatible:** Bloom backend will implement both `PUT /:id` (for CRUDForge) and `PATCH /:id` (for partial mobile updates). |
| **VQ-5** | Filtering & sorting syntax | Uses **JHipster Criteria** query params (`${field}.contains`, `${parent}Id.equals`, `query=...`) and `sort=field,asc\|desc`. | `_entity_-list.component.ts.ejs:247,297`, `_entity_.service.ts.ejs:84` | Support flat params AND/OR JHipster `.equals`/`.contains` aliases in Bloom's shared query parser (`src/common/`). |
| **VQ-6** | Relation representation | Models relations as **nested objects** (`parent?: IParent \| null`, `items?: IItem[] \| null`) on both read and write payloads. | `_entity_.model.ts.ejs:57`, `_entity_-form.service.ts.ejs:90` | Backend DTOs should accept scalar `lifeAreaId` AND optionally normalize nested `{ id }` relation objects (or adapt in Angular service merge zones). |
| **VQ-7** | Auth provider & login contract | Supports only **`auth.provider: none \| keycloak`**. Does **NOT** generate JHipster JWT (`POST /api/authenticate` → `{ id_token }`) auth services. | `config/default-config.yml:174-175`, `src/config/auth-config.js:3` | Run CRUDForge with **`auth.provider: none`** and wire Bloom's own Angular `AuthService` + `HttpInterceptor` to `POST /api/authenticate` and `GET /api/account`. |
| **VQ-8** | Input format & UI framework | Parses **JDL / GDL** schemas (`jdl-parser.js`, `gdl-parser.js`), **NOT OpenAPI/Swagger JSON**. Generates **Angular 21 + Angular Material (Fuse)**, **NOT Ionic Angular**. URL pattern is `${baseUrl}/${toKebabCase(entity.name)}s` (naive `+ 's'` pluralization). | `README.md:25`, `config/default-config.yml:9-10,87`, `_entity_.service.ts.ejs:39` | Maintain OpenAPI 3.0 as runtime contract + companion `.jdl`/`.gdl` for CRUDForge; use `--mode entity-only` to generate models/services into the Ionic Angular + Capacitor app; avoid entity names whose naive `+ 's'` plural breaks English spelling (e.g. `LifeArea` → `life-areas` works cleanly; `Category` → `categorys` would mismatch `categories`!). |

---

## 2. Representative Spike Entity: `LifeArea`

**Why `LifeArea` is ideal for the Stage 1 CRUDForge spike:**
- Small, flat entity (`name`, `description`, `colorHex`, `icon`, `sortOrder`, `isArchived`, audit fields).
- Zero child dependencies (depends only on `User` via `owner_id`).
- Clean kebab-plural URL (`/api/life-areas` matches CRUDForge's `${toKebabCase('LifeArea')}s`!).
- Exercises all critical integration points: JWT auth header, `owner_id` isolation, pagination (`X-Total-Count` vs. envelope), PK type (`UUID` vs. `number`), `PUT /:id`, validation error display (`ErrorResponseDto`), and soft delete (`DELETE /:id`).

## 3. Stage 1 Verification Spike Procedure (Executed After PO Approval)

1. Implement `LifeAreasModule` on the NestJS backend with full unit + E2E tests and OpenAPI annotations.
2. Author a minimal `life-area.jdl` schema matching `LifeArea` (`@EnableAudit`).
3. Run `crudforge generate life-area.jdl <temp-spike-dir> --mode entity-only --yes` (with `auth.provider: none`).
4. Verify in a dry-run spike (outside production frontend repo):
   - Model `id` handling (confirm UUID adapter vs. integer decision from ADR-001).
   - List pagination against live NestJS `/api/life-areas` (confirm header vs. envelope adapter from ADR-002).
   - `POST`, `PUT /:id`, `GET /:id`, `DELETE /:id`, and `400` validation error handling.
5. Lock the verified conventions into `src/common/` before implementing Milestones M2–M4.
