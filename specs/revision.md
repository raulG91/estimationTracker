# QA Review — Estimation Tracker specs (001-backend, 002-frontend) vs constitution

Reviewed: `specs/002-frontend/spec.md`, `specs/001-backend/spec.md` and
`specs/constitution.md`. I also cross-checked `specs/001-backend/plan.md`,
`db/schema.cds` and `srv/catalog-service.cds` so that the findings match what
is already built.

The main finding is that the frontend spec has moved ahead of the backend spec.
It depends on roles, draft editing, activate/deactivate actions and validation
limits that the backend spec does not define. Constitution #9 ("Scope tracks
the spec") says the backend spec must be updated first.

Priority scale:
- **P1 Critical**: blocks a correct implementation, or creates a security or data-integrity defect.
- **P2 High**: a contradiction or gap that will cause wrong behaviour or rework.
- **P3 Medium**: an ambiguity or missing edge case that is likely to cause bugs.
- **P4 Low**: polish, traceability or UX clarity.

---

## Findings

### P1 — Critical

**C1. Authorization exists only in the frontend.** (FE-FR-2, FE-FR-3, FE-EC-9, FE-OQ-1 · BE: none · Const #9)
- ✅ **Resolved (2026-11-04)**: BE-FR-21–BE-FR-27 and plan.md Decision 7; FE-EC-9 rewritten, FE-EC-11 added, FE-OQ-1 closed. Local: mocked users `maintainer`/`viewer`/`guest`. Production: XSUAA role collections on BTP CF.
- The frontend defines Viewer and Maintainer roles. The backend spec has no roles at all, so any authenticated user can call the OData service directly and create, update or delete data. Hiding buttons in the UI is not access control.
- FE-EC-9 says "shows read-only **or** denies access". That is not testable as written.
- Fix: add backend FRs for the roles: `Viewer` can READ only, `Maintainer` can do everything (`@requires`/`@restrict`), and unauthorized writes are rejected with 403. Resolve FE-OQ-1, including how roles are assigned locally (mocked users) and in production. Make FE-EC-9 deterministic. Add tests for rejected writes (Const #7).

**C2. Draft editing is assumed but not specified, and it breaks the planned total and uniqueness handlers.** (FE-US-5, FE-FR-16–19, FE-FR-26, FE-EC-7 · BE-FR-11, BE-FR-15, BE-FR-17 · plan.md Decisions 1 and 3 · Const #6, #7, #9)
- ✅ **Resolved (2026-11-05)**: **no draft**. The FE spec now uses non-draft editing: the Editing model paragraph, FE-FR-16–19 rewritten, FE-EC-7 last write wins, new FE-EC-12–14. Backend: BE-FR-11/15/17 now cover deep requests, new BE-FR-28, plan.md Decisions 1, 3 and 8. The deep-insert bug was confirmed (totals stayed 0.00 and duplicates returned 500) and fixed with after handlers on `Interfaces`/`InterfaceComplexity` and payload duplicate checks. There are 5 new tests.
- FE-FR-16 to FE-FR-19 and FE-EC-7 (pending changes, resume later, lock against other editors) describe CAP/Fiori **draft**. The backend spec never mentions draft.
- With draft, Save sends **one deep write on `Interfaces`**. The `AFTER CREATE/UPDATE/DELETE` handlers on `ActivityEstimate` and the `BEFORE CREATE` uniqueness handlers on the child entities (plan.md) **do not fire for nested children in a deep write**. As a result, `totalEstimateDays` would not be recalculated (this breaks FE-FR-26 and BE-FR-17), and duplicate levels or activities could get past the checks (FE-EC-3, FE-EC-4).
- Fix: add a backend FR that enables draft on `Interfaces`. Restate BE-FR-11, BE-FR-15 and BE-FR-17 as "on save of the Interface (including deep/draft activation), the system shall…". Change the plan so the recalculation and validation run at Interface level on `CREATE`/`UPDATE` (deep) and on draft activate. Add tests that save through the draft flow (Const #7). Also confirm that the draft `PATCH` ignores `totalEstimateDays` (Const #6).

### P2 — High

**H1. The Activate and Deactivate actions are missing from the backend spec.** (FE-US-7, FE-FR-30–32, FE-FR-39 · BE: none · Const #7, #9)
- ✅ **Resolved (2026-11-05)**: there are **no actions**. Status is a normal Active/Inactive dropdown, set on create (default Active) and in edit mode, and saved with the other changes. FE-US-7, FE-FR-2/3, FE-FR-15/16, FE-FR-30–32, FE-FR-39 and FE-EC-9 were reworded, and FE-FR-40 was added. The `@restrict` from C1 already limits status changes to Maintainers. A probe also showed that enums were not validated (status "FOO" was accepted), so this added BE-FR-29/BE-FR-30 with `@assert.range` on all three enums.
- The frontend needs one-click actions that do not open edit mode. The backend has only a `status` field.
- Fix: add backend FRs for bound actions `activate` and `deactivate` on `Interfaces`. Specify that each is rejected when the Interface already has the target status, and specify the behaviour when a draft exists (see M4). Restrict both actions to Maintainer. Add a test for the success path and a test for the failure path of each action.

**H2. It is unclear who sets the status and whether Inactive Interfaces can be edited.** (BE-FR-6, BE-FR-9 · FE-FR-15, FE-FR-16, FE-FR-28, FE-US-7)
- ✅ **Resolved (2026-11-05, with H1)**: Maintainers set status on create and edit, and it defaults to Active (BE-FR-6, FE-FR-15/16/31). This differs from the suggestion below: status is not action-only. Inactive Interfaces can be edited and deleted (BE-FR-9, FE-FR-40). BE-FR-9 now reads "retained and readable", with "unchanged" dropped.
- BE-FR-6 says status is *supplied on create*. FE-FR-15 does not offer status on create. The schema defaults it to `ACTIVE`.
- FE-FR-16 ("header data") may or may not include status, which would duplicate FE-US-7.
- BE-FR-9 says Inactive data stays "**unchanged**". That can be read as "Inactive Interfaces are read-only", but the frontend allows editing and deleting them.
- Fix: decide on and document three rules. First, status is set **only** through the actions: it is `@readonly` in the service and new Interfaces default to Active. Second, state whether Inactive Interfaces can be edited and deleted. Third, reword BE-FR-9 to "retained and readable" and drop "unchanged".

**H3. Showing activity estimates for every level on one page conflicts with standard Fiori Elements patterns.** (FE-US-3, FE-FR-12, FE-NFR-4, FE-NFR-7, FE-OQ-2 · plan.md "Service exposure sketch")
- ✅ **Resolved (2026-11-06)**: the layout uses **navigation**. The Interface page shows a levels table (level, assumptions, total), and each level opens its own page with the estimates table. There is no custom UI code. Levels are ordered Simple → Medium → Complex through the new calculated element `complexityOrder` (BE-FR-31). FE-US-3, FE-FR-11–13, FE-FR-15/16, FE-NFR-7 and FE-EC-13 were reworded, FE-EC-15 was added, and FE-OQ-2 is closed. FE-FR-15 accepts two Saves if non-draft FE cannot open an unsaved level. plan.md is now aligned.
- `ActivityEstimate` is a grandchild of `Interface`. A standard Fiori Elements V4 Object Page cannot show one nested table per child row. plan.md also says each complexity row *navigates* to its own estimates, which FE-FR-12 forbids.
- Satisfying FE-FR-12 as written needs custom UI (FE-NFR-7 tries to keep custom UI to a minimum) or a different model, such as fixed sections per level or a flat estimates table grouped by complexity.
- Fix: resolve FE-OQ-2 now rather than during UI design. Pick a standard-compatible layout and update FE-FR-12 and plan.md so that they agree.

**H4. Uniqueness is only checked on create, and only against stored data.** (BE-FR-11, BE-FR-15 · FE-EC-3, FE-EC-4)
- ✅ **Resolved (2026-11-06)**:
  - **Level is fixed after creation** (`@Core.Immutable`, BE-FR-32, FE-FR-22/FE-EC-16). To change it, delete the row and re-add it, so level swaps cannot happen.
  - **Activity swaps are rejected** (BE-FR-15, FE-EC-17). The user changes the man-days instead.
  - **In-save duplicates** (FE-EC-3/FE-EC-4): CAP runs the requests of one `$batch` save **in parallel**, so the handler checks cannot see each other. They are caught by `@assert.unique` on both entities and mapped to a readable 400 by `srv/lib/errors.js`. Before the fix, duplicate levels were stored and duplicate activities returned 500.
  - 5 new tests and 1 rewritten test.
- Changing an existing level from Simple to Medium when Medium already exists is not covered. Changing an estimate's activity to one that is already used is not covered either.
- In a single draft save, two *new* rows can conflict with each other. A legitimate **swap** (Simple↔Medium) must not be rejected.
- Fix: extend BE-FR-11 and BE-FR-15 to cover create **and update**, evaluated on the final state of the saved Interface. Add EC entries for the swap case and the case of two new rows in one save.

**H5. Name uniqueness for Systems and Activities is underspecified.** (BE-FR-1, BE-FR-3 · FE-FR-24, FE-FR-38)
- ✅ **Resolved (2026-11-09)**:
  - **Rule** (new BE-FR-33, FE-EC-18): System and Activity names are stored trimmed and are unique ignoring case, so "Unit Test", "unit test" and " Unit Test " count as one name. A name of only spaces is rejected by `@mandatory`.
  - **Code**: one shared handler (`srv/lib/uniqueName.js`) for both entities replaces the System-only check. `@assert.unique` on `name` is the DB safety net, and `errors.js` maps it to the same 400.
  - **Accepted limitation**: the DB constraint is exact-match only, so two parallel saves of names that differ only in case can both pass.
  - **Other changes**:
    - BE-FR-4 is reworded: Activities are created in Master Data, since FE-FR-24 was removed.
    - Interface names may repeat (FE out of scope).
  - **Tests**: 12 new. One existing test reused an Activity name and was renamed.
- BE-FR-1 requires unique System names, but neither the schema, the plan, a test nor a frontend edge case covers it.
- Activity names have no uniqueness rule. Because FE-FR-24 lets users create Activities on the fly, near-duplicates are likely (for example "Unit Test" and "unit test ").
- Fix: define uniqueness for both, including whether the check ignores case and trims spaces. Add a backend FR, a frontend edge case ("duplicate name → rejected, reason shown") and tests.

### P3 — Medium

**M1. The schema includes rules the spec does not have.** (BE-FR-16 · FE-EC-5, FE-NFR-6 · `db/schema.cds` `@assert.range [0.01, 999.99]`, `Decimal(5,2)` · Const #9)
- The backend spec says only "positive". The upper limit of 999.99 and the two-decimal precision appear only in the frontend spec and the schema.
- Inputs with more than two decimals (for example 0.005) are unspecified: they could be rounded or rejected.
- Fix: put the range and precision into BE-FR-16 and state how extra decimals are handled.
- ✅ **Resolved (2026-11-09)**:
  - BE-FR-16 now states the range 0.01–999.99 and at most two decimals, and that values are never rounded.
  - CAP already rejects extra decimals with a 400 (`ASSERT_DATA_TYPE`, from the `Decimal(5,2)` type check), so the backend needs no change.
  - FE-EC-5 and FE-NFR-6 say that the input accepts at most two decimals. Fiori Elements enforces this from the `Scale=2` metadata.

**M2. `totalEstimateDays` can overflow.** (`Decimal(6,2)`, max 9,999.99)
- Eleven activities at 999.99 already exceed the limit. SQLite will accept the value silently, but HANA will not.
- Fix: specify a maximum total, or widen the precision, and add an edge case for it.
- ✅ **Resolved (2026-11-09)**:
  - `totalEstimateDays` was widened to `Decimal(9,2)` (max 9,999,999.99), stated in BE-FR-17 and FE-EC-19. No code change was needed.
  - New test: 11 × 999.99 = 10,999.89. This test would already have passed on SQLite, which stores an oversized value silently, so it documents the case rather than proving the fix. The real protection is the column type on HANA.

**M3. `integrationPattern` is inconsistent across the specs.** (BE model "`CORE_HYBRID`, `SIDE_BY_SIDE`, ..." vs BE-FR-6 "Core Hybrid or Side-by-Side" · FE-FR-38)
- ✅ **Resolved (2026-11-09)**:
  - **Closed enum**: the enum is closed and validated (`@assert.range`, BE-FR-29, since 2026-11-05). The backend data model no longer lists it as open-ended.
  - **Optional**: `integrationPattern` is optional (BE-FR-6, BE-FR-29, FE-FR-15). FE-FR-38 stays unchanged. FE-EC-20 covers an empty pattern. There is no code change, because this was already the behaviour.
  - **Labels**: the UI shows "Core Hybrid" and "Side-by-Side", never raw codes. The dropdown offers only these two values and can be left empty (new FE-FR-41). How the labels are provided (annotations or a code list) is deferred to the UI design step, together with the status labels (plan.md).
- The enum is open-ended in one place and closed in another. BE-FR-6 reads as mandatory, but the schema has no `@mandatory` and FE-FR-38 does not list it as required.
- Fix: close the enum and decide whether the field is mandatory in both specs. Also define the labels shown in the UI, so that raw codes like `CORE_HYBRID` are not displayed.

**M4. Draft lifecycle edge cases are missing.** (FE-FR-19, FE-EC-7, FE-FR-28, FE-FR-32)
- ➖ **Not applicable (2026-11-05)**: no draft (see C2).
- The specs do not say how long an abandoned draft blocks other users (CAP lock timeout) or when old drafts are cleaned up.
- They also do not say what happens when a user deletes, activates or deactivates an Interface while another Maintainer has a draft open on it.
- Fix: add edge cases with the expected outcome for each situation (for example, "rejected: being edited by X") and the timeout values.

**M5. An Activity created during an edit survives Cancel.** (FE-FR-24 vs FE-FR-18 · FE-NFR-7)
- ✅ **Resolved (2026-11-05)**: FE-US-6 and FE-FR-24 removed. Activities are created in Master Data first, so no custom extension is needed.
- `Activity` is not a draft entity, so creating one from the Interface editor commits it immediately. If the user then cancels, FE-FR-18's "discard **all** pending changes" is not true.
- Creating records from a value help is also not a standard Fiori Elements V4 feature, so it needs a custom extension (see FE-NFR-7).
- Fix: state that ad-hoc Activities are created immediately and are not undone by Cancel. Confirm that the custom extension is acceptable.

**M6. Master-data deletes do not consider drafts.** (FE-EC-6 · BE-FR-2, BE-FR-5 · Const #8)
- ➖ **Not applicable (2026-11-05)**: no draft (see C2). Unsaved references exist only in the browser. If the System or Activity was deleted in the meantime, the Save is rejected and the reason is shown (FE-FR-37).
- If a System or Activity is referenced only by an *unsaved draft*, deleting it is allowed. The draft then fails when the user saves it, because `@assert.target` rejects the missing reference.
- Fix: decide whether references in drafts also block the delete, and add an edge case for it.

**M7. The total shown during edit is unclear for new or changed levels.** (FE-FR-25–27 · Out of scope "live recalculation")
- The spec does not say what a newly added level shows during editing (0.00 or empty). Users may also think the stale total is wrong.
- Fix: specify the value to display, and optionally a hint such as "Total updates after save".
- ✅ **Resolved (2026-11-09)**:
  - FE-FR-27 now covers both cases. A new unsaved level shows 0.00, which matches FE-EC-2 and the backend default (BE-FR-19). Changed estimates are reflected in the total only after Save.
  - No hint is shown. This is accepted behaviour, and new FE-EC-21 describes it.
  - Live recalculation stays out of scope. No backend change was needed.

**M8. Backend error messages are not localizable.** (FE-NFR-2, FE-NFR-3, FE-FR-37 · BE: none)
- FE-FR-37 shows the reason that comes from the backend, but nothing requires backend messages to be in English and kept in i18n bundles.
- Fix: add a backend non-functional requirement that rejection messages come from `_i18n/messages.properties`.
- ✅ **Resolved (2026-11-09)**:
  - Rejection messages are **in English and stay hard-coded**, with no bundle. Languages other than English are out of scope. New BE-NFR-1 (formerly BE-FR-34) states this, and FE-FR-37 and FE-NFR-3 now refer to it.
  - The existing texts are kept unchanged.
  - **Future approach**, if translation is ever needed: move the texts to `_i18n/messages.properties` with UPPER_SNAKE_CASE keys. CAP resolves keys passed to `req.error` by locale (`@sap/cds/lib/srv/protocols/http.js`), so no extra code is needed.
  - No code change.

**M9. Middleware validity is not stated.** (BE-FR-7)
- BE-FR-7 checks only Source and Destination. A Middleware that is set but does not exist is not covered, although the schema already has `@assert.target`.
- Fix: add "if set, Middleware must reference an existing System".
- ✅ **Resolved (2026-11-09)**:
  - BE-FR-7 now covers Middleware, and the rule is enforced by the existing `@assert.target`, with no code change.
  - 3 new tests: a non-existing Middleware is rejected on create and on update (the stored value stays unchanged), and Middleware can be removed (BE-FR-8).

### P4 — Low

- **L1** `defaultOrder` defaults to 0 and does not have to be unique, so the sort order for ties is not deterministic (FE-FR-13, FE-FR-34). Fix: add a secondary sort by name.
  - ✅ **Resolved (2026-11-09)**: `defaultOrder` was removed, because one global number does not fit every Interface.
    - **Replacement**: a mandatory Activity `phase`, a closed enum of the SAP Activate phases (Prepare, Explore, Realize, Deploy). The codes `01_PREPARE` … `04_DEPLOY` sort in phase order with no extra code (BE-FR-3, BE-FR-29, BE-FR-35).
    - **Sort order**: the estimates on a level page are sorted by phase, then by Activity name (FE-FR-13). The Activity list is sorted by phase only (FE-FR-34).
    - **UI**: phase labels "01 - Prepare" … "04 - Deploy" (new FE-FR-42). Phase added to the required fields (FE-FR-38).
    - **Tests**: every test Activity now gets a phase, and there are 4 new tests.
- **L2** It is not stated whether Middleware may be the same System as Source or Destination. FE-EC-10 covers only Source = Destination.
  - ✅ **Resolved (2026-11-10)**:
    - Any combination is allowed with no warning. Middleware may be the same System as Source or Destination (BE-FR-8, FE-EC-10). A wrong entry is the Maintainer's responsibility.
    - No code change, because the backend already accepted it. No test was added, by the user's choice.
- **L3** Filter behaviour is unspecified: does the name filter match on *contains*, and does it ignore case (FE-FR-7)? The list mixes Active and Inactive with no status filter or visual distinction (FE-FR-6). FE-OQ-3 (default sort) is still open.
  - ✅ **Resolved (2026-11-10)**:
    - **Search**: the filter bar has a free-text search box that matches any part of the Interface **name only**, ignoring case. It uses CAP's built-in `$search` with `@cds.search: { name }` and no handler (new BE-FR-36, FE-FR-7). One new test, which fails without the annotation.
    - **Status**: a Status filter, Active or Inactive, sits next to the Source and Destination filters (FE-FR-7, FE-FR-8). Both statuses are still shown by default (FE-FR-6), with no colour distinction.
    - **Sort**: there is no default sort, so FE-OQ-3 is closed as not needed.
- **L4** Deleting a complexity level has no confirmation (FE-FR-29), while deleting an Interface does (FE-FR-28). FE-FR-22 could offer only the levels that are not yet used, which avoids the FE-EC-3 rejection.
  - ✅ **Resolved (2026-11-10)**:
    - Deleting a level now asks for confirmation with the standard Fiori Elements delete dialog (FE-FR-29).
    - The level dropdown keeps all three levels, and a level that already exists is rejected on save (FE-FR-22, FE-EC-3). Hiding the used levels would need a custom value help, so it was not done (FE-NFR-7).
    - Specs only, no code.
- **L5** FE-EC-5 does not say whether invalid man-days are rejected as the user types or on save.
  - ✅ **Resolved (2026-11-10)**:
    - **In the browser**: the field is checked as soon as the user leaves it, with standard Fiori checks taken from the metadata. CAP publishes `Decimal(5,2)`, `Validation.Minimum` 0.01 and `Validation.Maximum` 999.99 (generated from `@assert.range`), and `Mandatory`.
    - **In the backend**: the backend rejects the value again on save as a safety net (BE-FR-16, FE-FR-37).
    - No code. That the range is checked in the field is confirmed in the UI design step (FE-EC-5).
- **L6** The backend spec Context is out of date: it still describes the flat `Estimation` draft and says "data model only, no service code", while the FRs describe service behaviour.
  - ✅ **Resolved (2026-11-10)**:
    - **Title**: renamed to "Backend Spec".
    - **Context**: the draft paragraph is replaced by pointers to `db/schema.cds` (the source of truth), the service and the handlers.
    - **Data model**: "Proposed data model" is now "Data model". It adds the implemented facts with their FRs: unique names, status default, level fixed after creation, total size, man-day range, and the uniqueness safety net.
    - **Totals**: the "next design step" sentence now points to BE-FR-17 and plan.md Decision 1.
    - **Status**: "Next steps" is replaced by a "Status" section that lists what is implemented and what is open (Fiori design, deployment items).
- **L7** There is no traceability from frontend RFs to backend FRs. The ID prefixes are also inconsistent (RF/RNF vs FR). Fix: add a mapping table.
  - ✅ **Resolved (2026-11-10)**:
    - **IDs**: aligned in all documents and code comments with layer prefixes. The backend uses `BE-FR-n` and `BE-NFR-n`. The frontend uses `FE-FR-n`, `FE-NFR-n`, `FE-US-n`, `FE-EC-n` and `FE-OQ-n`. Numbers are unchanged.
    - **Moved requirement**: the old BE-FR-34 (Messages) is now **BE-NFR-1**.
    - **EARS**: requirements that did not follow EARS were reworded: FE-NFR-2, 3, 6 and 7, FE-FR-41 and 42, and BE-FR-26 and 27.
    - **Convention**: recorded as constitution #11.
    - **Traceability**: a new section "Traceability (FE → BE)" sits at the end of `specs/002-frontend/spec.md`.
      - It has one row per FE-FR, FE-NFR and FE-EC (70 items), listing the BE requirements each relies on. Items with no backend dependency are marked "UI only", and removed items are listed.
      - A reverse list names the backend requirements no frontend item uses: BE-FR-26 and 27 (role setup) and BE-FR-34 (moved).
      - A coverage check found nothing missing in either direction.
      - Implementation and tests stay in the plan.md coverage table. The table must be kept up to date (constitution #11).
- **L8** Master-data entities are not drafts and have no ETag, so concurrent edits of Systems and Activities use last-write-wins. State whether that is acceptable. ✅ *Accepted (2026-11-05)*: last write wins for all entities (BE-FR-28, FE-EC-7).
- **L9** Const #5: generating the Fiori app usually adds dev dependencies (`@sap/ux-specification`, UI5 tooling). The frontend spec should note that this needs sign-off before it happens.

### Observations outside the specs (code vs plan)
- `db/schema.cds` uses `@assert.unique` on `ActivityEstimate`, but plan.md Decision 3 says uniqueness is enforced in handlers, not annotations. `InterfaceComplexity` has no uniqueness annotation. Align the plan and the code. ✅ *Resolved (2026-11-06, with H4)*: both entities now have `@assert.unique`, used as a safety net, and plan.md Decision 3 describes handlers plus the constraint.
- `ActivityEstimate.interfaceComplexity` is `@mandatory` in plan.md but not in the schema. ✅ *Resolved (2026-11-10)*:
  - The schema is the source of truth, so plan.md now follows it. `interfaceComplexity` has no `@mandatory`, because CAP sets it from the parent level (navigation path or deep insert).
  - The same comparison also found that `@assert.target` was missing in plan.md on `source`, `destination`, `middleware` and `activity`. It has been added.
  - The plan.md data model now matches `db/schema.cds` element by element.

### Constitution check summary
| # | Result |
|---|---|
| 1 Single stack, 2 Schema source of truth, 3 SQLite, 4 camelCase, 10 No versioning | No conflict in either spec |
| 5 Dependencies | L9: frontend tooling needs sign-off |
| 6 Derived fields | OK in principle (FE-FR-25). Draft PATCH path must be covered (C2) |
| 7 Every handler tested | Roles, actions and draft-save handlers are not yet specified, so they have no tests yet (C1, C2, H1) |
| 8 Referential integrity | OK (FE-EC-6). Draft references are a gap (M6) |
| 9 Scope tracks spec | **Violated in practice**: frontend needs roles, draft, actions and limits that are not in the backend spec. The schema already has a range the spec lacks (C1, C2, H1, M1) |

---

## Action plan (highest priority first)

1. **C1** — Add an "Authorization" section to `specs/001-backend/spec.md` (Viewer read-only, Maintainer full, 403 on unauthorized writes, local mocked users). Close FE-OQ-1 and make FE-EC-9 deterministic in `002-frontend/spec.md`.
2. **C2** — Add a "Draft editing" section to the backend spec. Restate BE-FR-11, BE-FR-15 and BE-FR-17 as Interface-save rules that cover deep and draft activation. Update plan.md Decisions 1 and 3 (handlers at Interface level) and the test strategy.
3. **H1** — Add backend FRs for the `activate`/`deactivate` bound actions (preconditions, restricted to Maintainer, tests).
4. **H2** — Decide whether status is action-only and whether Inactive Interfaces can be edited. Update BE-FR-6, BE-FR-9, FE-FR-15 and FE-FR-16.
5. **H3** — Resolve FE-OQ-2: pick a standard Fiori Elements layout for estimates per level. Align FE-FR-12, FE-US-3 and plan.md.
6. **H4** — Extend BE-FR-11 and BE-FR-15 to updates and to the final saved state. Add frontend edge cases for swaps and in-batch duplicates.
7. **H5** — Define name uniqueness rules for Systems and Activities. Add the backend FR, the frontend edge case and tests.
8. **M1, M2** — Move the man-day range and precision into BE-FR-16. Define the maximum or precision of the total.
9. **M3** — Close the `integrationPattern` enum, decide whether it is mandatory, and define its display labels in both specs.
10. **M4, M6** — Add the draft lifecycle and draft-reference edge cases (lock timeout, delete or activate while in draft, master-data delete referenced by a draft).
11. **M5** — Document that ad-hoc Activities are committed immediately. Approve or replace the custom extension.
12. **M7, M8, M9** — Specify the total shown during edit, require i18n backend messages, and require that Middleware exists when set.
13. **L1–L9** — Batch the polish fixes: tie-break sort, Middleware equality rule, filter semantics, confirmation on level delete, validation timing, refresh the backend Context section, add the traceability table, note master-data concurrency, and note the dependency sign-off.
14. Align plan.md with the schema on `@assert.unique` and `@mandatory`, or the reverse.

## Verification
- Re-read both specs after the edits. Every frontend RF that depends on backend behaviour should map to a backend FR in the new traceability table.
- Go through the constitution table again. Every row should read "No conflict", and #7 should have a test listed in plan.md for each new handler (roles, actions, draft-save recalculation and validation).
- Once the code exists, confirm C2 by saving an Interface through the draft flow in `cds watch` / `node --test` and checking that `totalEstimateDays` and the duplicate checks behave as specified.
