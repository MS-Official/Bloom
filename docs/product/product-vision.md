# Bloom — Product Vision

- **Product:** Bloom (`MS-Official/Bloom`)
- **Status:** Proposed — Pending Product Owner Approval
- **Target Platforms:** Backend-first NestJS/PostgreSQL API; future cross-platform Ionic Angular + Capacitor client (Web, iOS, Android)

---

## 1. Vision Statement

**Bloom** is a private-by-default, gentle personal life management platform designed to help individuals organize their daily plans, tasks, goals, habits, reflections, wellbeing, health, finances, and career growth without anxiety, guilt, or performative productivity pressure.

## 2. The Problem with Conventional Productivity Tools

Most personal productivity and habit apps optimize for engagement through punitive mechanics:
- **Streak anxiety:** Missing a single day resets months of progress, triggering abandonment.
- **Notification overload:** Aggressive nudges and red badges create constant low-grade stress.
- **Fragmented life context:** Tasks, calendar events, journals, mood logs, health, and finances live in disconnected silos.
- **Privacy trade-offs:** Sensitive mental health, journal, and financial records are often monetized or weakly isolated.

## 3. Bloom's Core Design Principles

1. **Gentle & Non-Punitive by Default:** No mandatory streaks, no shaming missed-day counters, no competitive productivity scores or leaderboards. Progress is framed around rolling consistency, reflection, and manageable next steps.
2. **Flexible Planning:** Plans adapt to human energy levels (`LOW`, `MEDIUM`, `HIGH`). Tasks can be gently deferred without penalty; habits can be paused or logged as `PARTIAL` or `SKIPPED_GENTLY`.
3. **Optional, Calm Reminders:** All reminders are opt-in, respect user-configured quiet hours, and support easy snoozing or dismissal.
4. **Privacy-First Architecture:** Every personal record is private by default. User ownership is strictly enforced at both the NestJS service layer and PostgreSQL query layer. Users retain full data portability (export) and explicit deletion rights.
5. **Holistic Yet Uncluttered:** 16 modular life domains share a unified backbone (`LifeArea`, `DailyPlan`, `Dashboard`) while allowing users to engage only with the areas they need.

## 4. Target Audience

- Individuals seeking a calm, all-in-one personal companion for daily planning, wellbeing, and long-term growth.
- People overwhelmed by rigid enterprise task managers or gamified habit trackers.
- Privacy-conscious users who want transparent ownership and cross-device offline access to their personal life data.

## 5. Strategic Delivery Approach

- **Backend-First:** Design, build, test, and stabilize the NestJS + TypeORM + PostgreSQL Modular Monolith and OpenAPI 3.0 contract first.
- **Incremental Scope:** Deliver a cohesive, calm **MVP** (Identity, Profile, Life Areas, Planning, Tasks, Goals, Habits, Journaling, Mood, Optional Reminders, Gentle Dashboard, Privacy Controls), followed by **Release 2** (Routines, Health & Fitness, Personal Finance, Career & Education, Offline Sync & Push Delivery).
- **CRUDForge-Aligned:** Validate frontend generation compatibility with `@team-codeme/crud-forge@1.0.3` early via a single-entity spike (`LifeArea`) before scaling.
