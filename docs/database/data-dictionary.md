# Bloom — Database Data Dictionary

- **Project:** Bloom (`MS-Official/Bloom`)
- **Common Inherited Columns (`AuditableOwnedEntity`):** Unless noted otherwise, every new business table includes:
  - `id` (`uuid`, PK, NOT NULL, default `gen_random_uuid()`)
  - `owner_id` (`integer`, FK → `jhi_user(id)`, NOT NULL)
  - `version` (`integer`, NOT NULL, default `1`)
  - `created_by` (`varchar(100)`, NULL)
  - `created_date` (`timestamptz`, NOT NULL, default `now()`)
  - `last_modified_by` (`varchar(100)`, NULL)
  - `last_modified_date` (`timestamptz`, NOT NULL, default `now()`)
  - `deleted_at` (`timestamptz`, NULL)

---

## 1. Shared Enum Definitions

| Enum Name | Allowed Values |
| --- | --- |
| `WeekStartDay` | `MONDAY`, `SUNDAY` |
| `ThemePreference` | `SYSTEM`, `LIGHT`, `DARK` |
| `EventType` | `PERSONAL`, `WORK`, `HEALTH`, `SOCIAL`, `FOCUS`, `OTHER` |
| `FlexibilityLevel` | `FIXED`, `FLEXIBLE`, `OPTIONAL` |
| `EnergyLevel` | `LOW`, `MEDIUM`, `HIGH` |
| `TaskStatus` | `TODO`, `IN_PROGRESS`, `DONE`, `DEFERRED`, `ARCHIVED` |
| `TaskPriority` | `LOW`, `MEDIUM`, `HIGH` |
| `EffortLevel` | `QUICK`, `MODERATE`, `DEEP` |
| `GoalStatus` | `ACTIVE`, `PAUSED`, `COMPLETED`, `ARCHIVED` |
| `MilestoneStatus` | `PENDING`, `COMPLETED` |
| `HabitFrequencyType` | `DAILY`, `WEEKLY`, `FLEXIBLE` |
| `TimeOfDay` | `MORNING`, `AFTERNOON`, `EVENING`, `ANYTIME` |
| `HabitLogStatus` | `COMPLETED`, `PARTIAL`, `SKIPPED_GENTLY` |
| `RoutineType` | `MORNING`, `EVENING`, `WIND_DOWN`, `CUSTOM` |
| `JournalEntryType` | `FREEFORM`, `GRATITUDE`, `REFLECTION`, `PROMPTED` |
| `HealthMetricType` | `SLEEP_HOURS`, `WATER_ML`, `STEPS`, `WEIGHT_KG`, `HEART_RATE_BPM`, `MINDFUL_MINUTES` |
| `ActivityType` | `WALK`, `RUN`, `YOGA`, `STRENGTH`, `CYCLING`, `SWIM`, `STRETCH`, `OTHER` |
| `ActivityIntensity` | `GENTLE`, `MODERATE`, `VIGOROUS` |
| `FinanceCategoryType` | `INCOME`, `EXPENSE`, `SAVINGS` |
| `TransactionType` | `INCOME`, `EXPENSE`, `TRANSFER` |
| `SavingsGoalStatus` | `ACTIVE`, `PAUSED`, `COMPLETED` |
| `LearningItemType` | `COURSE`, `BOOK`, `CERTIFICATION`, `SKILL`, `PROJECT` |
| `LearningStatus` | `PLANNED`, `IN_PROGRESS`, `PAUSED`, `COMPLETED` |
| `CareerMilestoneCategory` | `ROLE`, `ACHIEVEMENT`, `FEEDBACK`, `PORTFOLIO`, `NETWORKING` |
| `ReminderChannel` | `IN_APP`, `PUSH`, `EMAIL` |
| `ReminderStatus` | `SCHEDULED`, `SENT`, `DISMISSED`, `SNOOZED`, `CANCELLED` |
| `ReminderEntityType` | `TASK`, `CALENDAR_EVENT`, `HABIT`, `CUSTOM` |
| `ExportStatus` | `PENDING`, `PROCESSING`, `COMPLETED`, `FAILED`, `EXPIRED` |
| `ExportFormat` | `JSON`, `CSV` |
| `DeletionScope` | `SOFT_DELETED_PURGE`, `FULL_ACCOUNT` |
| `DeletionStatus` | `PENDING`, `SCHEDULED`, `COMPLETED`, `CANCELLED` |
| `DevicePlatform` | `IOS`, `ANDROID`, `WEB` |

---

## 2. Table Definitions (Domain-Specific Columns)

### Domain 2: `user_profiles` `[MVP]`
| Column | Type | Nullable | Default | Constraints / Notes |
| --- | --- | :---: | --- | --- |
| `owner_id` | `integer` | No | — | UNIQUE FK → `jhi_user(id)` |
| `display_name` | `varchar(120)` | Yes | `NULL` | User-chosen display name |
| `bio` | `varchar(500)` | Yes | `NULL` | Short private note |
| `timezone` | `varchar(64)` | No | `'UTC'` | Valid IANA timezone |
| `locale` | `varchar(16)` | No | `'en'` | BCP-47 locale |
| `week_starts_on` | `varchar(16)` | No | `'MONDAY'` | `WeekStartDay` |
| `theme_preference` | `varchar(16)` | No | `'SYSTEM'` | `ThemePreference` |
| `gentle_mode_enabled` | `boolean` | No | `true` | Emphasizes calm copy & flexible pacing |
| `notifications_enabled` | `boolean` | No | `true` | Global reminder opt-in |
| `quiet_hours_start` | `varchar(5)` | Yes | `'22:00'` | Strict 24h `HH:mm`; `CHECK` paired with `quiet_hours_end` and `start <> end` |
| `quiet_hours_end` | `varchar(5)` | Yes | `'07:00'` | Strict 24h `HH:mm`; `CHECK` paired with `quiet_hours_start` and `start <> end` |
| `default_life_area_id` | `integer` | Yes | `NULL` | Indexed FK → `life_areas(id)` `ON DELETE SET NULL` (cleared transactionally on soft-delete) |

### Domain 3: `life_areas` `[MVP — Spike]`
| Column | Type | Nullable | Default | Constraints / Notes |
| --- | --- | :---: | --- | --- |
| `name` | `varchar(80)` | No | — | Unique per `(owner_id, lower(name))` where `deleted_at IS NULL` |
| `description` | `varchar(500)` | Yes | `NULL` | Optional description |
| `color_hex` | `varchar(7)` | Yes | `'#4F46E5'` | Regex `^#[0-9A-Fa-f]{6}$` |
| `icon` | `varchar(50)` | Yes | `NULL` | Icon identifier |
| `sort_order` | `integer` | No | `0` | Display ordering |
| `is_archived` | `boolean` | No | `false` | Hides from active pickers without deleting |

### Domain 4: `calendar_events` & `daily_plans` `[MVP]`
**`calendar_events`:** `title` (`varchar(160)`, NOT NULL), `description` (`text`, NULL), `event_type` (`varchar(32)`, default `'PERSONAL'`), `start_at` (`timestamptz`, NOT NULL), `end_at` (`timestamptz`, NOT NULL, `CHECK (end_at >= start_at)`), `is_all_day` (`boolean`, default `false`), `timezone` (`varchar(64)`, default `'UTC'`), `location` (`varchar(200)`, NULL), `flexibility_level` (`varchar(16)`, default `'FLEXIBLE'`), `recurrence_rule` (`varchar(255)`, NULL), `life_area_id` (`uuid`, NULL, FK → `life_areas(id)`).

**`daily_plans`:** `plan_date` (`date`, NOT NULL, unique per `(owner_id, plan_date)` where `deleted_at IS NULL`), `top_focus_note` (`varchar(500)`, NULL), `energy_expectation` (`varchar(16)`, NULL, `EnergyLevel`), `reflection_note` (`text`, NULL).

### Domain 5: `tasks` `[MVP]`
`title` (`varchar(200)`, NOT NULL), `description` (`text`, NULL), `status` (`varchar(24)`, default `'TODO'`, `TaskStatus`), `priority` (`varchar(16)`, default `'MEDIUM'`, `TaskPriority`), `effort_level` (`varchar(16)`, default `'MODERATE'`, `EffortLevel`), `due_date` (`date`, NULL), `scheduled_date` (`date`, NULL), `completed_at` (`timestamptz`, NULL), `parent_task_id` (`uuid`, NULL, FK → `tasks(id)` `ON DELETE SET NULL`), `life_area_id` (`uuid`, NULL, FK → `life_areas(id)`), `goal_id` (`uuid`, NULL, FK → `goals(id)`).

### Domain 6: `goals` & `milestones` `[MVP]`
**`goals`:** `title` (`varchar(160)`, NOT NULL), `description` (`text`, NULL), `motivation_why` (`text`, NULL), `status` (`varchar(24)`, default `'ACTIVE'`, `GoalStatus`), `target_date` (`date`, NULL), `progress_percent` (`smallint`, default `0`, `CHECK (0..100)`), `life_area_id` (`uuid`, NULL, FK → `life_areas(id)`).

**`milestones`:** `goal_id` (`uuid`, NOT NULL, FK → `goals(id)` `ON DELETE CASCADE`), `title` (`varchar(160)`, NOT NULL), `description` (`text`, NULL), `target_date` (`date`, NULL), `status` (`varchar(24)`, default `'PENDING'`, `MilestoneStatus`), `sort_order` (`integer`, default `0`), `completed_at` (`timestamptz`, NULL).

### Domain 7: `habits`, `habit_logs` `[MVP]` & `routines`, `routine_steps` `[R2]`
**`habits`:** `title` (`varchar(160)`, NOT NULL), `description` (`text`, NULL), `frequency_type` (`varchar(16)`, default `'FLEXIBLE'`), `target_days_per_week` (`smallint`, default `3`, `CHECK (1..7)`), `preferred_time_of_day` (`varchar(16)`, default `'ANYTIME'`), `cue_note` (`varchar(240)`, NULL), `is_paused` (`boolean`, default `false`), `life_area_id` (`uuid`, NULL, FK → `life_areas(id)`).

**`habit_logs`:** `habit_id` (`uuid`, NOT NULL, FK → `habits(id)` `ON DELETE CASCADE`), `log_date` (`date`, NOT NULL, unique per `(owner_id, habit_id, log_date)` where `deleted_at IS NULL`), `status` (`varchar(24)`, NOT NULL, `HabitLogStatus`), `note` (`varchar(500)`, NULL).

**`routines` `[R2]`:** `title` (`varchar(120)`, NOT NULL), `routine_type` (`varchar(24)`, default `'CUSTOM'`), `description` (`text`, NULL), `preferred_start_time` (`varchar(5)`, NULL), `is_active` (`boolean`, default `true`).

**`routine_steps` `[R2]`:** `routine_id` (`uuid`, NOT NULL, FK → `routines(id)` `ON DELETE CASCADE`), `habit_id` (`uuid`, NULL, FK → `habits(id)` `ON DELETE SET NULL`), `title` (`varchar(160)`, NOT NULL), `estimated_minutes` (`smallint`, NULL, `CHECK (> 0)`), `sort_order` (`integer`, default `0`).

### Domain 8: `journal_entries` `[MVP]` *(Tier 2 Sensitive)*
`entry_date` (`date`, NOT NULL), `title` (`varchar(200)`, NULL), `content` (`text`, NOT NULL), `entry_type` (`varchar(24)`, default `'FREEFORM'`, `JournalEntryType`), `prompt_text` (`varchar(500)`, NULL), `tags` (`jsonb`/`simple-json`, default `'[]'`), `is_pinned` (`boolean`, default `false`), `life_area_id` (`uuid`, NULL, FK → `life_areas(id)`).

### Domain 9: `mood_check_ins` `[MVP]` *(Tier 2 Sensitive)*
`checked_in_at` (`timestamptz`, NOT NULL, default `now()`), `mood_level` (`smallint`, NOT NULL, `CHECK (1..5)`), `energy_level` (`smallint`, NULL, `CHECK (1..5)`), `stress_level` (`smallint`, NULL, `CHECK (1..5)`), `emotion_tags` (`jsonb`/`simple-json`, default `'[]'`), `trigger_note` (`varchar(500)`, NULL), `coping_note` (`varchar(500)`, NULL), `journal_entry_id` (`uuid`, NULL, FK → `journal_entries(id)` `ON DELETE SET NULL`).

### Domain 10: `health_metric_logs` & `activity_sessions` `[R2]` *(Tier 2 Sensitive)*
**`health_metric_logs`:** `metric_type` (`varchar(32)`, NOT NULL), `value_numeric` (`numeric(10,2)`, NOT NULL, `CHECK (>= 0)`), `unit` (`varchar(24)`, NOT NULL), `recorded_at` (`timestamptz`, NOT NULL), `note` (`varchar(500)`, NULL).

**`activity_sessions`:** `activity_type` (`varchar(24)`, NOT NULL), `title` (`varchar(160)`, NULL), `duration_minutes` (`integer`, NOT NULL, `CHECK (> 0)`), `intensity` (`varchar(16)`, default `'GENTLE'`), `started_at` (`timestamptz`, NOT NULL), `note` (`varchar(500)`, NULL).

### Domain 11: `finance_categories`, `financial_transactions`, `savings_goals` `[R2]` *(Tier 2 Sensitive)*
**`finance_categories`:** `name` (`varchar(80)`, NOT NULL, unique per active `(owner_id, lower(name))`), `category_type` (`varchar(16)`, NOT NULL), `color_hex` (`varchar(7)`, NULL), `icon` (`varchar(50)`, NULL), `monthly_budget_limit` (`numeric(12,2)`, NULL, `CHECK (>= 0)`), `is_archived` (`boolean`, default `false`).

**`financial_transactions`:** `category_id` (`uuid`, NULL, FK → `finance_categories(id)` `ON DELETE SET NULL`), `transaction_type` (`varchar(16)`, NOT NULL), `amount_decimal` (`numeric(12,2)`, NOT NULL, `CHECK (> 0)`), `currency_code` (`char(3)`, NOT NULL, default `'USD'`), `transaction_date` (`date`, NOT NULL), `description` (`varchar(240)`, NULL), `merchant` (`varchar(120)`, NULL), `is_recurring` (`boolean`, default `false`).

**`savings_goals`:** `title` (`varchar(160)`, NOT NULL), `target_amount` (`numeric(12,2)`, NOT NULL, `CHECK (> 0)`), `current_amount` (`numeric(12,2)`, NOT NULL, default `0`, `CHECK (>= 0)`), `currency_code` (`char(3)`, NOT NULL, default `'USD'`), `target_date` (`date`, NULL), `status` (`varchar(24)`, default `'ACTIVE'`), `life_area_id` (`uuid`, NULL, FK → `life_areas(id)`).

### Domain 12: `learning_items` & `career_milestones` `[R2]`
**`learning_items`:** `title` (`varchar(180)`, NOT NULL), `item_type` (`varchar(24)`, NOT NULL), `provider_or_source` (`varchar(160)`, NULL), `status` (`varchar(24)`, default `'PLANNED'`), `progress_percent` (`smallint`, default `0`, `CHECK (0..100)`), `target_date` (`date`, NULL), `notes` (`text`, NULL), `goal_id` (`uuid`, NULL, FK → `goals(id)` `ON DELETE SET NULL`).

**`career_milestones`:** `title` (`varchar(180)`, NOT NULL), `category` (`varchar(24)`, NOT NULL), `occurred_on` (`date`, NOT NULL), `description` (`text`, NULL), `external_url` (`varchar(500)`, NULL).

### Domain 13: `reminders` `[MVP]`
`title` (`varchar(160)`, NOT NULL), `message` (`varchar(500)`, NULL), `remind_at` (`timestamptz`, NOT NULL), `repeat_rule` (`varchar(255)`, NULL), `channel` (`varchar(16)`, default `'IN_APP'`), `status` (`varchar(24)`, default `'SCHEDULED'`), `snoozed_until` (`timestamptz`, NULL), `entity_type` (`varchar(24)`, default `'CUSTOM'`), `entity_id` (`uuid`, NULL), `is_optional` (`boolean`, default `true`).

### Domain 15: `data_export_requests` & `data_deletion_requests` `[MVP]` *(No soft-delete; immutable audit trail)*
**`data_export_requests`:** `id` (`uuid`), `owner_id` (`integer`), `status` (`varchar(24)`), `format` (`varchar(16)`), `requested_at` (`timestamptz`), `completed_at` (`timestamptz`, NULL), `expires_at` (`timestamptz`, NULL), `storage_key` (`varchar(255)`, NULL).

**`data_deletion_requests`:** `id` (`uuid`), `owner_id` (`integer`), `scope` (`varchar(32)`), `status` (`varchar(24)`), `requested_at` (`timestamptz`), `scheduled_purge_at` (`timestamptz`, NULL), `completed_at` (`timestamptz`, NULL), `reason` (`varchar(500)`, NULL).

### Domain 16: `sync_checkpoints` `[R2]` *(No soft-delete)*
`id` (`uuid`), `owner_id` (`integer`), `device_id` (`varchar(128)`, NOT NULL, unique per `(owner_id, device_id)`), `device_name` (`varchar(120)`, NULL), `platform` (`varchar(16)`, NOT NULL), `last_synced_at` (`timestamptz`, NOT NULL), `last_sync_cursor` (`varchar(128)`, NULL).
