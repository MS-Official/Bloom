# Bloom — GitHub Issues Plan (`MS-Official/Bloom`)

- **Project:** Bloom (`MS-Official/Bloom`)
- **Rule:** Issue #1 (`Backend Security and Stabilization`) already exists — **do not duplicate Issue #1**. Create the issues below sequentially only after Product Owner approves Phase 4 requirements and database design.

---

## Proposed GitHub Issues (Post-Issue #1)

| Planned Order | Proposed Title | Milestone | Labels | Backlog Ref |
| :---: | --- | --- | --- | --- |
| **#2** | `chore(backend): create shared common kernel, ErrorResponseDto, and upgraded ValidationPipe` | M0 | `backend`, `architecture`, `mvp` | BL-01 |
| **#3** | `fix(api): fix HeaderUtil pagination, CORS exposedHeaders, OpenAPI annotations, and add openapi:export` | M0 | `backend`, `api`, `crudforge`, `mvp` | BL-02 |
| **#4** | `security(backend): add helmet, rate limiting, protect GET /api/users (AD-5), and add CI workflow` | M0 | `backend`, `security`, `ci`, `mvp` | BL-03 |
| **#5** | `feat(life-areas): implement LifeAreasModule (CRUD, archive, migration, tests)` | M1 | `backend`, `feature`, `mvp` | BL-04 |
| **#6** | `spike(crudforge): validate @team-codeme/crud-forge@1.0.3 compatibility using LifeArea` | M1 | `crudforge`, `spike`, `mvp` | BL-05 |
| **#7** | `feat(profile): implement ProfileModule (UserProfile preferences, timezone, quiet hours)` | M1 | `backend`, `feature`, `mvp` | BL-06 |
| **#8** | `feat(goals): implement GoalsModule (Goal, Milestone, transactional progress calculation)` | M2 | `backend`, `feature`, `mvp` | BL-07 |
| **#9** | `feat(tasks): implement TasksModule (Task, subtasks, complete and gentle defer actions)` | M2 | `backend`, `feature`, `mvp` | BL-08 |
| **#10** | `feat(habits): implement HabitsModule (Habit, HabitLog, non-punitive consistency summary)` | M3 | `backend`, `feature`, `mvp` | BL-09 |
| **#11** | `feat(planning): implement PlanningModule (CalendarEvent, DailyPlan, combined daily agenda)` | M2 | `backend`, `feature`, `mvp` | BL-10 |
| **#12** | `feat(journal): implement JournalModule (JournalEntry, tags, pinning, prompts)` | M3 | `backend`, `feature`, `privacy`, `mvp` | BL-11 |
| **#13** | `feat(wellbeing): implement WellbeingModule (MoodCheckIn, optional journal link, trends)` | M3 | `backend`, `feature`, `privacy`, `mvp` | BL-12 |
| **#14** | `feat(reminders): implement RemindersModule (opt-in reminders, quiet hours, snooze/dismiss)` | M3 | `backend`, `feature`, `mvp` | BL-13 |
| **#15** | `feat(dashboard): implement DashboardModule (gentle today overview and weekly summary)` | M4 | `backend`, `feature`, `mvp` | BL-14 |
| **#16** | `feat(privacy): implement PrivacyModule (JSON/CSV data export and permanent deletion workflows)` | M4 | `backend`, `security`, `privacy`, `mvp` | BL-15 |
| **#17** | `chore(release): freeze MVP OpenAPI 3.0 & JDL schemas and run full MVP verification` | M4 | `backend`, `release`, `crudforge`, `mvp` | BL-16 |
| **#18** | `feat(routines): add Routine and RoutineStep support to HabitsModule` | M6 | `backend`, `feature`, `release-2` | BL-17 |
| **#19** | `feat(health): implement HealthModule (HealthMetricLog, ActivitySession, summaries)` | M6 | `backend`, `feature`, `privacy`, `release-2` | BL-18 |
| **#20** | `feat(finance): implement FinanceModule (FinanceCategory, FinancialTransaction, SavingsGoal)` | M6 | `backend`, `feature`, `privacy`, `release-2` | BL-19 |
| **#21** | `feat(career): implement CareerModule (LearningItem, CareerMilestone)` | M6 | `backend`, `feature`, `release-2` | BL-20 |
| **#22** | `feat(sync): implement SyncModule (SyncCheckpoint, delta pull, optimistic version push)` | M7 | `backend`, `feature`, `offline`, `release-2` | BL-21 |
| **#23** | `feat(auth,notifications): email-verified activation/reset and Capacitor push delivery` | M7 | `backend`, `security`, `release-2` | BL-22 |

---

## Standard Issue Acceptance Template

Every implementation issue above must satisfy before closing:
- Explicit reversible TypeORM migration (`up` & `down`) tested on clean PostgreSQL.
- `owner_id` isolation enforced in service + DB queries (`404` on cross-user access).
- OpenAPI 3.0 annotations complete (`@ApiTags`, `@ApiBearerAuth`, `@ApiOperation`, `@ApiResponse` including errors).
- Jest unit tests + Supertest E2E tests (`>= 85%` coverage) and `npm audit --omit=dev` = `0 vulnerabilities`.
