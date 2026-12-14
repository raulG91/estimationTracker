# Estimation Tracker — Frontend Technical Plan (002-frontend)

## Context

`specs/002-frontend/spec.md` defines the Fiori UI for the catalog. The backend
(`db/schema.cds`, `srv/catalog-service.cds`, handlers in `srv/lib/`, tests in
`test/`) is complete per `specs/001-backend/plan.md`, which deferred all UI
annotations, sort orders and enum labels to this step. This plan turns the
frontend spec into a concrete Fiori elements design and lists which requirement
each part covers. It is governed by `specs/constitution.md`. The user writes
the implementation, as for the backend.

Decisions agreed with the user:
- **Enum labels**: read-only code-list entities, linked to the existing string
  fields (not calculated text fields).
- **Master Data**: one app with two table tabs (Systems, Activities).
- **Editing** *(2026-11-13, after spike S1)*: draft editing on
  `Interfaces`, `Systems` and `Activities` (BE-FR-28), replacing the
  original non-draft design. See Phase 1, "Spike outcomes".

## Constitution alignment

| Principle | How this plan honours it |
|---|---|
| #1 Single stack | Fiori elements (OData V4) on top of the CAP service. No new backend language or framework. |
| #2 Schema is source of truth | Code-list entities go in `db/schema.cds`, not in `srv/` or `app/`. |
| #3 SQLite | Code-list values come from CSV files in `db/data/`, loaded into SQLite. |
| #4 camelCase | New elements (`statusInfo`, `patternInfo`, …) use camelCase; entities use PascalCase. |
| #5 No dependency changes | UI5 loads from the CDN in `index.html`. No `package.json` changes. The Fiori tools generator and UI test tools (OPA5/wdi5, UI5 tooling) are **not** used unless the user approves them. |
| #6 Derived fields | `totalEstimateDays` and `complexityOrder` stay read-only. The UI shows them, never sends them. |
| #7 Every handler has a test | No new handlers planned. The code lists get a backend test file (Phase 0). |
| #9 Scope tracks the spec | The code lists need a BE spec update **before** `db/schema.cds` changes (Phase 0). |
| #11 EARS + IDs | New BE requirement for the code lists gets the next `BE-FR-n`. The FE traceability table is updated. |

## Architecture

```
app/
  services.cds              → using from each app's annotations
  common.cds                → shared labels, value helps, texts (all entities)
  interfaces/               → "Interface Catalog" app (FE-FR-1)
    annotations.cds
    webapp/ Component.js, manifest.json, index.html, i18n/i18n.properties
  masterdata/               → "Master Data" app (FE-FR-1)
    annotations.cds
    webapp/ (same files)
  launchpage.html           → local launchpad sandbox with two tiles (FE-FR-1)
_i18n/i18n.properties       → labels used by the CDS annotations (FE-NFR-3)
```

- **Fiori elements V4**, List Report + Object Page, **draft** (BE-FR-28):
  `@odata.draft.enabled` on `Interfaces`, `Systems` and `Activities`.
  Levels and estimates are draft nodes of the Interface.
- `cds watch` serves `app/` as static files. No build tools are needed.
- **Interface Catalog navigation**: List Report (`Interfaces`) → Object Page
  (`Interfaces`) → level sub-object page (`Interfaces/complexities`).
- **Master Data navigation**: List Report with two views (`Systems`,
  `Activities`) → an Object Page for each entity.

## Phase 0 — Spec and backend prerequisites (code lists)

Covers: **FE-FR-8, FE-FR-22, FE-FR-30, FE-FR-41, FE-FR-42, FE-NFR-3**.

1. Spec first (constitution #9, #11). **Done**:
   - **BE-FR-38** has been added to `specs/001-backend/spec.md`, with a
     "Code lists" subsection in its data model.
   - `specs/001-backend/plan.md` has Decision 9, a test-strategy row and a
     coverage row.
   - BE-FR-38 has been added to the FE-FR-8, 22, 30, 41, 42 and FE-NFR-3
     traceability rows.
2. In `db/schema.cds`, add four entities based on `sap.common.CodeList`:
   `InterfaceStatuses`, `IntegrationPatterns`, `ComplexityLevels` and `Phases`.
   - Each has `key code` with the same values as the existing enum.
   - Each gets a localized `name`: Active/Inactive, Core Hybrid/Side-by-Side,
     Simple/Medium/Complex, "01 - Prepare" … "04 - Deploy".
3. Add **unmanaged** associations from the existing string fields to the code
   lists, for example `statusInfo` on `status = code`.
   - The field types stay the same, and so do `@assert.range`, the API and
     all existing tests.
   - Value lists: `Interface.status` → `InterfaceStatuses`,
     `integrationPattern` → `IntegrationPatterns`,
     `InterfaceComplexity.complexity` → `ComplexityLevels`,
     `Activity.phase` → `Phases`.
4. Add CSV data in `db/data/` (one file per code list).
5. Expose the code lists in `srv/catalog-service.cds` as `@readonly`.
   The service-level `@requires` already limits them to Viewer/Maintainer.
6. Add `test/codeLists.test.js`:
   - viewer can read the labels
   - writes are rejected
   - `status` still rejects invalid values (BE-FR-29 is unchanged)
   - the codes in each code list match the enum values in `cds.model`, so
     the two copies cannot drift apart

### Impact of a later move to SAP HANA (BTP)

The code lists use only portable CAP features. Constitution #3 still
applies: HANA stays a separate decision before go-live.

| Part | On SQLite (now) | On HANA (HDI container) | Action |
|---|---|---|---|
| Code-list entities with `localized name` | Tables, `_texts` tables and `localized` views | `cds build --production` turns them into `.hdbtable` and `.hdbview` files. This is the same pattern CAP uses for currencies and countries. | None |
| CSV files in `db/data/` | Loaded on each `cds deploy` / `cds watch` | Become `.hdbtabledata`. The HDI deployer **owns** these tables and resets them to the CSV content on every deploy. | This is fine for read-only code lists. **Never** ship CSVs for Systems, Activities or Interfaces, or each deploy would overwrite production data. |
| Unmanaged association (`status = code`) | SQL join | Join in the HANA view. No foreign key is created. | None |
| Translations | `*_texts.csv` | Same files, deployed as `.hdbtabledata` | Add a language with a CSV file. No schema change. |
| Enum + `@assert.range` | Validates values | Unchanged (CAP checks it, not the DB) | Covered by the sync test above |
| Deployment setup | — | `cds add hana` / `mta` adds `@cap-js/hana` | Needs sign-off (constitution #5). This applies to the whole app, not only to the code lists. |

Unrelated to the code lists, the backend plan has one item still open for
HANA: `srv/lib/errors.js` needs HANA's unique-violation code.

## Phase 1 — Spikes (verify standard Fiori elements behaviour first)

These parts of the spec depend on standard Fiori elements V4 behaviour that
has to be checked in the real app before building on it. If a spike fails,
the fallback is a small controller extension, which FE-NFR-7 allows. Record
the outcome in the spec.

| Spike | Checks | Requirements |
|---|---|---|
| S1 | *(failed, see "Spike outcomes")* Originally: a non-draft level sub-object page has its own Edit/Save/Cancel. | Save scope, FE-FR-17, FE-FR-43 |
| S2 | Deleting a level row in edit mode asks for confirmation, removes the row from the draft, and deletes it only on Save. | FE-FR-29 |
| S3 | Leaving an Interface with an unsaved draft offers keep or discard. Opening a level while editing stays in the same draft, with no dialog. The level page is editable but has no Save of its own. A level not saved yet can be opened and get estimates. | FE-FR-19, FE-FR-43, FE-EC-22, FE-EC-23 |
| S4 | After a Save, the level total refreshes on the level page and in the levels table. If not, add `Common.SideEffects`. | FE-FR-26, FE-EC-13 |
| S5 | Clearing the integration-pattern dropdown sends `null`, not `""`. Man-days and text length are checked when you leave the field (metadata `Scale`, `Validation.Minimum/Maximum`, `MaxLength`). | FE-FR-41, FE-EC-5, FE-EC-26 |
| S6 | In the Master Data multi-view List Report, each tab has its own Create that opens the right Object Page. | FE-FR-35, FE-FR-36 |
| S7 | What the `guest` user sees (service `$metadata` returns 403). | FE-EC-11 |
| S8 | *(passed, see "Spike outcomes")* How the level of a new row is entered in a draft (FE-OQ-5). | FE-FR-22, BE-FR-32 |

### Spike outcomes

- **S1 — failed (2026-11-13, T020)**: with non-draft OData V4, the Object
  Page shows Delete but no Edit button, so the levels table never gets its
  Create/Delete buttons either.
  - **Cause**: Fiori elements adds the Edit action only when the root
    entity set has `Common.DraftRoot` (draft) or
    `Session.StickySessionSupported` (an ABAP RAP feature CAP Node.js
    doesn't offer). See `sap/fe/core/converters/objectPage/HeaderAndFooterAction.js`,
    UI5 1.154.0:
    `if ((draftRoot?.EditAction || stickySessionSupported?.EditAction) && updateHidden !== true)`.
  - **Decision**: draft editing (BE-FR-28 changed; backend plan
    Decision 8). The alternative, a controller extension rebuilding
    Edit/Save/Cancel, was rejected as too much custom code (FE-NFR-7).
  - **Consequences**:
    - One Save on the Interface page covers the levels and estimates.
    - The level page has no Save of its own.
    - Drafts lock the object for other Maintainers.
    - The spec was updated: FE-US-4, FE-US-5, the editing model,
      FE-FR-15–19, 27, 43, FE-EC-7, 13, 22, 23, 24, the new FE-EC-28 and
      FE-OQ-5.
  - **Backend probe (scratchpad, in memory)**: see backend plan
    Decision 8. Delete + re-add of the same level now replaces it
    (FE-EC-24). `@Core.Immutable` drops the level on new draft rows, which
    gives the new spike S8.
- **S2, S3**: re-scoped for draft (T021, T022).
- **S4**: with draft, the page reloads after Save. `Common.SideEffects` is
  added only if the total doesn't refresh (T023).
- **S6**: postponed (2026-11-13) until the Master Data app is built
  (T039–T041), then checked by T025.
- **S8 — passed (2026-11-13, T059), FE-OQ-5 resolved**: with the levels
  table's default creation mode, Create shows a pop-up for the level. The
  level page then opens, and Save keeps the level. No manifest setting and
  no backend change.
  - **Why**:
    - `sap/fe/core/helpers/MetaModelFunction.js` (`getCreatePopupFields`)
      puts visible, non-computed `Core.Immutable` fields in the creation
      pop-up.
    - `sap/fe/core/controllerextensions/editFlow/TransactionHelper.js` uses
      that pop-up for every creation mode except `Inline` and `CreationRow`,
      and creates the row with the pop-up values, so the POST carries
      `complexity`.
  - **Rule**: the levels table must not use `Inline` or `CreationRow`.

## Phase 2 — Shared setup: apps, i18n, common annotations

Covers: **FE-FR-1, FE-NFR-1–5, FE-NFR-7, FE-FR-20, FE-FR-38, FE-EC-26, FE-EC-27**.

- Two app folders with `manifest.json`, which sets `sap.fe.templates`,
  `contextPath` and `routing`. Bootstrap UI5 from the CDN with the Horizon
  theme. Add `launchpage.html` with two tiles: Interface Catalog and Master
  Data (FE-FR-1, FE-NFR-4).
- All labels are `@title: '{i18n>…}'` / `@Common.Label` with texts in
  `_i18n/i18n.properties`. App titles go in each `webapp/i18n`. No literal
  UI text appears in annotations or manifests (FE-NFR-2, FE-NFR-3).
- `app/common.cds` (shared by both apps):
  - **System references** (`source`, `destination`, `middleware`):
    - `@Common.ValueList` on `Systems`, so only existing Systems can be
      chosen (FE-FR-20)
    - `@Common.Text: <assoc>.name` with `#TextOnly`. A dangling or empty
      reference shows as empty (FE-FR-14, FE-EC-27)
  - **Activity reference** on estimates: value list on `Activities`
    (columns: name, phase), with the text set to the activity name (FE-FR-23).
  - **Enum fields**: `@Common.Text` to the code-list `name` with
    `#TextOnly`, plus `@Common.ValueListWithFixedValues`, which gives
    dropdowns (FE-FR-22, FE-FR-30, FE-FR-41, FE-FR-42).
  - **Required fields**: already come from `@mandatory`
    (`Common.FieldControl` Mandatory). The UI marks them and blocks the Save
    (FE-FR-38). **Length limits**: already come from `String(n)`
    (`MaxLength`) (FE-EC-26).
- Responsiveness, keyboard use and screen-reader support come from the
  standard floorplans. Every field and column gets a label (FE-NFR-1,
  FE-NFR-5). No custom controls (FE-NFR-7).

## Phase 3 — Interface Catalog: List Report

Covers: **FE-FR-4, FE-FR-5, FE-FR-6, FE-FR-7, FE-FR-8, FE-FR-9, FE-EC-8, FE-OQ-3**.

- `@UI.LineItem`: name, source, destination, middleware, status (all shown as
  texts) (FE-FR-4, FE-FR-5). No column for integration pattern or
  description (FE-FR-5; see spec gap 1).
- No status filter by default, so Active and Inactive both show (FE-FR-6).
- Search uses the existing `@cds.search: { name }` / `$search` (FE-FR-7,
  BE-FR-36).
- `@UI.SelectionFields: [source_ID, destination_ID, status]` (FE-FR-7).
  - Source and Destination: value help from `Systems`.
  - Status: a fixed-values dropdown from `InterfaceStatuses` (FE-FR-8).
- No default `PresentationVariant` sort. Columns are sortable (FE-OQ-3).
- Selecting a row opens the Object Page (standard `routing`) (FE-FR-9).
- The standard "No data found" empty state is shown (FE-EC-8).
- Create and Delete buttons are standard (FE-FR-3). Phases 4 and 7 cover
  them.

## Phase 4 — Interface Catalog: Interface Object Page

Covers: **FE-FR-10, 11, 14, 15, 16, 17, 18, 19, 21, 22, 25, 27, 28, 29, 30, 31, 32, 40, 41; FE-EC-1, 3, 7, 10, 12, 16, 20, 22, 23, 24**.

- `@UI.HeaderInfo`: type "Interface", title `name`, description
  `description`.
- `@UI.FieldGroup` "General": integration pattern, status, source,
  destination, middleware, description (FE-FR-10, FE-FR-14, FE-EC-20).
- `@UI.Facets`: General, then a "Complexity levels" table on `complexities`
  (FE-FR-11).
  - `@UI.LineItem` on `InterfaceComplexity`: complexity (text), assumptions,
    `totalEstimateDays` (FE-FR-11, FE-FR-25).
  - `@UI.PresentationVariant` `SortOrder: complexityOrder` gives the order
    Simple → Medium → Complex (FE-FR-11, BE-FR-31).
  - No levels gives an empty table with no error (FE-EC-1).
- **Editing (draft)**:
  - Edit, Save and Discard are the standard draft actions (FE-FR-16,
    FE-FR-18). Edit creates the draft. Save activates it in one
    transaction (FE-FR-17).
  - Discarding a create stores nothing (FE-EC-12).
  - Leaving with an unsaved draft offers keep or discard. Opening a level
    stays in the same draft (FE-FR-19, FE-EC-22, S3).
  - Status and pattern are ordinary fields in the same Save, with no actions
    (FE-FR-32, FE-FR-40).
  - A second Maintainer is locked out while the draft is open (FE-EC-7).
- **Create** (`creationMode: NewPage` from the List Report):
  - Status starts as Active, from the metadata default (FE-FR-31).
  - The pattern is optional. Clearing it sends `null` (FE-FR-41, S5).
  - The same System can be used in several roles, with no warning
    (FE-EC-10).
  - Levels can be added before the first Save, through the creation pop-up
    (FE-FR-15, S8).
- **Levels table in edit mode**:
  - **Adding a row**: standard creation (new page), not `Inline`. The new row has no estimates
    (FE-FR-21), and its total shows 0.00 from the metadata default
    (FE-FR-27). The level dropdown offers all three levels and can be
    edited on create only (FE-FR-22, FE-EC-16). The level is entered in the
    standard creation pop-up before the row is created. The level page then
    opens. Not `Inline` (S8, FE-OQ-5).
  - **Deleting a row**: standard Delete with confirmation. The row is
    removed from the draft and deleted on Save (FE-FR-29, S2).
  - **Duplicate levels**: the backend rejects them on Save (400) and the
    message is shown (FE-EC-3). Deleting a level and re-adding the same
    level replaces it (FE-EC-24).
  - **Rows not saved yet** can be opened and get estimates in the same
    draft (FE-EC-23, S3).
- **Delete Interface**: the standard Delete button asks for confirmation.
  The backend cascade removes the children (FE-FR-28). Inactive Interfaces
  can still be deleted (FE-FR-40).
- **Edit lock**: the draft locks the Interface for other Maintainers
  (FE-EC-7). A System or Activity deleted while a draft uses it makes that
  draft's Save fail with a message (FE-EC-28).

## Phase 5 — Interface Catalog: level page (sub-object page)

Covers: **FE-FR-12, 13, 23, 25, 26, 27, 43; FE-NFR-6; FE-EC-2, 4, 5, 13, 14, 17, 19, 21, 25**.

- `@UI.HeaderInfo` on `InterfaceComplexity`: the title is the complexity
  text.
- `@UI.FieldGroup`: complexity (read-only after create), assumptions,
  `totalEstimateDays` (read-only) (FE-FR-12, FE-FR-25).
- An "Activity estimates" table on `activityEstimates` (FE-FR-12):
  - `@UI.LineItem`: activity (name), `activity.phase` (text), `estimateDays`.
  - `@UI.PresentationVariant` `SortOrder`: `activity/phase`, then
    `activity/name` (FE-FR-13, BE-FR-35).
- **Editing**:
  - The page is editable while the Interface draft is open, and it has no
    Save of its own. Its changes are saved or discarded with the Interface
    (FE-FR-43, S3).
  - Inline creation of estimate rows uses the Activity value list, so only
    existing Activities can be chosen (FE-FR-23).
  - Man-days use `Decimal(5,2)`. The field shows two decimals and rejects
    more decimals or out-of-range values when you leave it (FE-NFR-6,
    FE-EC-5, S5).
- **Totals**:
  - While editing, the last saved total is shown, with no hint (FE-FR-27,
    FE-EC-21).
  - After the Save, the page reloads the saved data, which includes the
    recalculated total. `@Common.SideEffects` on `InterfaceComplexity`
    (source: `activityEstimates`, target: `totalEstimateDays`) is added
    only if S4 shows the total doesn't refresh (FE-FR-26, FE-EC-13).
  - An empty level shows 0.00 (FE-EC-2). A large total shows grouped with
    two decimals, e.g. 10,999.89 (FE-EC-19).
- **Backend rejections**: duplicate Activities and swaps are rejected and the
  message is shown (FE-EC-4, FE-EC-14, FE-EC-17). Deleting a line and
  re-adding the same Activity succeeds (FE-EC-25).

## Phase 6 — Master Data app

Covers: **FE-FR-33, 34, 35, 36, 42; FE-EC-6, 12, 18**.

- A List Report with two views (`views.paths`, each with its own
  `entitySet`): Systems and Activities (FE-FR-1, S6). This is the standard
  "multiple views with different entity sets" feature of Fiori elements V4.
  It is configured only in `manifest.json` and annotations, with no custom
  code:
  - Each view points (`annotationPath`) to a qualified
    `UI.SelectionPresentationVariant` on its entity. That variant gives the
    view its columns and its sort order.
  - Each entity set gets its own Object Page route, and the List Report's
    `navigation` settings map Systems and Activities to their routes.
  - Each tab's table has its own Create and Delete buttons.
  - The filter bar is shared by both tabs, so it gets no filter fields.
    The spec doesn't ask for Master Data filters. The search field stays,
    and a tab ignores filters that don't apply to it.
  - Variant management is per page, not per tab. This is accepted.
  - **Fallback if S6 fails** (still no custom code): two separate apps,
    Systems and Activities, under one "Master Data" launchpad group. This
    changes how FE-FR-1 reads, so the spec would need an update.
- **Systems**:
  - `@UI.LineItem`: name (FE-FR-33).
  - The Object Page has a single "name" field group.
- **Activities**:
  - `@UI.LineItem`: name, description, phase (as text).
  - `@UI.PresentationVariant` `SortOrder: phase` (FE-FR-34).
  - On the Object Page, phase is a fixed-values dropdown (FE-FR-42).
- Create, edit and delete use drafts, with the same Save, Discard, lock and
  keep-or-discard behaviour as Phase 4 (FE-FR-35, FE-EC-12).
- Systems can be created only here: the Interface app value help has no
  create option (FE-FR-36).
- **Backend rejections** (message shown):
  - deleting a System or Activity that is still used (FE-EC-6)
  - a duplicate or space-padded name (FE-EC-18)

## Phase 7 — Messages, roles and cross-cutting checks

Covers: **FE-FR-2, FE-FR-3, FE-FR-37, FE-FR-38, FE-FR-39; FE-EC-9, FE-EC-11, FE-EC-15**.

- **Backend rejections**: the standard Fiori elements message
  dialog/popover shows the backend text unchanged. Pending input stays in
  the form (FE-FR-37).
- **Required fields**: the client-side mandatory check on Save (FE-FR-38).
- **Success**: the standard "Object saved" / "Object deleted" toasts
  (FE-FR-39).
- **Viewer** (FE-FR-2, FE-EC-9, FE-EC-15): **FE-OQ-4 is still open, so this
  plan keeps the interim behaviour.**
  - The buttons may be visible, but every write gets a 403 and the message
    is shown.
  - A direct link opens the saved version in display mode. Drafts belong
    to their owner, so another user's draft isn't visible (404).
  - Once FE-OQ-4 is decided (option A or B), it becomes its own spec
    update and plan addendum.
- **Maintainer** gets every action (FE-FR-3).
- **User with no role**: check what S7 shows. If it is not a clear
  "access denied", raise it as a spec point. Do not add custom code
  (FE-EC-11).

## Spec gaps found while planning (to raise, not fixed here)

1. **FE-EC-20 vs FE-FR-5 (decided)**: FE-FR-5 is correct. The list shows
   only the selected columns, and integration pattern is not one of them
   (nor is description). FE-EC-20 has been reworded in the spec to cover
   only the detail page.
2. **Code lists (decided)**: BE-FR-38 has been added, along with its
   traceability rows (Phase 0, step 1).
3. **FE-EC-11**: the wording of the access-denied message depends on S7.
4. **Spike outcomes S1–S3**: S1 failed and was resolved with draft editing
   (Phase 1, "Spike outcomes"), not with a controller extension. If S2, S3
   or S8 needs one, record it under FE-NFR-7.
5. **Production**: Work Zone tiles, `xs-security.json` and `mta.yaml` are
   deployment work and outside this plan. They need dependency sign-off
   (`@sap/xssec`).
6. **FE-OQ-5 (resolved by S8)**: the level of a new row is entered in the
   standard creation pop-up. The levels table must not use `Inline`.

## Requirement coverage

| Item | Implemented by | Phase |
|---|---|---|
| FE-FR-1 | Two apps + `launchpage.html` tiles | 2, 6 |
| FE-FR-2 | Interim: backend 403 + message (FE-OQ-4 open) | 7 |
| FE-FR-3 | Standard Create/Edit/Delete buttons | 3–6 |
| FE-FR-4, 5 | `UI.LineItem` on Interfaces | 3 |
| FE-FR-6 | No default status filter | 3 |
| FE-FR-7 | `$search` + `UI.SelectionFields` | 3 |
| FE-FR-8 | System value help; status fixed values (code list) | 0, 3 |
| FE-FR-9 | List Report → Object Page routing | 3 |
| FE-FR-10 | `HeaderInfo` + General field group | 4 |
| FE-FR-11 | Levels table, sorted by `complexityOrder` | 4 |
| FE-FR-12 | Level sub-object page | 5 |
| FE-FR-13 | Estimates sorted by `activity/phase`, `activity/name` | 5 |
| FE-FR-14 | `Common.Text` on middleware, empty when null | 2, 4 |
| FE-FR-15 | NewPage create; levels via the creation pop-up | 4 |
| FE-FR-16, 18 | Draft Edit/Discard | 1, 4 |
| FE-FR-17 | One Save activates the whole Interface draft | 1, 4, 5 |
| FE-FR-19 | Keep or discard the draft when leaving (S3) | 1, 4, 6 |
| FE-FR-20 | System value list | 2 |
| FE-FR-21 | New level has no estimates | 4 |
| FE-FR-22 | ComplexityLevels dropdown in the creation pop-up; level fixed after creation (S8, FE-OQ-5) | 0, 1, 4 |
| FE-FR-23 | Activity value list on estimates | 2, 5 |
| FE-FR-25 | `@readonly` → read-only field | 4, 5 |
| FE-FR-26 | `Common.SideEffects` (S4) | 5 |
| FE-FR-27 | Last saved total; metadata default 0 | 4, 5 |
| FE-FR-28 | Standard Delete + cascade | 4 |
| FE-FR-29 | Row delete on Save (S2) | 1, 4 |
| FE-FR-30, 31 | Status dropdown (code list), default ACTIVE | 0, 4 |
| FE-FR-32, 40 | Status saved as a normal field | 4 |
| FE-FR-33 | Systems tab | 6 |
| FE-FR-34 | Activities tab sorted by phase | 6 |
| FE-FR-35, 36 | Master Data draft CRUD (S6) | 6 |
| FE-FR-37, 38, 39 | Standard message handling, mandatory check, toasts | 7 |
| FE-FR-41 | IntegrationPatterns dropdown, `null` on clear (S5) | 0, 1, 4 |
| FE-FR-42 | Phases dropdown | 0, 6 |
| FE-FR-43 | Level page edited within the Interface draft (S1, S3) | 1, 5 |
| FE-NFR-1, 4, 5, 7 | Standard floorplans, Horizon theme, labels everywhere | 2 |
| FE-NFR-2, 3 | `_i18n` + app i18n; code-list labels localized | 0, 2 |
| FE-NFR-6 | `Decimal(5,2)` / `Decimal(9,2)` formatting | 5 |
| FE-EC-1, 3, 7, 10, 12, 16, 20, 22, 23, 24, 28 | See Phase 4 | 4 |
| FE-EC-2, 4, 5, 13, 14, 17, 19, 21, 25 | See Phase 5 | 5 |
| FE-EC-6, 18 | See Phase 6 | 6 |
| FE-EC-8 | Standard empty state | 3 |
| FE-EC-9, 11, 15 | See Phase 7 | 7 |
| FE-EC-26, 27 | `MaxLength` from metadata; `Common.Text` empty | 2 |

## Verification

1. Run `node --test`. All existing backend tests and the new
   `test/codeLists.test.js` must pass.
2. Run `cds compile srv --to edmx`. Check that the annotations are in
   `$metadata`: value lists, `Text`, `SideEffects`, `PresentationVariant`,
   `MaxLength`, `Scale`, `Validation.Minimum/Maximum`.
3. Run `cds watch` and open `/launchpage.html`. Walk through a manual test
   script (`specs/002-frontend/test-script.md`, one step per FE-FR/FE-EC)
   as `maintainer`, then `viewer`, then `guest`.
   - Check the `$batch` payloads in the browser dev tools for FE-FR-17,
     FE-FR-29 and FE-FR-41.
4. Automated UI tests (OPA5/wdi5) need new dependencies. They are a later
   step and need sign-off (constitution #5).
