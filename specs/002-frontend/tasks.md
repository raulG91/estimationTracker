# Estimation Tracker — Frontend Tasks (002-frontend)

Derived from `specs/002-frontend/plan.md`:
- Each task should take under 30 minutes.
- Tasks are ordered so that every task's dependencies come earlier in the
  list.
- Requirement IDs refer to `specs/002-frontend/spec.md` (FE-) and
  `specs/001-backend/spec.md` (BE-).

"Walk" tasks are manual checks in the browser (`cds watch`), signed in as
`maintainer` unless the task says otherwise. Each one confirms standard
Fiori elements behaviour and needs no code.

## Phase A — Code lists (backend prerequisite, plan Phase 0)

- [x] **T001** Define `InterfaceStatuses`, `IntegrationPatterns`, `ComplexityLevels` and `Phases` in `db/schema.cds` on `sap.common.CodeList`, each with `key code` set to the enum values. *~20 min.* BE-FR-38. Depends on: —
- [x] **T002** Add the unmanaged associations `statusInfo`, `patternInfo`, `complexityInfo` and `phaseInfo`, each on `<field> = code`, without changing the existing fields. *~15 min.* BE-FR-38. Depends on: T001
- [x] **T003** Add one CSV per code list to `db/data/` with the English labels. *~15 min.* BE-FR-38, FE-NFR-3. Depends on: T001
- [x] **T004** Expose the four code lists as `@readonly` in `srv/catalog-service.cds`. Run `cds compile srv --to edmx` and check that the entities and associations are present. *~15 min.* BE-FR-38. Depends on: T002, T003
- [x] **T005** Probe in the scratchpad (`cds.test`) which status code CAP returns for a write to a `@readonly` code list, as `maintainer` and as `viewer`. Record the code in BE-FR-38. *~15 min.* BE-FR-38. Depends on: T004
- [x] **T006** Write `test/codeLists.test.js`: `viewer` reads the labels, and create, update and delete are rejected with the code from T005. *~25 min.* BE-FR-38. Depends on: T005
- [x] **T007** Add to `test/codeLists.test.js`: the codes of each code list match the enum values in `cds.model`, and `status` still rejects invalid values. *~20 min.* BE-FR-38, BE-FR-29. Depends on: T006
- [x] **T008** Run the full `node --test` suite and fix any failures. *~10 min.* BE-FR-1–BE-FR-38. Depends on: T007

## Phase B — App skeletons and shared annotations (plan Phase 2)

- [x] **T009** Create the `app/interfaces/webapp` skeleton:
  - `Component.js`
  - `manifest.json`: non-draft, with ListReport and ObjectPage routes for `Interfaces`
  - `index.html`: UI5 from the CDN, Horizon theme
  - `i18n/i18n.properties`

  *~25 min.* FE-FR-1, FE-NFR-4. Depends on: T004
- [x] **T010** Create the `app/masterdata/webapp` skeleton the same way, with a single `Systems` List Report for now. *~20 min.* FE-FR-1. Depends on: T004
- [x] **T011** Create:
  - `app/services.cds`
  - `app/common.cds`
  - `app/interfaces/annotations.cds`
  - `app/masterdata/annotations.cds`
  - `_i18n/i18n.properties`

  Check that `cds watch` lists both apps and that they load. *~15 min.* FE-NFR-3. Depends on: T009, T010
- [x] **T012** In `app/common.cds`, add `@title: '{i18n>…}'` labels for every element of every exposed entity, with English texts in `_i18n/i18n.properties`. *~25 min.* FE-NFR-2, FE-NFR-3, FE-NFR-5. Depends on: T011
- [x] **T013** Add `@Common.ValueList` on `Systems` and `@Common.Text: <assoc>.name` (`#TextOnly`) for `source`, `destination` and `middleware`. *~20 min.* FE-FR-14, FE-FR-20, FE-EC-27. Depends on: T011
- [x] **T014** Add `@Common.Text` (code-list `name`, `#TextOnly`) and `@Common.ValueListWithFixedValues` for `status`, `integrationPattern`, `complexity` and `phase`. *~25 min.* FE-FR-8, FE-FR-22, FE-FR-30, FE-FR-41, FE-FR-42. Depends on: T004, T011
- [x] **T015** Add a value list on `Activities` (columns: name, phase) and `@Common.Text` (activity name) for `ActivityEstimate.activity`. *~15 min.* FE-FR-23. Depends on: T014

## Phase C — Navigation skeleton (enough for the spikes)

- [x] **T016** Add `@UI.LineItem` on `Interfaces` (name, source, destination, middleware, status) and `@UI.HeaderInfo`. Leave out pattern and description. *~15 min.* FE-FR-4, FE-FR-5. Depends on: T013, T014
- [x] **T017** Interface Object Page: a "General" `@UI.FieldGroup` with integration pattern, status, source, destination, middleware and description, plus `@UI.Facets`. *~20 min.* FE-FR-10, FE-FR-14, FE-EC-20. Depends on: T016
- [x] **T018** Levels table:
  - `@UI.LineItem` on `InterfaceComplexity` (complexity, assumptions, `totalEstimateDays`)
  - a facet on `complexities`
  - `@UI.PresentationVariant` sorted by `complexityOrder`

  *~20 min.* FE-FR-11, FE-FR-25, FE-EC-1. Depends on: T017
- [x] **T019** Level sub-object page:
  - a route for `Interfaces/complexities` in `manifest.json`
  - `@UI.HeaderInfo` and a `@UI.FieldGroup` (complexity, assumptions, total)
  - an estimates table (`@UI.LineItem`: activity, phase, `estimateDays`)

  *~25 min.* FE-FR-12, FE-FR-25. Depends on: T015, T018

## Phase D — Spikes (plan Phase 1)

- [x] **T020** S1: the level page has its own Edit/Save/Cancel, and Save sends only that page's changes in one `$batch` change set (check in dev tools). *~25 min.* FE-FR-17, FE-FR-43. Depends on: T019
  - **Outcome (2026-11-13): failed.** With non-draft OData V4, Fiori elements shows no Edit button: it needs `Common.DraftRoot` or sticky sessions. Decision: switch to draft editing (BE-FR-28 changed, plan.md "Spike outcomes"). Phase D0 below enables it.

## Phase D0 — Draft enablement (after S1, BE-FR-28)

- [x] **T051** Add `@odata.draft.enabled` to `CatalogService.Interfaces`, `Systems` and `Activities` in `srv/catalog-service.cds`. Check that `$metadata` has `Common.DraftRoot` and that the Interface Object Page now shows **Edit**. *~10 min.* BE-FR-28, FE-FR-16. Depends on: T020
- [x] **T052** Add the mocked user `maintainer2` (role Maintainer) to `package.json`, for the lock tests. *~5 min.* BE-FR-26. Depends on: T051
- [x] **T053** Adapt `interface`, `interfaceComplexity`, `activityEstimate` and `totalEstimateDays` tests: create saved entries with `IsActiveEntity: true` on root POSTs, including those in `$batch` bodies, then fix any remaining failures one by one. *~30 min.* BE-FR-6–BE-FR-20. Depends on: T051
- [x] **T054** Adapt the `system`, `activity`, `codeLists` and `authorization` tests the same way. In `authorization.test.js`, add: `viewer` gets 403 on `draftEdit` and on creating a draft. *~30 min.* BE-FR-1–BE-FR-5, BE-FR-22–BE-FR-25, BE-FR-38. Depends on: T052
- [x] **T055** Write `test/draft.test.js` part 1. Each case goes through draft, edit and Save:
  - create an Interface with levels and estimates, and check the totals
  - edit an estimate, and check that the total is recalculated on Save
  - discard keeps the saved version

  *~25 min.* BE-FR-17, BE-FR-28. Depends on: T053
- [x] **T056** `test/draft.test.js` part 2. On Save:
  - a duplicate level or Activity is rejected, and the draft is kept
  - a swap is rejected
  - delete + re-add of the same Activity is allowed
  - delete + re-add of the same level replaces it and removes its estimates

  *~25 min.* BE-FR-11, BE-FR-15. Depends on: T055
- [x] **T057** `test/draft.test.js` part 3:
  - `maintainer2` gets 409 while `maintainer` has a draft open
  - a System used only by an unsaved draft can be deleted, and that draft's Save is then rejected

  *~20 min.* BE-FR-28, FE-EC-7, FE-EC-28. Depends on: T052, T055
- [x] **T058** Run the full `node --test` suite and fix any failures. *~10 min.* BE-FR-1–BE-FR-38. Depends on: T053, T054, T056, T057
- [x] **T059** S8 (FE-OQ-5): how is the level of a new row entered in a draft? Check in dev tools what inline creation sends. Then try option A (creation dialog) and, if needed, option B (draft-aware field control plus a backend rule for BE-FR-32). Record the decision in the spec. *~30 min.* FE-FR-22, FE-OQ-5, BE-FR-32. Depends on: T051
  - **Outcome (2026-11-13): passed, with the standard default.** Create on the levels table shows a pop-up for the immutable level, then opens the level page. Save keeps the level. Never set `Inline` or `CreationRow` for this table. No manifest or backend change (plan.md "Spike outcomes", S8).

## Phase D — Spikes, continued (re-scoped for draft)

- [x] **T021** S2: deleting a level row in edit mode asks for confirmation, removes the row from the draft, and deletes it from the saved data only on Save. *~20 min.* FE-FR-29. Depends on: T018, T051
- [x]  **T022** S3:
  - Leaving an Interface with an unsaved draft offers to keep or discard it.
  - Opening a level while editing stays in the same draft, with no dialog.
  - The level page is editable but has no Save of its own.
  - A level not saved yet can be opened and get estimates.

  *~25 min.* FE-FR-19, FE-FR-43, FE-EC-22, FE-EC-23. Depends on: T019, T051
- [x] **T023** S4: after a Save, check that the level total refreshes on the level page and in the levels table. Add `@Common.SideEffects` on `InterfaceComplexity` (source `activityEstimates`, target `totalEstimateDays`) only if it doesn't. *~25 min.* FE-FR-26, FE-EC-13. Depends on: T019, T051
- [x] **T024** S5: clearing the pattern sends `null`, not `""`. Man-days are checked when you leave the field (decimals, range), and text fields are limited to `MaxLength`. *~20 min.* FE-FR-41, FE-EC-5, FE-EC-26. Depends on: T017, T019
- **T025** (S6) moved to Phase H, after T041 (2026-11-13): the spike needs the Master Data columns and tabs first.
- [x] **T026** S7: note what the `guest` user sees when the app is opened. *~10 min.* FE-EC-11. Depends on: T009
- [x] **T027** Record the outcomes of S2–S5, S7 and S8 in `plan.md` and the spec (S1 is already recorded; S6 is recorded by T025). For each failed spike, add a controller-extension task here and a note under FE-NFR-7. *~20 min.* FE-NFR-7. Depends on: T021–T024, T026, T059

## Phase E — Interface List Report (plan Phase 3)

- [x] **T028** Add `@UI.SelectionFields: [source_ID, destination_ID, status]`. Check that the search box searches the name, and set no default sort. *~15 min.* FE-FR-6, FE-FR-7, FE-FR-8, FE-OQ-3. Depends on: T014, T016
- [x] **T029** Walk:
  - Active and Inactive rows are both shown.
  - Selecting a row opens the Object Page.
  - A filter with no match shows the empty state.

  *~10 min.* FE-FR-6, FE-FR-9, FE-EC-8. Depends on: T028

## Phase F — Interface Object Page editing (plan Phase 4)

- [] **T030** Set Create from the List Report to `creationMode: NewPage`. Check that status starts as Active, that the pattern is optional, and that a new Interface with levels and estimates is stored with one Save. *~20 min.* FE-FR-15, FE-FR-30, FE-FR-31, FE-FR-41. Depends on: T017, T027, T058
- [x] **T031** Keep the standard creation mode for the levels table: a pop-up for the level, then the level page. Do not set `Inline` (T059). Check that the level is kept after Save and a page refresh, that existing rows show the level read-only in edit mode, and that a new level shows 0.00. *~20 min.* FE-FR-15, FE-FR-21, FE-FR-22, FE-FR-27, FE-EC-16. Depends on: T018, T027, T059
  - **Outcome (2026-11-13): passed.** The level was kept after Save and a refresh, it was read-only on existing rows in Edit, and a new level showed 0.00. No configuration needed. Done before T027, because T059 had already settled the creation mode.
- [x] **T032** Walk Edit/Save/Discard on the Interface page:
  - Save stores the header, levels and estimates together.
  - Discard drops the draft, and discarding a create stores nothing.
  - Leaving with an unsaved draft offers keep or discard. A kept draft is still there on return.
  - Status saves like any other field, also on Inactive Interfaces.
  - While `maintainer` has a draft open, `maintainer2` (in a private browser window) can't edit, and the reason is shown.

  *~25 min.* FE-FR-3, FE-FR-16, FE-FR-17, FE-FR-18, FE-FR-19, FE-FR-32, FE-FR-40, FE-EC-7, FE-EC-12, FE-EC-22. Depends on: T030, T031
- [x] **T033** Walk deletes: an Interface (with confirmation, children removed, also when Inactive) and a level (with confirmation, removed on Save). *~15 min.* FE-FR-28, FE-FR-29, FE-FR-40. Depends on: T031
- [x] **T034** Walk backend rejections:
  - a duplicate level is rejected
  - deleting a level and re-adding the same level replaces it: its estimates are removed and its total is 0.00
  - the same System in several roles is allowed

  *~15 min.* FE-EC-3, FE-EC-10, FE-EC-24, FE-FR-37. Depends on: T032

## Phase G — Level page (plan Phase 5)

- [x] **T035** Add `@UI.PresentationVariant` on the estimates, sorted by `activity/phase` then `activity/name`. Show the phase column as text. *~15 min.* FE-FR-13. Depends on: T014, T019
- [x] **T036** Set inline creation for estimates, using the Activity value list. Check that man-days show and accept two decimals. *~20 min.* FE-FR-23, FE-FR-43, FE-NFR-6, FE-EC-5. Depends on: T027, T035
- [x] **T037** Walk totals:
  - While editing, the last saved total is shown.
  - The total updates after Save, and the levels table shows it too.
  - An empty level shows 0.00.
  - 11 × 999.99 shows 10,999.89.

  *~25 min.* FE-FR-26, FE-FR-27, FE-EC-2, FE-EC-13, FE-EC-19, FE-EC-21. Depends on: T023, T036
- [x] **T038** Walk backend rejections:
  - a duplicate Activity is rejected
  - swapping two Activities is rejected
  - deleting a line and re-adding the same Activity succeeds

  *~15 min.* FE-EC-4, FE-EC-14, FE-EC-17, FE-EC-25. Depends on: T036

## Phase H — Master Data app (plan Phase 6)

- [x] **T039** Make the Master Data List Report multi-view in `manifest.json` (`views.paths`), with:
  - a qualified `@UI.SelectionPresentationVariant` on each entity
  - Object Page routes
  - `navigation` settings

  *~25 min.* FE-FR-1, FE-FR-33, FE-FR-34. Depends on: T012, T027
- [x] **T040** Systems: `@UI.LineItem` (name), `@UI.HeaderInfo` and a "name" `@UI.FieldGroup` on the Object Page. *~15 min.* FE-FR-33. Depends on: T039
- [x] **T041** Activities: `@UI.LineItem` (name, description, phase as text) sorted by phase, and an Object Page with a phase dropdown. *~20 min.* FE-FR-34, FE-FR-42. Depends on: T014, T039
- [x] **T025** S6 (moved here 2026-11-13): in the Master Data List Report, check the two tabs, Systems and Activities. Each tab's Create opens the right Object Page, and selecting a row opens the right Object Page. Record the outcome in `plan.md` "Spike outcomes" and in the spec. If it fails, the fallback is two separate apps under one launchpad group, which needs an FE-FR-1 spec update. *~15 min.* FE-FR-35, FE-FR-36. Depends on: T039, T040, T041
- [x] **T042** Walk CRUD on both tabs:
  - create, discard a create, edit and delete
  - deleting a record that is in use is rejected
  - a duplicate or space-padded name is rejected
  - the Interface app's value help cannot create Systems

  *~25 min.* FE-FR-35, FE-FR-36, FE-EC-6, FE-EC-12, FE-EC-18. Depends on: T025, T040, T041

## Phase I — Entry points and cross-cutting checks (plan Phase 7)

- [x] **T043** Write `app/launchpage.html`: a local launchpad sandbox with two tiles, Interface Catalog and Master Data. *~25 min.* FE-FR-1, FE-NFR-4. Depends on: T009, T039
- [x] **T044** Walk messages:
  - Empty required fields are marked and block the Save.
  - Success toasts are shown.
  - A backend message is shown unchanged and the input is kept.
  - An empty (deleted) reference shows as empty.

  *~20 min.* FE-FR-37, FE-FR-38, FE-FR-39, FE-EC-27. Depends on: T034, T038, T042
- [x] **T045** Walk as `viewer`, with FE-OQ-4's interim behaviour:
  - Reading works.
  - Every write is rejected with 403 and the message is shown.
  - A direct link opens in display mode.
  - The level page is read-only.

  *~20 min.* FE-FR-2, FE-FR-37, FE-EC-9, FE-EC-15. Depends on: T043
- [x] **T046** Walk at desktop, tablet and phone sizes (dev tools), with keyboard only, and with a screen reader spot-check. *~20 min.* FE-NFR-1, FE-NFR-5. Depends on: T043
- [x] **T047** Text audit: no literal UI text in annotations or manifests, and all texts in English. *~15 min.* FE-NFR-2, FE-NFR-3. Depends on: T042, T043

## Phase J — Verification

- [x] **T048** Write `specs/002-frontend/test-script.md` part 1: one step for each FE-FR. *~25 min.* All FE-FR. Depends on: T044–T047
- [x] **T049** Add `test-script.md` part 2: one step for each FE-EC and FE-NFR. *~25 min.* All FE-EC, FE-NFR. Depends on: T048
- [x] **T050** Final run:
  - `node --test`
  - `cds compile srv --to edmx`: check the annotations
  - the test script as `maintainer`, `viewer` and `guest`
  - update the spec status

  *~25 min.* All. Depends on: T049

## Requirement → task index

| Requirement | Task(s) |
|---|---|
| FE-FR-1 | T009, T010, T039, T043 |
| FE-FR-2 | T045 |
| FE-FR-3 | T032, T042 |
| FE-FR-4, FE-FR-5 | T016 |
| FE-FR-6 | T028, T029 |
| FE-FR-7 | T028 |
| FE-FR-8 | T014, T028 |
| FE-FR-9 | T029 |
| FE-FR-10 | T017 |
| FE-FR-11 | T018 |
| FE-FR-12 | T019 |
| FE-FR-13 | T035 |
| FE-FR-14 | T013, T017 |
| FE-FR-15 | T030, T031 |
| FE-FR-16, FE-FR-18 | T032, T051 |
| FE-FR-17 | T020, T032, T055 |
| FE-FR-19 | T022, T032 |
| FE-FR-20 | T013 |
| FE-FR-21 | T031 |
| FE-FR-22 | T014, T031, T059 |
| FE-FR-23 | T015, T036 |
| FE-FR-25 | T018, T019 |
| FE-FR-26 | T023, T037 |
| FE-FR-27 | T031, T037 |
| FE-FR-28 | T033 |
| FE-FR-29 | T021, T033 |
| FE-FR-30, FE-FR-31 | T014, T030 |
| FE-FR-32 | T032 |
| FE-FR-33 | T039, T040 |
| FE-FR-34 | T039, T041 |
| FE-FR-35, FE-FR-36 | T025, T042 |
| FE-FR-37 | T034, T044, T045 |
| FE-FR-38, FE-FR-39 | T044 |
| FE-FR-40 | T032, T033 |
| FE-FR-41 | T014, T024, T030 |
| FE-FR-42 | T014, T041 |
| FE-FR-43 | T020, T022, T036 |
| FE-NFR-1 | T046 |
| FE-NFR-2, FE-NFR-3 | T003, T011, T012, T047 |
| FE-NFR-4 | T009, T043 |
| FE-NFR-5 | T012, T046 |
| FE-NFR-6 | T036 |
| FE-NFR-7 | T027 |
| FE-EC-1 | T018 |
| FE-EC-2, FE-EC-19, FE-EC-21 | T037 |
| FE-EC-3, FE-EC-10, FE-EC-24 | T034, T056 |
| FE-EC-4, FE-EC-14, FE-EC-17, FE-EC-25 | T038 |
| FE-EC-5 | T024, T036 |
| FE-EC-6, FE-EC-18 | T042 |
| FE-EC-7 | T032, T057 |
| FE-EC-8 | T029 |
| FE-EC-9, FE-EC-15 | T045 |
| FE-EC-11 | T026 |
| FE-EC-12 | T032, T042 |
| FE-EC-13 | T023, T037 |
| FE-EC-16 | T031 |
| FE-EC-20 | T017 |
| FE-EC-22 | T022, T032 |
| FE-EC-23 | T022 |
| FE-EC-26 | T024 |
| FE-EC-27 | T013, T044 |
| FE-EC-28 | T057 |
| BE-FR-38 | T001–T008 |
| BE-FR-28 (draft), BE-FR-26 | T051–T058 |

Not covered by a task: **FE-OQ-4** (still open; T045 checks the interim
behaviour). **FE-OQ-5** was resolved by spike T059. FE-FR-24 and FE-US-6 were removed from the spec.
