# Bloom — Entity Relationships & Deletion Behavior

- **Project:** Bloom (`MS-Official/Bloom`)
- **Rule:** Every foreign key explicitly defines `ON DELETE` behavior and enforces same-owner integrity at the NestJS service layer (preventing cross-user FK references).

---

## 1. Complete Relationship Matrix

| Parent Table | Child Table | FK Column | Cardinality | `ON DELETE` (Hard Purge) | Soft-Delete Behavior |
| --- | --- | --- | :---: | --- | --- |
| `jhi_user` | `user_profiles` | `owner_id` (UK) | `1 : 0..1` | `CASCADE` | Purged only on full account erasure |
| `jhi_user` | All user-owned tables (22 tables) | `owner_id` | `1 : N` | `CASCADE` | User data purged cleanly on `FULL_ACCOUNT` deletion |
| `life_areas` | `user_profiles` | `default_life_area_id` | `1 : 0..1` | `SET NULL` | Service clears default if life area is soft-deleted |
| `life_areas` | `calendar_events` | `life_area_id` | `1 : N` | `SET NULL` | Events remain intact; unlinked cleanly |
| `life_areas` | `tasks` | `life_area_id` | `1 : N` | `SET NULL` | Tasks remain intact |
| `life_areas` | `goals` | `life_area_id` | `1 : N` | `SET NULL` | Goals remain intact |
| `life_areas` | `habits` | `life_area_id` | `1 : N` | `SET NULL` | Habits remain intact |
| `life_areas` | `journal_entries` | `life_area_id` | `1 : N` | `SET NULL` | Journal entries remain intact |
| `life_areas` | `savings_goals` *(R2)* | `life_area_id` | `1 : N` | `SET NULL` | Savings goals remain intact |
| `goals` | `milestones` | `goal_id` | `1 : N` | `CASCADE` | Soft-deleting a goal soft-deletes its milestones in transaction |
| `goals` | `tasks` | `goal_id` | `1 : N` | `SET NULL` | Linked tasks remain standalone |
| `goals` | `learning_items` *(R2)* | `goal_id` | `1 : N` | `SET NULL` | Learning items remain standalone |
| `tasks` | `tasks` (self-ref) | `parent_task_id` | `1 : N` | `SET NULL` | Subtasks promote cleanly or soft-delete per user option; max depth `<= 2` |
| `habits` | `habit_logs` | `habit_id` | `1 : N` | `CASCADE` | Soft-deleting a habit soft-deletes its logs in transaction |
| `habits` | `routine_steps` *(R2)* | `habit_id` | `1 : N` | `SET NULL` | Routine step remains as standalone step |
| `routines` *(R2)* | `routine_steps` *(R2)* | `routine_id` | `1 : N` | `CASCADE` | Soft-deleting a routine soft-deletes its steps |
| `journal_entries` | `mood_check_ins` | `journal_entry_id` | `1 : N` | `SET NULL` | Mood check-in remains intact if journal entry is deleted |
| `finance_categories` *(R2)* | `financial_transactions` *(R2)* | `category_id` | `1 : N` | `SET NULL` | Transactions preserved as uncategorized |

---

## 2. Polymorphic Reference Handling (`reminders`)

`reminders` uses `(entity_type, entity_id)` to optionally link a reminder to a `TASK`, `CALENDAR_EVENT`, `HABIT`, or `CUSTOM` (where `entity_id IS NULL`):
- **Service-Layer Integrity:** Before creating/updating a linked reminder, `RemindersService` validates that `entityId` exists and belongs to `currentUser.id` via the target module's exported service.
- **Orphan Cleanup:** When a linked `Task`, `CalendarEvent`, or `Habit` is completed or soft-deleted, pending reminders for `(owner_id, entity_type, entity_id)` are automatically marked `CANCELLED`.

## 3. Cross-User FK Protection Rule

Even when a valid UUID is supplied for `lifeAreaId`, `goalId`, `parentTaskId`, `journalEntryId`, or `categoryId`, the service layer MUST verify `referencedRecord.ownerId === currentUser.id`. Foreign IDs belonging to another user are rejected with `404 Not Found`.
