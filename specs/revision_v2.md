# QA Review, round 2: Estimation Tracker specs vs constitution (2026-11-11)

Reviewed: `specs/001-backend/spec.md`, `specs/002-frontend/spec.md` and
`specs/constitution.md`. To make sure the findings match what is built, I also
cross-checked `specs/001-backend/plan.md`, `db/schema.cds`,
`srv/catalog-service.cds` and `srv/lib/*`. Round 1 (`specs/revision.md`) is
fully addressed except L9, which is carried over here as L17. The
constitution #11 ID grep returns nothing (OK).

IDs continue from round 1 (C3, H6, M10, L10…) so that they stay unique across
both files.

Priority scale (same as round 1):
- **P1 Critical**: blocks a correct implementation, or creates a security or data-integrity defect.
- **P2 High**: a contradiction or gap that will cause wrong behaviour or rework.
- **P3 Medium**: an ambiguity or missing edge case that is likely to cause bugs.
- **P4 Low**: polish, traceability or UX clarity.

---

## Findings

### P1 — Critical

**C3. The save scope across the Interface page and the level page contradicts itself and may not be possible with standard non-draft Fiori.** (FE-US-5, FE-FR-15, FE-FR-16, FE-FR-17, FE-FR-19, FE-EC-13, FE-NFR-7)
- ✅ **Resolved (2026-11-11)**: **one Save per page**.
  - **Save scope**: a new "Save scope" paragraph under the Editing model. The Interface page saves the header and levels. The level page saves the level (assumptions) and its estimates. A Save never includes another page's changes.
  - **Reworded**: FE-US-4 and FE-US-5. FE-FR-16 now covers the Interface page only. New FE-FR-43 covers editing on the level page. FE-FR-17 now says "one change set per page, all or nothing". FE-FR-18 says Cancel discards "the page's" changes.
  - **Creating**: FE-FR-15 now states plainly that creating an Interface with estimates takes at least two Saves ("may" removed).
  - **Leaving a page**: FE-FR-19 now covers levels, and also opening a level while the Interface page has unsaved changes (ask, then discard).
  - **Edge cases**: FE-FR-27 and FE-EC-13 reworded. New FE-EC-22 (open a level with unsaved changes) and FE-EC-23 (an unsaved level has no level page).
  - **Other**: two out-of-scope lines and three traceability rows added. plan.md Decision 8 notes the per-page change set.
  - **Still to confirm** in the UI design step: that a non-draft Fiori Elements V4 sub-object page offers its own Edit/Save. No backend change.
  - 🔁 **Superseded (2026-11-13), spike S1 / T020 failed**: non-draft Fiori Elements V4 shows no Edit button at all, because it needs `Common.DraftRoot` or sticky sessions. Decision: **draft editing** (BE-FR-28 changed, backend plan Decision 8, frontend plan "Spike outcomes").
    - **Save scope** is now **one Save per Interface draft**, covering the header, levels and estimates. The level page is edited within that draft and has no Save of its own.
    - **Reworded**: FE-US-4, FE-US-5, the editing model, FE-FR-15–19, FE-FR-27, FE-FR-43, FE-EC-7, FE-EC-13, FE-EC-22, FE-EC-23 and FE-EC-24.
    - **New**: FE-EC-28 and FE-OQ-5.
    - **Out-of-scope**: the lines about draft and separate Saves were removed.
- FE-US-5 and FE-FR-17 say that *all* pending changes of an Interface are saved "together in one request". FE-FR-16 adds that estimates edited on the **level page** are kept pending "until the Maintainer saves".
- FE-FR-15 admits that creating an Interface "may take two Saves". FE-EC-13 talks about saving "on the level page". Both contradict "one Save".
- FE-FR-19 says that leaving an object with unsaved changes discards them. Navigating from the Interface page in edit mode to a level page is a form of leaving, so FE-FR-16 and FE-FR-19 conflict.
- "May" (FE-FR-15) is not testable. "One request" also differs from the backend reality: plan.md Decision 8 describes one `$batch` change set made of several requests.
- Fix:
  - Do a short Fiori Elements V4 non-draft spike: Interface Object Page → level sub-Object Page, in edit mode.
  - Then state the transaction scope per page explicitly. For example: "Interface page Save = header + levels; level page Save = level + estimates".
  - Reword FE-US-5, FE-FR-15/16/17/19 and FE-EC-13 to match.
  - Replace "one request" with "one change set (all or nothing)".

### P2 — High

**H6. Deleting and re-adding in one Save is probably rejected, which breaks the documented workaround.** (FE-EC-16, FE-FR-29, BE-FR-11, BE-FR-15, plan.md Decision 3)
- ✅ **Resolved (2026-11-11)**: a probe showed the finding was **overstated**. The real impact is Medium.
  - **Probe results**:
    - Delete Simple + add Medium in one Save (the FE-EC-16 example) works.
    - Delete Medium + add Medium is always rejected with a 400, and the whole Save is rolled back.
    - Delete an estimate + re-add the same Activity works, but only because of timing.
  - **Levels**: the rejection is accepted. BE-FR-11 states it, and new FE-EC-24 says how to start a level over: save the delete first, or cancel. FE-EC-16 now says the delete and the add can be done in one Save.
  - **Estimates**: allowed (BE-FR-15, new FE-EC-25). A test locks this, because the behaviour depends on timing and could change with a CAP upgrade or HANA.
  - **plan.md**: Decision 3 explains the cause of both results, and why validating the final state was not chosen (it would drop the protection against concurrent saves). The test strategy rows are updated.
  - **Tests**: 3 new tests: 2 in `interfaceComplexity.test.js` and 1 in `activityEstimate.test.js`. `node --test`: 96/96 pass.
  - No handler code change.
- FE-EC-16 says that to change a level, the Maintainer deletes the row and adds a new one. FE-FR-29 says the delete happens "when the changes are saved". So the delete and the re-add land in the **same** change set.
- BE-FR-15 checks "against the data already stored", and CAP runs the change set **in parallel**. Either the handler SELECT still sees the old row, or the INSERT hits `@assert.unique` before the DELETE runs. Either way the save gets a 400, although the final state is valid.
- The same applies when an estimate line is removed and the same Activity is re-added in one Save.
- Fix: decide whether this must work in one Save. If it does not have to, say so in FE-EC-16 ("save the delete first, then add the new level"). If it must, specify validation on the final state. Add a backend test for whichever outcome is chosen.

**H7. A role-dependent UI (Viewer read-only) has no backend contract.** (FE-FR-2, FE-FR-3, FE-EC-9, FE-EC-15 · plan.md Decision 7 "Frontend note" · Const #9)
- ⏸ **Deferred (2026-11-11)**: this needs more discussion and is now open question **FE-OQ-4** in the frontend spec.
  - **Interim**: the backend 403 is the guard (BE-FR-24), so a Viewer may see the actions but cannot change data. FE-FR-2 points to FE-OQ-4.
  - **Options recorded in FE-OQ-4**: A (separate Display apps) and B (per-user flag that drives `@UI.*Hidden`).
  - **Still to decide**: whether actions are hidden or disabled, and whether Viewers need Master Data.
  - No backend change yet.
- Standard Fiori Elements shows Create/Edit/Delete based on `Capabilities`/`UI.*Hidden` annotations. Static annotations cannot vary per user, and `@restrict` does not publish per-user capabilities.
- Hiding the actions for Viewers therefore needs something from the backend, for example a virtual/calculated flag per user or a user-info endpoint. No BE-FR defines this, and the traceability table maps FE-FR-2 only to BE-FR-21, BE-FR-22 and BE-FR-24.
- Without it, Viewers see the buttons and get a 403 when they click. FE-EC-9 tolerates that, but FE-FR-2 forbids it ("shall not offer any create, edit or delete action").
- Fix: either pick the mechanism (for example a virtual element plus `@UI.UpdateHidden`/`DeleteHidden`/`CreateHidden` paths) and add a BE-FR, a test and a traceability row, or relax FE-FR-2 to "actions may be visible but are rejected" and adjust FE-EC-15.

**H8. The parent of composition children, and how they are addressed, is unspecified.** (BE-FR-11, BE-FR-15, BE-FR-17 · Const #6, #8)
- ✅ **Resolved (2026-11-11)**: a probe showed **there is no data-integrity hole**, so the real impact is Medium. CAP already protects all the paths described below:
  - **Direct entity-set requests**: rejected with 405 ("not explicitly exposed"), so the `req.params` handlers always get a navigation path.
  - **Parent changes**: a parent change by PATCH, PUT or a nested payload is ignored (200, parent unchanged). This is consistent with BE-FR-32.
  - **No orphans**: a level or estimate without a parent cannot be created.
  - **Moving a child with a nested update**: rejected with 400, but with a misleading message (a duplicate record ID is reported as a duplicate level or Activity). This is accepted for now and logged under L11.
  - **Decision**: this is documented in plan.md only ("How levels and estimates are reached"). There is no new BE-FR and no test, by the user's choice, so re-check it after a CAP upgrade. No code change.
- BE-FR-11, 15 and 17 say "sent in its own request" but not *through which path*. The handlers read the parent from `req.params`, so they only work through `Interfaces(..)/complexities(..)/activityEstimates(..)`. A write through the direct entity set (`/ActivityEstimate`) fails in two ways:
  - The uniqueness check runs with a `null` parent, so it passes.
  - `recalculateEstimatedDays` then fails with 400 "Missing InterfaceComplexity ID" (`srv/lib/activityEstimate.js:50-52`).
- `ActivityEstimate.interfaceComplexity` is not `@mandatory`, so an orphan estimate with no level could be stored.
- The spec does not say whether `interfaceComplexity_ID` or `interface_ID` can be changed by PATCH (re-parenting). If they can, two things go wrong:
  - The old parent's total is never recalculated, although BE-FR-17 says "every affected InterfaceComplexity".
  - The moved row bypasses the uniqueness handler.
- Fix: add a BE-FR covering three rules, with tests:
  - Children are reachable and writable only through the parent navigation path, or the spec defines what direct access does.
  - The parent cannot change after creation, for example with `@Core.Immutable` or `@readonly` on the backlink.
  - Orphans are impossible.

### P3 — Medium

**M10. Deep-update semantics are not stated.** (BE-FR-11, BE-FR-15, BE-FR-17, plan.md Decision 8)
- ✅ **Closed (2026-11-11)**: closed by the user with no changes to the specs, code or tests. The replace behaviour of deep updates stays undocumented.
- In CAP, a deep PATCH or PUT of `Interfaces` with `complexities`, or of a level with `activityEstimates`, **replaces** the whole collection: children left out of the payload are deleted.
- The spec mentions nested requests but not that "omitted means deleted". This matters for any API client, and for the totals (BE-FR-17).
- Fix: either state the replace semantics or state that deep update is not supported. Add a test that omits a child.

**M11. "Empty" `integrationPattern` is ambiguous: `null` or `""`.** (BE-FR-6, BE-FR-29, FE-FR-41, FE-EC-20)
- ➖ **Not applicable (2026-11-11)**: a probe showed that `@assert.range` already behaves as intended.
  - **Accepted**: a missing value or `null`, which is stored as `null`.
  - **Rejected with 400** "Enter one of the allowed values…": `""`, `"  "` and wrong case.
  - **Metadata**: the field is marked as nullable.
  - **Spec**: BE-FR-29 now defines "empty" as `null`. FE-FR-41 notes that the dropdown sending `null` is confirmed in the UI design step.
  - No code or test change.
- BE-FR-29 allows an empty value. `@assert.range` may reject `""` because it is not in the enum, and a cleared Fiori dropdown may send `""` instead of `null`.
- If that happens, FE-FR-41 ("allow it to be left empty") fails.
- Fix: define whether "empty" means `null`, `""` or both, and how it is stored. Add a backend test for each value, and confirm what the Fiori dropdown sends.

**M12. Field lengths exist only in the schema.** (Const #9 · same class as round-1 M1 · FE-FR-38)
- ✅ **Resolved (2026-11-11)**: a probe (CAP 10.1.1) showed that CAP already enforces every limit.
  - **Probe results**:
    - A value one character over the limit is rejected with 400 "Value … is not a valid String(n)", on create, PATCH and nested create. Nothing is stored and nothing is truncated.
    - A value exactly at the limit is accepted.
    - `$metadata` publishes `MaxLength`.
    - The length is checked before the BE-FR-33 trim.
  - **Backend spec**: lengths added to the Data model, plus new BE-FR-37 (limits, 400, never truncated, checked before trimming, single and nested requests).
  - **Frontend spec**: new FE-EC-26 (input limited from `MaxLength`, to confirm in the UI design step). BE-FR-37 added to the FE-FR-38 and FE-EC-26 traceability rows.
  - **plan.md**: coverage row for BE-FR-37, "not tested (CAP behaviour)", as decided.
  - The message wording is logged under L11. No code or test change.
- The length limits are in neither spec:
  - names: 100 characters (System, Activity) and 200 (Interface)
  - descriptions: 500 (Activity) and 1000 (Interface)
  - assumptions: 1000
- What happens when a value is too long is also unspecified (400? truncation?). SQLite does not enforce lengths.
- Fix: add the limits and the rejection behaviour to BE-FR-1, 3, 6 and 12. Add a frontend note (maximum length taken from the metadata) and an edge case.

**M13. Referential integrity is check-then-act, and the rejection contract is incomplete.** (BE-FR-2, BE-FR-5, BE-FR-7 · Const #8)
- ✅ **Resolved (2026-11-11)**:
  - **Race accepted as a rare limitation.** A probe forced the leftover state with a direct DB delete and showed it is visible and repairable:
    - The Interface still reads, with the deleted System shown as empty.
    - Other fields can still be edited.
    - Choosing another System repairs it, and the Interface can be deleted.
    - Re-sending the deleted ID is rejected with 400 "Target with this key doesn't exist."
    - This matches the accepted race in BE-FR-33 and last write wins (BE-FR-28). Foreign keys were not chosen.
  - **Contract**: BE-FR-2 and BE-FR-5 now state HTTP 400 and the current handler messages, plus the accepted limitation. plan.md Decision 4 no longer promises to name the blocking records, and it describes the accepted race.
  - **Frontend**: new FE-EC-27 (empty reference, repaired by choosing another record) and a traceability row.
  - No code or test change.
- The `BEFORE DELETE` guard and `@assert.target` are separate reads, and there are no database foreign keys. A System deleted while an Interface that references it is being saved can therefore leave a dangling reference. BE-FR-33 covers concurrency for names, but nothing covers it for references.
- BE-FR-2 and BE-FR-5 give no HTTP status and no message content. plan.md Decision 4 says 400 "naming the blocking record(s)", but the code messages name no record.
- Fix:
  - Decide whether database foreign keys are wanted (`cds.features.assert_integrity: 'db'`) or the race is an accepted limitation, and state it in the spec.
  - Add the status and message content to BE-FR-2 and BE-FR-5.
  - Align plan.md with the code.

**M14. The production database is undecided, but the specs already assume HANA.** (Const #3, BE spec "Open", BE-FR-17, BE-FR-33, BE-FR-36)
- ⏸ **Deferred (2026-11-11)**: to be reviewed before the production deployment.
  - **Then**: record the database decision (constitution #3) and re-verify these behaviours on that database:
    - the overflow of the total
    - `$search` ignoring case
    - the unique-violation mapping in `errors.js`
    - the case-insensitive name check
  - The item is also listed under "Open > Deployment" in the backend spec so that it is not forgotten.
  - No change now.
- Const #3 requires a separately agreed decision before go-live, yet the spec already plans for "HANA's unique-violation code".
- Several guarantees are verified only on SQLite, where they mean little or may behave differently:
  - The overflow test (round-1 M2) proves nothing on SQLite.
  - Case-insensitive `$search` can differ by database.
  - The unique-violation mapping and the case-insensitive name comparison have only been checked on SQLite.
- Fix: record the database decision (HANA or PostgreSQL). List the behaviours that must be re-verified on it as a deployment checklist item.

**M15. The test-coverage claims overstate what is tested.** (BE spec "Status", plan.md coverage table · Const #7)
- ✅ **Resolved (2026-11-11)**:
  - **Status**: the backend spec Status now reads "BE-FR-1 to BE-FR-37" and lists the exceptions (BE-FR-8, 16 and 37 are CAP behaviour; BE-FR-27 is a manual check; BE-FR-28 is by design).
  - **Constitution #7**: the *Verify* clause is reworded to "every handler file in `srv/lib/` is mapped to at least one test file in the plan.md test strategy". HTTP tests stay the single style.
  - **plan.md**: a new "Handler file → test files" table covers all 7 handler files, including `uniqueName.js` and `errors.js`. The alignment row for #7 is updated.
  - No code or test change.
- "Test suite covering BE-FR-1 to BE-FR-36" is not accurate. plan.md itself lists the gaps:
  - BE-FR-8: same-System combinations are not tested.
  - BE-FR-16: the upper limit and the decimals are not tested.
  - BE-FR-28: no test.
  - BE-FR-27: manual check only.
- The *Verify* clause of Const #7 asks for "one test file per handler file". `srv/lib/errors.js` and `srv/lib/uniqueName.js` have none, because they are tested only through other test files.
- Fix: list the exceptions in the Status section. Then either add the tests, or reword Const #7 to "one test file per handler behaviour area".

### P4 — Low

- **L10** FE-EC-20 says "the **list** and detail page show the pattern as empty". FE-FR-5 does not list the integration pattern as a list column. Fix: remove "list" from FE-EC-20, or add the column to FE-FR-5.
- **L11** Rejection messages:
  - BE-FR-11 promises "the same 400 message", but the code uses two different texts: "An InterfaceComplexity with the same complexity level already exists" and "Duplicate complexity levels are not allowed in the request payload".
  - The messages are shown to end users unchanged (FE-FR-37), but they contain technical names ("InterfaceComplexity", "request payload") and a grammar error ("Activity already exist"). This goes against the spirit of FE-FR-41/42 (no raw codes).
  - Fix: define the user-facing message for each rule in the spec, or in a message table in plan.md.
  - Added from M12 (2026-11-11): the length message comes from CAP itself. It repeats the whole value and the technical type, for example "Value xxx… is not a valid String(1000)" with all 1000 characters. Fix: replace it with a short message that names the field and its limit.
  - Added from H8 (2026-11-11): `srv/lib/errors.js` maps every unique violation on the `InterfaceComplexity` and `ActivityEstimate` tables to the duplicate level or Activity message. This includes a duplicate record **ID**, which occurs when a nested update tries to move an existing level or estimate to another parent. Fix: map only the business constraints, and give ID clashes a generic message.
- **L12** BE-FR-23 and BE-FR-24 still mention "invoking any action", although no actions exist since round-1 H1. Fix: remove the wording, or mark it as future-proofing.
- **L13** Sort order:
  - FE-FR-34 sorts Activities by phase only ("not specified within a phase"), while FE-FR-13 sorts estimates by phase and then by Activity name. The two are inconsistent.
  - When the sort key is not unique, the order is not stable, and rows can shift between pages of a growing list. The Interface list has the same issue, because it has no default sort (FE-OQ-3).
  - Fix: add name as the secondary sort in FE-FR-34, or accept the instability explicitly.
- **L14** BE-FR-33 trims only System and Activity names. It is not stated whether an Interface name such as "  Foo " is stored with its spaces, or whether "   " is rejected. Fix: state it in BE-FR-6.
- **L15** Constitution *Verify* clauses #5 (`package.json` diff) and #9 (a commit touching `db/schema.cds` also touches `specs/`) rely on git. The project is **not a git repository**, so neither can be verified. Fix: initialise git, or reword the checks.
- **L16** A one-off Activity (BE spec Context) is added to the global list and appears in the FE-FR-23 dropdown for every Interface. The unique-name rule also forces each one-off Activity to have a distinct name. Fix: accept this explicitly, or note a future "interface-specific" flag (out of scope for now).
- **L17** (carried over from round-1 L9, still open) Const #5: generating the Fiori app usually adds dev dependencies (`@sap/ux-specification`, UI5 tooling). Fix: note in the frontend spec that this needs sign-off before it happens.
- **L18** FE-FR-7 and BE-FR-36 say "contains the entered text", but the behaviour for multi-word input is unspecified: for "SAP ERP", does the search match the phrase or each word? The behaviour for special characters is also unspecified. Fix: state it and add a test.
- **L19** FE-FR-31 (status pre-filled with Active) and FE-FR-26 (total refreshed after save) rely on UI mechanisms that no spec mentions: `DefaultValue` in the metadata, and `@Common.SideEffects` or a refresh. Fix: list them as items for the UI design step.
- **L20** Maintainer A deletes an Interface or a level while Maintainer B is editing it, and then B saves. FE-EC-7 does not cover this, and the expected outcome is unspecified (a 404 message? recreate?). Fix: add an edge case with the expected message.

### Observations outside the specs (code vs plan)
- `srv/lib/activityEstimate.js:4-8`: `updateEstimateDays` swallows the database error and throws a generic `Error`. The client gets a 500 with no reason (BE-NFR-1).
- `srv/catalog-service.js:18-19`: `onCreateUpdateInterfaceComplexity` is the before-handler for **Interfaces**, so its name is misleading. The file `srv/lib/InterfaceComplexity.js` is PascalCase while the other files are camelCase. Const #4 covers identifiers, not file names.
- `db/schema.cds:1` imports `managed`, which is not used. This is harmless (Const #10).

### Constitution check summary
| # | Result |
|---|---|
| 1 Single stack, 2 Schema source of truth, 4 camelCase, 10 No versioning, 11 EARS/IDs (grep clean) | No conflict |
| 3 SQLite | M14: the production database is not agreed, yet HANA is assumed |
| 5 Dependencies | L17: Fiori tooling needs sign-off. L15: cannot be verified without git |
| 6 Derived fields | OK for `totalEstimateDays`. H8: re-parenting can leave totals stale |
| 7 Every handler tested | OK: handler → test mapping in plan.md (M15) |
| 8 Referential integrity | M13: race between a delete and a concurrent save. H8: orphan estimates are possible |
| 9 Scope tracks spec | H7: role-dependent UI with no BE-FR. M12: lengths exist only in the schema. L15: cannot be verified |

---

## Action plan (highest priority first)

1. **C3**: run a spike on Fiori Elements non-draft editing from the Object Page to the sub-Object Page. Then define the save scope per page and reword the frontend stories and FRs.
2. **H6**: decide whether delete + re-add must work in one Save. Update FE-EC-16, and also BE-FR-11 and BE-FR-15 if you choose validation on the final state.
3. **H7**: choose the per-user capability mechanism. Add a BE-FR, a test and a traceability row.
4. **H8**: specify navigation-only access, an immutable parent and no orphans, with tests.
5. **M10–M15**:
   - deep-update semantics (M10)
   - definition of an empty pattern (M11)
   - field lengths (M12)
   - concurrency and rejection contract for referential integrity (M13)
   - database decision, with a list of behaviours to re-verify (M14)
   - an accurate coverage status (M15)
6. **L10–L20**: fix the polish items in one pass:
   - the list column (L10) and the messages (L11)
   - the "action" wording (L12) and the sort tie-break (L13)
   - trimming Interface names (L14) and git (L15)
   - one-off Activities (L16) and dependency sign-off (L17)
   - search semantics (L18), notes on UI mechanisms (L19) and the edit-vs-delete edge case (L20)

## Verification
- After the edits, re-read both specs. Every new BE-FR should appear in the plan.md coverage table and in the frontend traceability table (Const #11).
- Go through the constitution table again. Every row should read "No conflict", or "accepted limitation" with a reference.
- `node --test` passes, with new tests for H6, H8, M10, M11 and M12 as decided.
