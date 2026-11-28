# Bloom — Entity-Relationship Diagrams (ERD)

- **Project:** Bloom (`MS-Official/Bloom`)
- **Notation:** Mermaid `erDiagram` (Conceptual + Domain-Specific Logical ERDs)
- **Note:** All new tables include `owner_id` (FK → `jhi_user.id`), `version`, audit columns (`created_by`, `created_date`, `last_modified_by`, `last_modified_date`), and `deleted_at` (soft delete).

---

## 1. Conceptual ERD (High-Level Across All 16 Domains)

```mermaid
erDiagram
    JHI_USER ||--o| USER_PROFILE : "has preferences"
    JHI_USER ||--o{ LIFE_AREA : "organizes"
    JHI_USER ||--o{ DAILY_PLAN : "plans day"
    JHI_USER ||--o{ CALENDAR_EVENT : "schedules"
    JHI_USER ||--o{ TASK : "manages"
    JHI_USER ||--o{ GOAL : "pursues"
    JHI_USER ||--o{ HABIT : "cultivates"
    JHI_USER ||--o{ ROUTINE : "builds (R2)"
    JHI_USER ||--o{ JOURNAL_ENTRY : "writes"
    JHI_USER ||--o{ MOOD_CHECK_IN : "logs"
    JHI_USER ||--o{ HEALTH_METRIC_LOG : "tracks (R2)"
    JHI_USER ||--o{ ACTIVITY_SESSION : "records (R2)"
    JHI_USER ||--o{ FINANCE_CATEGORY : "budgets (R2)"
    JHI_USER ||--o{ FINANCIAL_TRANSACTION : "records (R2)"
    JHI_USER ||--o{ SAVINGS_GOAL : "saves for (R2)"
    JHI_USER ||--o{ LEARNING_ITEM : "studies (R2)"
    JHI_USER ||--o{ CAREER_MILESTONE : "achieves (R2)"
    JHI_USER ||--o{ REMINDER : "sets optional"
    JHI_USER ||--o{ DATA_EXPORT_REQUEST : "exports"
    JHI_USER ||--o{ DATA_DELETION_REQUEST : "deletes"
    JHI_USER ||--o{ SYNC_CHECKPOINT : "syncs device (R2)"

    LIFE_AREA ||--o{ CALENDAR_EVENT : "categorizes"
    LIFE_AREA ||--o{ TASK : "categorizes"
    LIFE_AREA ||--o{ GOAL : "categorizes"
    LIFE_AREA ||--o{ HABIT : "categorizes"
    LIFE_AREA ||--o{ JOURNAL_ENTRY : "categorizes"
    LIFE_AREA ||--o{ SAVINGS_GOAL : "categorizes"

    GOAL ||--o{ MILESTONE : "contains"
    GOAL ||--o{ TASK : "breaks into"
    GOAL ||--o{ LEARNING_ITEM : "supported by"
    TASK ||--o{ TASK : "subtasks"
    HABIT ||--o{ HABIT_LOG : "logged in"
    ROUTINE ||--o{ ROUTINE_STEP : "composed of"
    HABIT ||--o{ ROUTINE_STEP : "optional link"
    JOURNAL_ENTRY ||--o{ MOOD_CHECK_IN : "linked reflection"
    FINANCE_CATEGORY ||--o{ FINANCIAL_TRANSACTION : "classifies"
```

---

## 2. Logical ERD — Identity, Profile & Life Areas (Domains 1–3)

```mermaid
erDiagram
    jhi_user {
        serial id PK
        varchar login UK
        varchar email
        varchar password
        boolean activated
        varchar langKey
    }
    jhi_authority {
        varchar name PK
    }
    jhi_user_authorities_jhi_authority {
        int jhiUserId PK,FK
        varchar jhiAuthorityName PK,FK
    }
    user_profiles {
        uuid id PK
        int owner_id UK,FK
        varchar display_name
        varchar timezone
        varchar locale
        varchar week_starts_on
        varchar theme_preference
        boolean gentle_mode_enabled
        boolean notifications_enabled
        varchar quiet_hours_start
        varchar quiet_hours_end
        uuid default_life_area_id FK
        int version
        timestamptz deleted_at
    }
    life_areas {
        uuid id PK
        int owner_id FK
        varchar name
        text description
        varchar color_hex
        varchar icon
        int sort_order
        boolean is_archived
        int version
        timestamptz deleted_at
    }

    jhi_user ||--o{ jhi_user_authorities_jhi_authority : "has"
    jhi_authority ||--o{ jhi_user_authorities_jhi_authority : "assigned"
    jhi_user ||--o| user_profiles : "owns"
    jhi_user ||--o{ life_areas : "owns"
    life_areas ||--o| user_profiles : "default area"
```

---

## 3. Logical ERD — Planning, Tasks, Goals & Habits (Domains 4–7)

```mermaid
erDiagram
    daily_plans {
        uuid id PK
        int owner_id FK
        date plan_date
        text top_focus_note
        varchar energy_expectation
        text reflection_note
        int version
        timestamptz deleted_at
    }
    calendar_events {
        uuid id PK
        int owner_id FK
        uuid life_area_id FK
        varchar title
        text description
        varchar event_type
        timestamptz start_at
        timestamptz end_at
        boolean is_all_day
        varchar timezone
        varchar flexibility_level
        varchar recurrence_rule
        int version
        timestamptz deleted_at
    }
    goals {
        uuid id PK
        int owner_id FK
        uuid life_area_id FK
        varchar title
        text description
        text motivation_why
        varchar status
        date target_date
        smallint progress_percent
        int version
        timestamptz deleted_at
    }
    milestones {
        uuid id PK
        int owner_id FK
        uuid goal_id FK
        varchar title
        text description
        date target_date
        varchar status
        int sort_order
        timestamptz completed_at
        int version
        timestamptz deleted_at
    }
    tasks {
        uuid id PK
        int owner_id FK
        uuid life_area_id FK
        uuid goal_id FK
        uuid parent_task_id FK
        varchar title
        text description
        varchar status
        varchar priority
        varchar effort_level
        date due_date
        date scheduled_date
        timestamptz completed_at
        int version
        timestamptz deleted_at
    }
    habits {
        uuid id PK
        int owner_id FK
        uuid life_area_id FK
        varchar title
        text description
        varchar frequency_type
        smallint target_days_per_week
        varchar preferred_time_of_day
        varchar cue_note
        boolean is_paused
        int version
        timestamptz deleted_at
    }
    habit_logs {
        uuid id PK
        int owner_id FK
        uuid habit_id FK
        date log_date
        varchar status
        text note
        int version
        timestamptz deleted_at
    }
    routines {
        uuid id PK
        int owner_id FK
        varchar title
        varchar routine_type
        text description
        varchar preferred_start_time
        boolean is_active
        int version
        timestamptz deleted_at
    }
    routine_steps {
        uuid id PK
        int owner_id FK
        uuid routine_id FK
        uuid habit_id FK
        varchar title
        smallint estimated_minutes
        int sort_order
        int version
        timestamptz deleted_at
    }

    goals ||--o{ milestones : "has"
    goals ||--o{ tasks : "linked"
    tasks ||--o{ tasks : "parent_task_id"
    habits ||--o{ habit_logs : "logs"
    routines ||--o{ routine_steps : "steps"
    habits ||--o{ routine_steps : "optional"
```

---

## 4. Logical ERD — Journaling, Wellbeing & Health (Domains 8–10)

```mermaid
erDiagram
    journal_entries {
        uuid id PK
        int owner_id FK
        uuid life_area_id FK
        date entry_date
        varchar title
        text content
        varchar entry_type
        text prompt_text
        jsonb tags
        boolean is_pinned
        int version
        timestamptz deleted_at
    }
    mood_check_ins {
        uuid id PK
        int owner_id FK
        uuid journal_entry_id FK
        timestamptz checked_in_at
        smallint mood_level
        smallint energy_level
        smallint stress_level
        jsonb emotion_tags
        text trigger_note
        text coping_note
        int version
        timestamptz deleted_at
    }
    health_metric_logs {
        uuid id PK
        int owner_id FK
        varchar metric_type
        numeric value_numeric
        varchar unit
        timestamptz recorded_at
        text note
        int version
        timestamptz deleted_at
    }
    activity_sessions {
        uuid id PK
        int owner_id FK
        varchar activity_type
        varchar title
        int duration_minutes
        varchar intensity
        timestamptz started_at
        text note
        int version
        timestamptz deleted_at
    }

    journal_entries ||--o{ mood_check_ins : "optional link"
```

---

## 5. Logical ERD — Finance, Career, Reminders, Privacy & Sync (Domains 11–13, 15–16)

```mermaid
erDiagram
    finance_categories {
        uuid id PK
        int owner_id FK
        varchar name
        varchar category_type
        varchar color_hex
        varchar icon
        numeric monthly_budget_limit
        boolean is_archived
        int version
        timestamptz deleted_at
    }
    financial_transactions {
        uuid id PK
        int owner_id FK
        uuid category_id FK
        varchar transaction_type
        numeric amount_decimal
        char currency_code
        date transaction_date
        varchar description
        varchar merchant
        boolean is_recurring
        int version
        timestamptz deleted_at
    }
    savings_goals {
        uuid id PK
        int owner_id FK
        uuid life_area_id FK
        varchar title
        numeric target_amount
        numeric current_amount
        char currency_code
        date target_date
        varchar status
        int version
        timestamptz deleted_at
    }
    learning_items {
        uuid id PK
        int owner_id FK
        uuid goal_id FK
        varchar title
        varchar item_type
        varchar provider_or_source
        varchar status
        smallint progress_percent
        date target_date
        text notes
        int version
        timestamptz deleted_at
    }
    career_milestones {
        uuid id PK
        int owner_id FK
        varchar title
        varchar category
        date occurred_on
        text description
        varchar external_url
        int version
        timestamptz deleted_at
    }
    reminders {
        uuid id PK
        int owner_id FK
        varchar title
        text message
        timestamptz remind_at
        varchar repeat_rule
        varchar channel
        varchar status
        timestamptz snoozed_until
        varchar entity_type
        uuid entity_id
        boolean is_optional
        int version
        timestamptz deleted_at
    }
    data_export_requests {
        uuid id PK
        int owner_id FK
        varchar status
        varchar format
        timestamptz requested_at
        timestamptz completed_at
        timestamptz expires_at
        varchar storage_key
    }
    data_deletion_requests {
        uuid id PK
        int owner_id FK
        varchar scope
        varchar status
        timestamptz requested_at
        timestamptz scheduled_purge_at
        timestamptz completed_at
        text reason
    }
    sync_checkpoints {
        uuid id PK
        int owner_id FK
        varchar device_id
        varchar device_name
        varchar platform
        timestamptz last_synced_at
        varchar last_sync_cursor
    }

    finance_categories ||--o{ financial_transactions : "classifies"
```
