# Estimation Tracker — Backend Tasks (001-backend)

Derived from `specs/001-backend/plan.md`. Each task is sized to be
completable in under 30 minutes and ordered so every task's dependencies
appear earlier in the list. `FR` references link back to
`specs/001-backend/spec.md`.

## Phase A — Schema (`db/schema.cds`)

- [X] **T001** Define `System` entity (`cuid`, `name` mandatory). *~10 min.* BE-FR-1. Depends on: —
- [X] **T002** Define `Activity` entity (`cuid`, `name`, `description`, `defaultOrder`). *~10 min.* BE-FR-3. Depends on: —
- [X] **T003** Define `Interface` entity (`name`, `description`, `integrationPattern` enum, `status` enum, `source`/`destination`/`middleware` associations to `System`). *~20 min.* BE-FR-6, BE-FR-7, BE-FR-8. Depends on: T001
- [X] **T004** Define `InterfaceComplexity` entity (composition under `Interface`; `complexity` enum; `assumptions`; `totalEstimateDays` default 0, `@readonly`). *~15 min.* BE-FR-10, BE-FR-12. Depends on: T003
- [X] **T005** Define `ActivityEstimate` entity (composition under `InterfaceComplexity`; `activity` association; `estimateDays` with `@assert.range`). *~15 min.* BE-FR-14, BE-FR-16. Depends on: T002, T004
- [X] **T006** Remove the old flat `Estimation` entity draft from `db/schema.cds`. *~5 min.* Depends on: T001–T005
- [X] **T007** Run `cds compile db/schema.cds`; fix any syntax/reference errors. *~10 min.* Depends on: T006

## Phase B — Service definition (`srv/`)

- [X] **T008** Create `srv/catalog-service.cds` with `CatalogService` projections `Systems`, `Activities`, `Interfaces` (compositions auto-expose `complexities`/`activityEstimates`). *~15 min.* BE-FR-6, BE-FR-10, BE-FR-14. Depends on: T007
- [X] **T009** Mark `totalEstimateDays` `@readonly` on the service projection. *~5 min.* BE-FR-18. Depends on: T008
- [X] **T010** Smoke test with `cds watch`: confirm the service starts and `$metadata` exposes all five entities correctly. *~10 min.* Depends on: T008, T009

## Phase C — System / Activity referential integrity

- [X] **T011** Implement `BEFORE DELETE` handler on `System`: reject if referenced by any `Interface` as source, destination, or middleware. *~25 min.* BE-FR-2. Depends on: T008
- [X] **T012** Write `test/system.test.js`: CRUD + delete-in-use rejection. *~20 min.* BE-FR-1, BE-FR-2. Depends on: T011
- [X] **T013** Implement `BEFORE DELETE` handler on `Activity`: reject if referenced by any `ActivityEstimate`. *~20 min.* BE-FR-5. Depends on: T008
- [X] **T014** Write `test/activity.test.js`: CRUD incl. ad hoc creation + delete-in-use rejection. *~20 min.* BE-FR-3, BE-FR-4, BE-FR-5. Depends on: T013
- [X] **T029** Implement `BEFORE CREATE/UPDATE` handler on `System`: reject (HTTP 400) a `name` already used by another System. *~20 min.* BE-FR-1. Depends on: T008
- [X] **T030** Add a duplicate-name rejection case (create and update) to `test/system.test.js`. *~10 min.* BE-FR-1. Depends on: T012, T029

## Phase D — Interface behavior

- [X] **T015** Write `test/interface.test.js`: create with full & minimal (no middleware) payload, invalid source/destination rejected, inactive interface stays readable. *~25 min.* BE-FR-6, BE-FR-7, BE-FR-8, BE-FR-9. Depends on: T008

## Phase E — Complexity uniqueness

- [X] **T016** Implement `BEFORE CREATE/UPDATE` handler on `InterfaceComplexity`: reject a duplicate `complexity` level under the same `interface`. *~25 min.* BE-FR-11. Depends on: T008
- [X] **T017** Write `test/interfaceComplexity.test.js`: create per level, duplicate rejected, `assumptions` round-trip. *~20 min.* BE-FR-10, BE-FR-11, BE-FR-12. Depends on: T016

## Phase F — Activity estimate uniqueness & validation

- [x] **T018** Implement `BEFORE CREATE/UPDATE` handler on `ActivityEstimate`: reject a duplicate `activity` under the same `interfaceComplexity`. *~25 min.* BE-FR-15. Depends on: T008
- [x] **T019** Write `test/activityEstimate.test.js`: create/read, duplicate rejected, non-positive `estimateDays` rejected. *~20 min.* BE-FR-14, BE-FR-15, BE-FR-16. Depends on: T018

## Phase G — `totalEstimateDays` maintenance

- [x] **T020** Implement shared recompute function: sum `estimateDays` for a given `interfaceComplexity` and write it back. *~20 min.* BE-FR-17. Depends on: T008
- [x] **T021** Wire `AFTER CREATE` on `ActivityEstimate` to call the recompute function. *~10 min.* BE-FR-17. Depends on: T020
- [x] **T022** Wire `AFTER UPDATE` on `ActivityEstimate` to call the recompute function. *~10 min.* BE-FR-17. Depends on: T020
- [x] **T023** Wire `AFTER DELETE` on `ActivityEstimate` to call the recompute function. *~10 min.* BE-FR-17. Depends on: T020
- [x] **T024** Ensure a client-supplied `totalEstimateDays` on `InterfaceComplexity` is ignored. Satisfied by `@readonly`: CAP silently drops the value on POST/PATCH/PUT and nested inserts, so no handler is needed. *~15 min.* BE-FR-18. Depends on: T008
- [x] **T025** Write `test/totalEstimateDays.test.js`: recompute on create/update/delete, zero-estimates case, client value ignored. *~25 min.* BE-FR-17, BE-FR-18, BE-FR-19. Depends on: T021, T022, T023, T024

## Phase H — Cascade delete

- [x] **T026** Add a cascade-delete case to `test/interfaceComplexity.test.js`: deleting an `InterfaceComplexity` removes its `ActivityEstimate` rows. *~10 min.* BE-FR-13. Depends on: T017
- [x] **T027** Add a cascade-delete case to `test/interface.test.js`: deleting an `Interface` removes its `InterfaceComplexity` and `ActivityEstimate` rows. *~10 min.* BE-FR-20. Depends on: T015

## Phase I — Full suite

- [x] **T028** Run the full `node --test` suite; fix any failures. *~20 min.* All FRs. Depends on: T012, T014, T030, T015, T017, T019, T025, T026, T027

## Functional requirement → task index

| FR | Task(s) |
|---|---|
| BE-FR-1 | T001, T012, T029, T030 |
| BE-FR-2 | T011, T012 |
| BE-FR-3 | T002, T014 |
| BE-FR-4 | T014 |
| BE-FR-5 | T013, T014 |
| BE-FR-6 | T003, T008, T015 |
| BE-FR-7 | T003, T015 |
| BE-FR-8 | T003, T015 |
| BE-FR-9 | T003, T015 |
| BE-FR-10 | T004, T008, T017 |
| BE-FR-11 | T016, T017 |
| BE-FR-12 | T004, T017 |
| BE-FR-13 | T026 |
| BE-FR-14 | T005, T008, T019 |
| BE-FR-15 | T018, T019 |
| BE-FR-16 | T005, T019 |
| BE-FR-17 | T020, T021, T022, T023, T025 |
| BE-FR-18 | T004, T009, T024, T025 |
| BE-FR-19 | T025 |
| BE-FR-20 | T027 |
