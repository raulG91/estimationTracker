# Estimation Tracker — Backend Technical Plan (001-backend)

Derived from `specs/001-backend/spec.md`, governed by `specs/constitution.md`.
This plan turns the agreed data model into a concrete CDS design, the
technical decisions needed to implement it, and a test strategy — the last
step before writing `db/schema.cds` and `srv/`.

## Constitution alignment

| Principle | How this plan honors it |
|---|---|
| #1 Single stack | Everything below is CDS + plain Node.js handlers, no other framework. |
| #2 Schema is source of truth | All five entities defined in `db/schema.cds`; no entity declared in `srv/`. |
| #3 SQLite for dev/tests | Design assumes SQLite type mapping (e.g. `Decimal`, `String` lengths) and no HANA-only features. |
| #4 camelCase | All field/element names below use camelCase; entities use PascalCase. |
| #6 Derived fields not client-writable | `totalEstimateDays` design (below) is handler-only. |
| #7 Every handler has a test | The test strategy maps every handler file to the test files that cover it (handlers are tested through HTTP). |
| #8 Referential integrity in code | Delete-guard handlers specified for `System` and `Activity`. |
| #10 No premature versioning | No effective-dated/version fields in the model below. |

## Data model

Namespace `my.estimationTracker`, in `db/schema.cds`:

```cds
using { cuid } from '@sap/cds/common';
namespace my.estimationTracker;

entity System : cuid {
  name : String(100) @mandatory;
}

entity Activity : cuid {
  name        : String(100) @mandatory;
  description : String(500);
  phase       : String enum { PREPARE = '01_PREPARE'; EXPLORE = '02_EXPLORE';
                              REALIZE = '03_REALIZE'; DEPLOY = '04_DEPLOY' }
                @mandatory @assert.range;   // BE-FR-3, BE-FR-35: prefix gives the sort order
}

entity Interface : cuid {
  name               : String(200) @mandatory;
  description        : String(1000);
  @assert.range
  integrationPattern : String enum { CORE_HYBRID; SIDE_BY_SIDE; };
  @assert.range
  status             : String enum { ACTIVE; INACTIVE; } not null default 'ACTIVE';
  source             : Association to System @mandatory @assert.target;  // BE-FR-7
  destination        : Association to System @mandatory @assert.target;  // BE-FR-7
  middleware         : Association to System @assert.target;             // BE-FR-7, BE-FR-8
  complexities       : Composition of many InterfaceComplexity
                          on complexities.interface = $self;
}

entity InterfaceComplexity : cuid {
  interface         : Association to Interface @mandatory;
  @mandatory @assert.range @Core.Immutable              // BE-FR-32: set on create only
  complexity        : String enum { SIMPLE; MEDIUM; COMPLEX; };
  assumptions       : String(1000);
  totalEstimateDays : Decimal(9,2) default 0 @readonly;  // M2: no overflow (BE-FR-17)
  complexityOrder   : Integer = case complexity       // BE-FR-31, calculated on read
                        when 'SIMPLE' then 1 when 'MEDIUM' then 2
                        when 'COMPLEX' then 3 end;
  activityEstimates : Composition of many ActivityEstimate
                        on activityEstimates.interfaceComplexity = $self;
}

entity ActivityEstimate : cuid {
  interfaceComplexity : Association to InterfaceComplexity;  // set by CAP from the parent level (navigation path or deep insert)
  activity             : Association to Activity @mandatory @assert.target;  // BE-FR-14
  estimateDays          : Decimal(5,2) @mandatory       // BE-FR-16: CAP rejects more than 2 decimals
                            @assert.range: [0.01, 999.99];   // BE-FR-16: CAP rejects values outside the range
}

// DB safety net (Decision 3)
annotate InterfaceComplexity with @assert.unique.complexity: [interface, complexity];
annotate ActivityEstimate    with @assert.unique.activity:   [interfaceComplexity, activity];
annotate System              with @assert.unique.name:       [name];  // BE-FR-33
annotate Activity            with @assert.unique.name:       [name];  // BE-FR-33
```

Notes:
- `cuid` gives each entity a UUID `ID` key.
- `managed` (createdAt/modifiedAt) is deliberately **not** mixed in per
  constitution #10 (no history/audit trail in scope yet); can be added
  later without a breaking change if needed.
- Composite uniqueness (`interface`+`complexity` on `InterfaceComplexity`,
  `interfaceComplexity`+`activity` on `ActivityEstimate`) is enforced in
  the service layer plus a DB unique constraint (see Decision 3), not as a
  CDS-native composite key,
  to keep the primary key a simple UUID that Fiori Elements list/object
  pages expect.

### Service exposure sketch (`srv/`)

```cds
using { my.estimationTracker as db } from '../db/schema';

service CatalogService {
  entity Systems    as projection on db.System;
  entity Activities  as projection on db.Activity;
  entity Interfaces as projection on db.Interface;
}
```

`InterfaceComplexity` and `ActivityEstimate` are **not** exposed as
top-level entities — they are reached only via `Interfaces/complexities`
and `.../activityEstimates` (CAP auto-exposes composition targets). This
matches how Fiori Elements will present them, as agreed in the frontend
spec (FE-FR-11, FE-FR-12, revision H3):
- The Interface Object Page has a Complexities table (level, assumptions,
  total).
- Each row navigates to a level sub-object page with its Activity
  Estimates table.
- There is no custom UI code. A standard Object Page cannot nest one table
  per row.

**How levels and estimates are reached** (CAP behaviour, probed 2026-11-11,
revision_v2 H8):
- **Direct requests**: requests to `/InterfaceComplexity` or `/ActivityEstimate`
  (read or write) are rejected by CAP with **405** ("not explicitly exposed").
  The handlers that read the parent from `req.params` therefore always get a
  full navigation path.
- **Parent fixed**: the parent of a level or estimate comes from the URL. A
  different `interface_ID` or `interfaceComplexity_ID` in a PATCH, a PUT or a
  nested payload is **ignored** (200, parent unchanged), the same way a level
  change is ignored (BE-FR-32). No level or estimate without a parent can be
  created.
- **Moving a child with a nested update**: an existing level or estimate sent
  in a nested update of another parent is rejected with **400**, and nothing
  moves. The database reports a duplicate record ID, and `errors.js` shows it
  as the level or Activity duplicate message. This misleading message is
  accepted for now: it can only be reached with hand-written API calls (see
  revision_v2 L11).
- These guarantees come from CAP itself. They are deliberately **not** a
  BE-FR and have **no test**, so re-check them after a CAP upgrade.

Levels are listed Simple → Medium → Complex by sorting on the calculated
element `complexityOrder` (BE-FR-31). The enum codes sort alphabetically as
COMPLEX, MEDIUM, SIMPLE. `complexityOrder` is computed in the SQL query, is
not stored, and is not writable. A client-supplied value is ignored or
rejected with 400, and `test/interfaceComplexity.test.js` accepts either.

The Interface list search box uses CAP's built-in `$search`, limited to the
name with `@cds.search: { name }` in `srv/catalog-service.cds` (BE-FR-36). It
matches any part of the name and ignores case, with no handler.

**Deferred to the Fiori app**: the default-sort annotation (`@UI.PresentationVariant`
/ `SortOrder` on `complexityOrder` for the levels table, on
`activity.phase` then `activity.name` for estimates (FE-FR-13), and on `phase`
for the Activity list (FE-FR-34)). The Interface list has no default sort
(FE-OQ-3), and its filter fields (`@UI.SelectionFields`) are Source,
Destination and Status (FE-FR-7, FE-FR-8). The display labels for
`integrationPattern` (Core Hybrid, Side-by-Side; FE-FR-41), `status`
(Active, Inactive; FE-FR-30) and the Activity `phase` ("01 - Prepare" …
"04 - Deploy"; FE-FR-42) come from the code lists of BE-FR-38
(Decision 9). The rest of the UI annotation design also belongs to the
frontend step.

## Decisions

1. **`totalEstimateDays` recompute strategy**: on every `CREATE`, `UPDATE`,
   or `DELETE` of an `ActivityEstimate`, an `AFTER` handler re-reads all
   sibling `ActivityEstimate` rows for the same `interfaceComplexity` and
   writes the full `SUM(estimateDays)` back to the parent — a full resum,
   not incremental math. Simpler and immune to drift from partial
   failures or concurrent edits, at the cost of one extra query per write;
   acceptable at catalog data volumes.
   **Deep saves**: when estimates are nested in a parent request (a deep
   create/update of `Interfaces`, or a POST/PATCH of an `InterfaceComplexity`
   with nested `activityEstimates`), CAP does not run the `ActivityEstimate`
   handlers. `AFTER CREATE/UPDATE` handlers on `Interfaces`
   (`afterCreateUpdateInterface`) and on `InterfaceComplexity`
   (`afterCreateUpdateInterfaceComplexity`) therefore re-run the same resum
   (`updateEstimateDays`) for the affected levels.
2. **`totalEstimateDays` is never client-writable**: the service
   projection marks it `@readonly`, which makes CAP silently ignore any
   client-supplied value on POST/PATCH/PUT and nested inserts — no
   handler required for BE-FR-18 / constitution #6.
3. **Uniqueness: handlers first, DB constraint as safety net.**
   - **Handlers** (`BEFORE CREATE/UPDATE`):
     - Before inserting an `InterfaceComplexity`, check that no sibling row
       has the same `complexity` under the same `interface` (BE-FR-11). This is
       only needed on create, because the level is `@Core.Immutable` (BE-FR-32).
       CAP silently drops it from UPDATE payloads, so it can never change and
       level swaps cannot happen.
     - Before inserting or updating an `ActivityEstimate`, check that no
       sibling row has the same `activity` under the same
       `interfaceComplexity` (BE-FR-15). This also rejects swapping the
       Activities of two lines.
     - For deep requests, the handlers on `Interfaces` and
       `InterfaceComplexity` reject a payload that repeats a level, or
       repeats an Activity within one level (`hasDuplicateActivity`).
     - All of these reject with HTTP 400 and a descriptive message.
   - **Why handlers are not enough**: CAP runs the requests of one `$batch`
     change set **in parallel** (`@sap/cds/libx/odata/middleware/batch.js`).
     When a Maintainer adds two Medium levels, or the same Activity twice, in
     one Save, every handler SELECT runs before any INSERT and all of them
     pass. Two Maintainers saving at the same moment have the same problem.
   - **Delete and re-add in one save** (revision_v2 H6, probed 2026-11-11):
     - **Levels**: deleting a level and adding the same level again is
       always rejected. The delete cascades to the estimates and takes
       several statements, so the new level's handler SELECT still finds
       the old row. This is accepted and tested (BE-FR-11, FE-EC-24).
       Deleting one level and adding a different one works.
     - **Estimates**: deleting a line and re-adding the same Activity
       works, because the single DELETE runs before the new line's
       handler SELECT. This depends on **timing**, not on a guarantee. It is
       specified (BE-FR-15, FE-EC-25) and locked by a test, so a CAP
       upgrade or the move to HANA shows it if it changes.
     - Validating the final state instead would mean dropping the handler
       check and the DB constraint, and with them the protection against
       concurrent saves, so it was not chosen.
   - **DB safety net**: `@assert.unique` on both entities creates UNIQUE
     constraints. The transaction is rolled back and nothing is stored.
     `srv/lib/errors.js` (`mapUniqueConstraintError`, registered with
     `this.on('error')`) turns the violation into the same readable 400 the
     handlers use. The `node:sqlite` driver only reports the generic code
     `ERR_SQLITE_ERROR`, so the violation is recognised from the message
     `UNIQUE constraint failed: …`. **At deployment**, add HANA's
     unique-violation code to that mapping.
   - **Names of Systems and Activities** (BE-FR-1, BE-FR-3, BE-FR-33): one shared
     handler, `rejectDuplicateName` in `srv/lib/uniqueName.js`, is
     registered for `BEFORE CREATE/UPDATE` on both entities.
     - It trims the name in place.
     - It rejects a name that another record already has, compared with
       `tolower` and excluding the record itself on update.
     - A PATCH without `name` skips the check.
     
     A name of only spaces is already rejected by `@mandatory`, because CAP
     trims before checking. `@assert.unique` on `name` is the DB safety net,
     and `errors.js` maps it to the same message. The constraint is
     exact-match only, so two parallel saves of names that differ only in
     case can both pass. This is an accepted limitation, since Master Data
     is saved one record at a time.
4. **Referential-integrity guards as `BEFORE DELETE` handlers**: on
   `System`, reject if any `Interface` references it as
   source/destination/middleware (BE-FR-2); on `Activity`, reject if any
   `ActivityEstimate` references it (BE-FR-5). Both reject with HTTP 400
   and a fixed message (BE-FR-2, BE-FR-5).
   **Accepted race** (revision_v2 M13): the guard and `@assert.target` are
   separate reads, and there are no DB foreign keys. A delete at the same
   moment as a save that newly references the record can therefore leave an
   empty reference. This is rare, visible (the field reads as empty) and
   repairable (choose another record). Foreign keys
   (`assert_integrity: 'db'`) were not chosen.
5. **Cascade delete relies on CDS composition semantics**: deleting an
   `Interface` cascades to its `InterfaceComplexity` rows and, transitively,
   to their `ActivityEstimate` rows (BE-FR-20, BE-FR-13) — native CAP behavior
   for compositions, no custom handler needed.
6. **Enums as CDS `String enum`**, not separate code-list entities —
   `integrationPattern`, `status`, and `complexity` are small, stable,
   closed sets that don't need value-help entities or admin maintenance.
   CAP does **not** validate enum values by itself, so each enum carries
   `@assert.range`. Values outside the set are rejected with 400 (BE-FR-29),
   for single and deep requests alike. Annotations must be placed *before*
   the element name, because CDS does not accept them after an `enum { }` body.
   `status` uses `not null default 'ACTIVE'` rather than `@mandatory`,
   because `@mandatory` rejects a POST without status before the default
   applies. An explicit `status: null` would then hit the DB constraint
   (500), so the `BEFORE CREATE/UPDATE` handler on `Interfaces` rejects it
   with 400 (BE-FR-30). Status is a plain editable field with no
   activate/deactivate actions (BE-FR-9). The enums stay as they are:
   their display labels come from the code lists of Decision 9, which add
   to the enums and do not replace them.
7. **Authorization via CDS annotations, no handler code** (BE-FR-21–BE-FR-27):
   - The service requires one of the two roles:
     `annotate CatalogService with @(requires: ['Viewer', 'Maintainer'])`.
     Authenticated users with no role get 403. Unauthenticated users get 401.
   - Every exposed entity (`Systems`, `Activities`, `Interfaces` and the
     auto-exposed `InterfaceComplexity`, `ActivityEstimate`) gets
     `@(restrict: [{ grant: 'READ', to: 'Viewer' }, { grant: '*', to: 'Maintainer' }])`.
     The children are annotated explicitly, so writes through navigation
     paths (`Interfaces(ID)/complexities`) are covered no matter how
     restrictions are inherited.
   - **Local**: `package.json` → `cds.requires.auth` = `mocked` with users
     `maintainer` (Maintainer), `viewer` (Viewer) and `guest` (no role), all
     with empty passwords. This is config only, with no new dependency.
   - **Production (deferred to deployment)**: `cds add xsuaa` generates
     `xs-security.json` with the scopes and role templates `Viewer`/`Maintainer`
     and the role collections `EstimationTracker_Viewer` and
     `EstimationTracker_Maintainer`. It also adds `@sap/xssec`, which needs
     sign-off under constitution #5. `cds add mta` adds `mta.yaml`.
     Administrators assign the role collections in the BTP cockpit.
   - **Frontend note**: hiding the write buttons for Viewers is a UI concern
     (dynamic `Capabilities`/`UI.*Hidden` annotations, decided in 002). The
     backend 403 is the real guard.
8. **Draft editing** (BE-FR-28; changed 2026-11-13, replaces "no draft,
   last write wins"):
   - **Why**: frontend spike S1 (T020) showed that Fiori elements V4 shows
     the Edit button only when the entity is draft-enabled
     (`Common.DraftRoot`) or uses sticky sessions, an ABAP RAP feature that
     CAP Node.js doesn't offer. See
     `sap/fe/core/converters/objectPage/HeaderAndFooterAction.js`, UI5
     1.154. Non-draft editing would need custom controller code
     (FE-NFR-7).
   - **How**: `@odata.draft.enabled` on `CatalogService.Interfaces`,
     `Systems` and `Activities` in `srv/catalog-service.cds`. The
     compositions `InterfaceComplexity` and `ActivityEstimate` become draft
     nodes automatically. CAP lean draft keeps drafts in shadow tables and
     locks the entry for other users: 409, 15-minute lock timeout, drafts
     deleted after 30 days.
   - **Save = deep write**: activating an Interface draft runs one deep
     CREATE/UPDATE on `Interfaces`. So the deep-request handlers of
     Decisions 1 and 3 enforce the rules on Save, not the child handlers.
     A scratchpad probe (2026-11-13) confirmed:
     - totals are recalculated
     - duplicate levels and Activities are rejected with a readable 400
     - swaps are rejected
     - deleting an estimate and re-adding its Activity works
     - deleting a level and re-adding the same level works: it replaces
       the old level (BE-FR-11)
     - a failed Save keeps the draft
     - `viewer` gets 403 on Edit and can't read others' drafts
   - **Direct writes**: CAP 10's `cds.fiori.bypass_draft` (on by default)
     keeps direct writes possible for API clients and tests. Send
     `IsActiveEntity: true` when creating a root entry. Short keys such as
     `Interfaces(<uuid>)` still address the saved entry.
   - **Known gap**: `@Core.Immutable` drops a PATCH of `complexity` even
     on a level that is new in the draft (BE-FR-32, FE-OQ-5). Resolved in
     the UI with no backend change: the standard creation pop-up sends the
     level with the create request (frontend spike S8).
   - Every rule must still hold for single, nested and draft-activated
     requests.
9. **Code lists for display labels** (BE-FR-38, decided in the frontend
   plan): Fiori elements cannot show translatable labels for a plain CDS
   enum, so the labels come from four small read-only code lists.
   - **Entities**: `InterfaceStatuses`, `IntegrationPatterns`,
     `ComplexityLevels` and `Phases` in `db/schema.cds`, based on
     `sap.common.CodeList` (localized `name`). Each has a `key code` with
     the enum values.
   - **Link**: unmanaged associations from the existing string fields to the
     code lists (`statusInfo`, `patternInfo`, `complexityInfo`,
     `phaseInfo`, joined on the field value = `code`). The field types, the
     request and response formats and the existing tests do not change.
   - **Data**: one CSV per code list in `db/data/`. Translations are added
     later as `*_texts.csv` files, with no schema change.
   - **Exposure**: the code lists are `@readonly` in `CatalogService`. The
     service-level `@requires` limits reading to Viewer and Maintainer.
   - **Validation**: the enums and `@assert.range` stay the source of
     validation (BE-FR-29). The code lists only add labels. A test keeps
     the codes and the enum values in sync.
   - **No handler**.
   - **HANA** (if chosen, constitution #3): the entities and `_texts` tables
     are built as HDI artifacts. The CSVs become `.hdbtabledata`, and the
     HDI deployer owns those tables and resets them on every deploy. That
     is fine for read-only code lists, but CSVs must never be shipped for
     Systems, Activities or Interfaces. Unmanaged associations create no
     foreign keys.

## Test strategy

Per constitution #7, one `node --test` file per handler/behavior area,
run against SQLite (constitution #3) via `cds.test()`.

| Test file | Covers |
|---|---|
| `test/system.test.js` | `System` CRUD; delete-in-use rejection (BE-FR-2); unique name ignoring case and spaces, trimmed storage, rename to own name, whitespace-only name, duplicates in one `$batch` (BE-FR-1, BE-FR-33). |
| `test/activity.test.js` | `Activity` CRUD (BE-FR-4); delete-in-use rejection (BE-FR-5); unique name on create and update ignoring case and spaces, trimmed storage, PATCH without name, whitespace-only name, duplicates in one `$batch` (BE-FR-3, BE-FR-33); missing or invalid phase rejected (BE-FR-3, BE-FR-29); list sorted by phase code follows the phase sequence (BE-FR-35). |
| `test/interface.test.js` | `Interface` create with full/minimal payload (BE-FR-6, BE-FR-8); invalid source/destination/middleware rejected on create and update (BE-FR-7); middleware can be removed (BE-FR-8); inactive interface still readable, updatable and deletable (BE-FR-9); delete cascades to children (BE-FR-20); invalid status/integration pattern rejected on create and update (BE-FR-29); empty status rejected (BE-FR-30); `$search` matches part of the name ignoring case, not the description (BE-FR-36). |
| `test/interfaceComplexity.test.js` | Create per complexity level (BE-FR-10); duplicate complexity rejected (BE-FR-11); assumptions round-trip (BE-FR-12); delete cascades to activity estimates (BE-FR-13); invalid complexity rejected, single and deep (BE-FR-29); levels sort Simple → Medium → Complex by `complexityOrder`, client-supplied value has no effect (BE-FR-31); level change has no effect, single and deep (BE-FR-32); two new rows with the same level in one `$batch` save rejected with 400 (BE-FR-11, `errors.js`); deleting a level and re-adding the same level in one save rejected, nothing changes; deleting one level and adding a different one in one save allowed (BE-FR-11, FE-EC-16, FE-EC-24). |
| `test/activityEstimate.test.js` | Create/read (BE-FR-14); duplicate activity rejected (BE-FR-15), also nested in a deep Interface POST or a level POST (400, nothing stored); two new lines with the same Activity in one `$batch` save rejected with 400 (`errors.js`); swapping Activities in one save rejected, nothing changes; deleting a line and re-adding the same Activity in one save allowed, total correct (BE-FR-15, FE-EC-25); non-positive `estimateDays` rejected (BE-FR-16); estimates of a level listed by `activity/phase`, `activity/name` (BE-FR-35). |
| `test/totalEstimateDays.test.js` | Recompute on create/update/delete (BE-FR-17), also on deep Interface POST/PATCH and on a level POST with nested estimates; a total above 9,999.99 (11 × 999.99, M2); zero-estimates case (BE-FR-19); client-supplied value ignored (BE-FR-18). |
| `test/codeLists.test.js` | Code lists (BE-FR-38): labels readable by `viewer`; create, update and delete rejected (status code confirmed by a probe when the test is written); the codes of each code list match the enum values in `cds.model`; `status` still rejects invalid values (BE-FR-29). No handler, so no row in the handler table below. |
| `test/authorization.test.js` | Role matrix: `viewer` reads (200) but writes are rejected (403), including nested complexity/estimate paths and the draft actions `draftEdit` / new draft (BE-FR-22, BE-FR-24, BE-FR-28); `guest` gets 403 and unauthenticated gets 401 (BE-FR-25); `maintainer` writes succeed (BE-FR-23). |
| `test/draft.test.js` | Draft flow (BE-FR-28): create an Interface through a draft with levels and estimates, Save, totals correct; edit an estimate in a draft, total recalculated on Save (BE-FR-17); duplicate level or Activity rejected on Save, draft kept (BE-FR-11, BE-FR-15); swap rejected; delete + re-add the same Activity allowed; delete + re-add the same level replaces it and removes its estimates (BE-FR-11); discard keeps the saved version; `maintainer2` gets 409 while `maintainer` has a draft open; a System used only by an unsaved draft can be deleted and the draft's Save is then rejected. |

All other test files authenticate as `maintainer` (`defaults.auth`), so they
keep exercising business rules independently of authorization. They create
saved entries directly (`IsActiveEntity: true` on root POSTs, BE-FR-28), so
the business rules are tested both directly and through drafts
(`draft.test.js`).

**Handler file → test files** (constitution #7). Handlers are tested through
HTTP, so one handler file can be covered by several test files:

| Handler file | Covered by |
|---|---|
| `srv/lib/system.js` (`onDeleteSystem`) | `system.test.js` |
| `srv/lib/activity.js` (`beforeDeleteActivity`) | `activity.test.js` |
| `srv/lib/uniqueName.js` (`rejectDuplicateName`) | `system.test.js`, `activity.test.js` (name tests) |
| `srv/lib/interface.js` (`onCreateUpdateInterfaceComplexity`, `afterCreateUpdateInterface`) | `interface.test.js` (empty status), `interfaceComplexity.test.js` and `activityEstimate.test.js` (deep duplicates), `totalEstimateDays.test.js` (deep totals) |
| `srv/lib/InterfaceComplexity.js` (`beforeCreateUpdateInterfaceComplexity`, `afterCreateUpdateInterfaceComplexity`) | `interfaceComplexity.test.js`, `totalEstimateDays.test.js` |
| `srv/lib/activityEstimate.js` (`beforeCreateUpdateActivityEstimate`, `recalculateEstimatedDays`) | `activityEstimate.test.js`, `totalEstimateDays.test.js` |
| `srv/lib/errors.js` (`mapUniqueConstraintError`) | the "…in one save are rejected" tests in `interfaceComplexity.test.js`, `activityEstimate.test.js`, `system.test.js` and `activity.test.js` |

## Functional requirement coverage

| FR | Requirement | Implemented by | Verified by |
|---|---|---|---|
| BE-FR-1 | System master list, unique name | `db/schema.cds` `System`, `rejectDuplicateName` | `system.test.js` |
| BE-FR-2 | Block delete of referenced System | `BEFORE DELETE` handler on `System` | `system.test.js` |
| BE-FR-3 | Activity master list, unique name, mandatory phase | `db/schema.cds` `Activity` (`phase` `@mandatory`), `rejectDuplicateName` | `activity.test.js` |
| BE-FR-4 | Activity created in Master Data | `CatalogService.Activities` writable | `activity.test.js` |
| BE-FR-5 | Block delete of referenced Activity | `BEFORE DELETE` handler on `Activity` | `activity.test.js` |
| BE-FR-6 | Interface create, all fields | `db/schema.cds` `Interface` | `interface.test.js` |
| BE-FR-7 | Source/destination must exist; middleware must exist if set | `@mandatory` + `@assert.target` on source/destination, `@assert.target` on middleware (no handler) | `interface.test.js` |
| BE-FR-8 | Middleware optional; any System combination allowed | non-mandatory association; no rule on equal Systems (no handler) | `interface.test.js` (optional Middleware; same-System combinations not tested) |
| BE-FR-9 | Inactive interface stays readable and maintainable | `status` is a plain editable enum, no actions | `interface.test.js` |
| BE-FR-10 | 0..N complexities per interface | `Composition of many InterfaceComplexity` | `interfaceComplexity.test.js` |
| BE-FR-11 | Unique complexity per interface (single, deep, in one save, concurrent) | `BEFORE CREATE` handler on `InterfaceComplexity`, payload check on `Interfaces`, `@assert.unique` + `errors.js` | `interfaceComplexity.test.js`, `draft.test.js` |
| BE-FR-12 | Assumptions free text | `assumptions` field | `interfaceComplexity.test.js` |
| BE-FR-13 | Cascade delete of activity estimates | CDS composition cascade | `interfaceComplexity.test.js` |
| BE-FR-14 | 0..N activity estimates | `Composition of many ActivityEstimate` | `activityEstimate.test.js` |
| BE-FR-15 | Unique activity per complexity (single, deep, in one save, concurrent; swaps rejected) | `BEFORE CREATE/UPDATE` handlers on `ActivityEstimate`, `InterfaceComplexity` and `Interfaces`, `@assert.unique` + `errors.js` | `activityEstimate.test.js`, `draft.test.js` |
| BE-FR-16 | `estimateDays` 0.01–999.99, at most 2 decimals, never rounded | `@assert.range` and `Decimal(5,2)`, checked by CAP's input validation with no handler (`ASSERT_DATA_TYPE` for extra decimals). CAP also publishes them in `$metadata` (`Precision`/`Scale`, `Validation.Minimum`/`Maximum`, and `Common.FieldControl` Mandatory from `@mandatory`), so Fiori checks the field in the browser too (FE-EC-5) | `activityEstimate.test.js` (negative value only; upper limit and decimals are CAP behaviour, not tested) |
| BE-FR-17 | Recalc total on CUD (single and deep) | `AFTER CREATE/UPDATE/DELETE` on `ActivityEstimate`; `AFTER CREATE/UPDATE` on `Interfaces` and `InterfaceComplexity` | `totalEstimateDays.test.js`, `draft.test.js` |
| BE-FR-18 | `totalEstimateDays` read-only | `@readonly` (CAP ignores input) | `totalEstimateDays.test.js` |
| BE-FR-19 | Zero estimates → total zero | `default 0` + resum logic | `totalEstimateDays.test.js` |
| BE-FR-20 | Cascade delete on Interface delete | CDS composition cascade | `interface.test.js` |
| BE-FR-21 | Viewer / Maintainer roles | `@requires` on `CatalogService` | `authorization.test.js` |
| BE-FR-22 | Both roles can read | `@restrict` `READ` → Viewer, `*` → Maintainer | `authorization.test.js` |
| BE-FR-23 | Maintainer can write | `@restrict` `*` → Maintainer | `authorization.test.js` + all other test files |
| BE-FR-24 | Non-Maintainer writes → 403 | `@restrict` | `authorization.test.js` |
| BE-FR-25 | No role → 403, unauthenticated → 401 | `@requires` | `authorization.test.js` |
| BE-FR-26 | Local mocked users | `package.json` `cds.requires.auth` | `authorization.test.js` |
| BE-FR-27 | Production XSUAA role collections | `xs-security.json` (deployment step) | manual check in BTP cockpit |
| BE-FR-28 | Draft editing with edit lock (changed 2026-11-13) | `@odata.draft.enabled` on `Interfaces`, `Systems`, `Activities` (CAP lean draft, `bypass_draft`), Decision 8 | `draft.test.js`, `authorization.test.js` |
| BE-FR-29 | Enum values validated | `@assert.range` on `integrationPattern`, `status`, `complexity`, Activity `phase` | `interface.test.js`, `interfaceComplexity.test.js`, `activity.test.js` |
| BE-FR-30 | Status never empty | `not null default 'ACTIVE'` + `BEFORE CREATE/UPDATE` check on `Interfaces` | `interface.test.js` |
| BE-FR-31 | Levels sortable Simple → Medium → Complex | calculated element `complexityOrder` | `interfaceComplexity.test.js` |
| BE-FR-32 | Level fixed after creation | `@Core.Immutable` on `complexity` (CAP drops it on update) | `interfaceComplexity.test.js` |
| BE-FR-33 | System/Activity names trimmed and unique ignoring case | `rejectDuplicateName` (`srv/lib/uniqueName.js`), `@assert.unique` + `errors.js` | `system.test.js`, `activity.test.js` |
| BE-FR-35 | Phase codes sort in phase sequence | enum values `01_PREPARE` … `04_DEPLOY` (no handler); clients sort with `$orderby` | `activity.test.js`, `activityEstimate.test.js` |
| BE-FR-36 | Search Interfaces by part of the name, ignoring case | CAP `$search` + `@cds.search: { name }` (no handler) | `interface.test.js` |
| BE-FR-37 | Text length limits, never truncated | `String(n)` types in `db/schema.cds`, checked by CAP input validation with no handler. CAP also publishes them as `MaxLength` in `$metadata` (FE-EC-26). The length is checked before the BE-FR-33 trim | not tested (CAP behaviour, like BE-FR-16) |
| BE-FR-38 | Read-only code lists with display labels | code-list entities + unmanaged associations + `@readonly` (no handler), Decision 9 | `codeLists.test.js` |

## Next steps

1. Write `db/schema.cds` per the Data model section above.
2. Write `srv/catalog-service.cds` and `srv/catalog-service.js` implementing
   the Decisions section (handlers for recompute, uniqueness, and
   referential-integrity guards).
3. Write the test files listed in Test strategy, one behavior area at a
   time, against SQLite.
4. Only then move to Fiori Elements annotations/frontend design.
