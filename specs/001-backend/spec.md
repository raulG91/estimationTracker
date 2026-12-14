# Estimation Tracker — Backend Spec

## Context

The company maintains an Excel workbook used as a rate-card / catalog for
estimating SAP Integration Suite interfaces. A summary tab lists every known
interface once per complexity level (Simple / Medium / Complex), together
with its Source, Destination, Middleware and total man-day estimate. A
dedicated detail tab per interface then breaks that total down into the
individual activities/tasks required, each with its own man-day figure that
varies by complexity.

The goal of this project is to replace that spreadsheet with a SAP CAP
backend service (Fiori Elements frontend to follow later) so the catalog can
be maintained centrally and consistently. This spec covers the data model,
the service-layer behaviour (validation, derived totals, referential
integrity) and authorization. UI behaviour is covered by
`specs/002-frontend/spec.md`.

**Decisions confirmed with the user:**
- Scope for now is the **catalog only** — no customer/project quoting layer
  on top of it (that can be layered in later without reworking this model).
- Activities are **mostly a common, shared list** across interfaces, but a
  given interface may need one or two activities specific to it.
- The **total man-days per interface/complexity is always derived** by
  summing its activity estimates — never entered independently — so the
  summary and detail views can never drift apart.
- **No versioning/history** is needed — a single current value per
  interface/activity is sufficient; editing a rate updates it going forward.
- **Source/Destination/Middleware are normalized** into a `System` master
  list rather than free-text fields, to avoid typos and enable value-help.
- **`totalEstimateDays` is a stored field**, kept in sync by service-layer
  handlers (not a calculated/virtual view element).
- **Draft editing** (BE-FR-28): Interfaces, Systems and Activities are
  edited through drafts. Saving an Interface draft writes the Interface,
  its levels and its estimates as one deep update. The rules below must
  hold whether child entries are sent in their own request, nested in a
  parent request (deep create/update), or saved through draft activation.

The model below is implemented in `db/schema.cds`, which is the source of
truth for exact types and annotations. The service is
`srv/catalog-service.cds`, and its handlers are in `srv/lib/`.

## Data model

Five entities (plus four read-only code lists, see below), in
`my.estimationTracker` namespace:

1. **System** (small master/code list)
   - Reused for the Source, Destination and Middleware roles wherever they
     appear on an Interface (e.g. SuccessFactors, SAP ERP, SAP Integration
     Suite/CPI).
   - Fields: `name` (up to 100 characters, BE-FR-37; unique, ignoring case
     and surrounding spaces; BE-FR-33).

2. **Activity** (shared master taxonomy)
   - The common catalog of task types (e.g. Requirements, Design,
     Build/Configuration, Unit Test, Integration Test, Documentation,
     Deployment, Hypercare).
   - Fields: `name` (up to 100 characters, unique; BE-FR-33, BE-FR-37),
     `description` (optional, up to 500 characters, BE-FR-37), `phase`
     (mandatory, the SAP
     Activate phase the activity belongs to: Prepare, Explore, Realize or
     Deploy, stored as `01_PREPARE` … `04_DEPLOY` so that sorting by it
     follows the phase sequence).
   - Interface-specific activities aren't modeled specially — if an
     interface needs a one-off task, a new `Activity` row is simply added
     for it (it just won't be reused elsewhere). No separate "custom text"
     field is needed, keeping one consistent mechanism.

3. **Interface** (the catalog entry — one row per distinct integration,
   matching the "Interface" column in the summary tab)
   - Fields: `name` (up to 200 characters, BE-FR-37; e.g. "Standard
     Integration: EC to SAP ERP for Organizational using middleware"),
     `description` (optional, longer text, up to 1000 characters,
     BE-FR-37), `integrationPattern` (optional, closed enum: `CORE_HYBRID`,
     `SIDE_BY_SIDE`),
     `status` (enum: `ACTIVE`, `INACTIVE`; never empty, defaults to
     `ACTIVE`; BE-FR-6, BE-FR-30).
   - Associations: `source` → System, `destination` → System, `middleware`
     → System (optional, to allow direct point-to-point interfaces with no
     middleware).
   - Note: in the workbook, Source/Destination/Middleware are constant
     across all complexity rows for a given interface (confirmed from the
     sample screenshot), so they belong here, not on the complexity variant
     below.
   - Composition: one Interface has many `InterfaceComplexity` rows.

4. **InterfaceComplexity** (composition child of Interface — one row per
   complexity level actually offered for that interface; not every
   interface has all three, e.g. some skip "Simple")
   - Fields: `complexity` (enum: `SIMPLE`, `MEDIUM`, `COMPLEX`; fixed
     after creation, BE-FR-32),
     `assumptions` (optional free text, up to 1000 characters, BE-FR-37;
     matches the "Assumptions" column),
     `totalEstimateDays` (stored, derived — sum of its
     `ActivityEstimate.estimateDays`, kept in sync by service handlers;
     holds up to 9,999,999.99, BE-FR-17),
     `complexityOrder` (read-only, calculated on read: Simple = 1,
     Medium = 2, Complex = 3; used to list levels in that order).
   - Uniqueness: (`interface`, `complexity`) must not repeat (BE-FR-11;
     handlers plus a DB unique constraint as safety net).
   - Composition: one InterfaceComplexity has many `ActivityEstimate` rows.

5. **ActivityEstimate** (composition child of InterfaceComplexity — one row
   per line in a detail tab)
   - Fields: `estimateDays` (Decimal, man-days for this activity at this
     interface+complexity; 0.01 to 999.99 with at most two decimals,
     BE-FR-16).
   - Association: `activity` → Activity.
   - Uniqueness: (`interfaceComplexity`, `activity`) must not repeat
     (BE-FR-15; handlers plus a DB unique constraint as safety net).

### Relationships at a glance

```
System  ◄──────────┐ (source / destination / middleware)
                    │
Interface ──1:*──► InterfaceComplexity ──1:*──► ActivityEstimate ──*:1──► Activity
 (name, pattern,     (complexity, assumptions,     (estimateDays)
  status, systems)    stored totalEstimateDays)
```

### Code lists (display labels)

Four read-only code lists give a display label for each enum value
(BE-FR-38):

- `InterfaceStatuses`: Active, Inactive
- `IntegrationPatterns`: Core Hybrid, Side-by-Side
- `ComplexityLevels`: Simple, Medium, Complex
- `Phases`: "01 - Prepare", "02 - Explore", "03 - Realize", "04 - Deploy"

Each entry's code is one of the enum values. Its label is stored as
translatable text. The enum fields keep their type and their validation
(BE-FR-29). Each field is linked to its code list by its value, so the
request and response formats do not change. The code-list values ship with
the application and are not maintained by users.

### `totalEstimateDays` maintenance

`totalEstimateDays` is a stored field on `InterfaceComplexity`, kept in sync
by service-layer handlers on `ActivityEstimate` create/update/delete
(recompute the parent's sum whenever a child estimate changes). Chosen over
a calculated/virtual view element because a stored field is simpler to
query, sort and filter on directly from Fiori Elements list reports. The
handlers also cover deep requests (estimates nested in a level or
Interface request); see BE-FR-17 and plan.md Decision 1.

## Functional Requirements (EARS)

Requirements follow EARS and the ID scheme in constitution #11
(`BE-FR-n`, `BE-NFR-n`; frontend references are `FE-FR-n`, `FE-NFR-n`,
`FE-EC-n`).

### Master data: System

- **BE-FR-1**: The system shall maintain a list of Systems, each with a unique
  name (ignoring case and leading/trailing spaces, see BE-FR-33), for use as
  the Source, Destination, or Middleware of an Interface.
- **BE-FR-2**: If a user attempts to delete a System that is referenced by any
  Interface as Source, Destination, or Middleware, then the system shall
  reject the deletion with HTTP 400 and the message "System is being used
  in an interface and cannot be deleted". Accepted limitation: there are
  no database foreign keys, so if a System is deleted at the same moment as
  a save that newly references it, both can succeed. The Interface then
  shows that System as empty, and a Maintainer repairs it by choosing
  another System.

### Master data: Activity

- **BE-FR-3**: The system shall maintain a list of Activities, each with a
  unique name (ignoring case and leading/trailing spaces, see BE-FR-33), a
  phase (Prepare, Explore, Realize or Deploy) and an optional description,
  representing reusable task types.
- **BE-FR-4**: The system shall allow a Maintainer to create a new Activity in
  the Activity list at any time, so that it can then be used in an
  ActivityEstimate. Activities are not created from within an Interface
  request (FE-FR-24 removed).
- **BE-FR-5**: If a user attempts to delete an Activity that is referenced by
  any ActivityEstimate, then the system shall reject the deletion with HTTP
  400 and the message "Activity is being used in an ActivityEstimate and
  cannot be deleted". The same accepted limitation as BE-FR-2 applies: the
  estimate then shows the Activity as empty, and a Maintainer repairs it by
  choosing another Activity or deleting the line.

### Master data: names

- **BE-FR-33**: When a System or Activity is created or updated, the system
  shall store its name without leading and trailing spaces. If the
  resulting name already exists for another record of the same entity,
  compared ignoring case, then the system shall reject the request with
  HTTP 400 and the message "System with this name already exists" or
  "Activity with this name already exists". A name made only of spaces
  counts as empty and is rejected as a missing mandatory field.
  Concurrent saves of the identical name are caught by a database
  constraint and reported with the same message. Interface names do not
  have to be unique.

### Interface catalog

- **BE-FR-6**: The system shall allow an Interface to be created with a name,
  an optional description, an optional integration pattern (Core Hybrid
  or Side-by-Side), a status (Active or Inactive; optional on create,
  defaulting to Active), a Source System, a Destination System, and an
  optional Middleware System.
- **BE-FR-7**: When an Interface is created or updated, the system shall
  require Source and Destination to each reference an existing System
  and, if Middleware is set, Middleware to reference an existing System.
  Otherwise the request is rejected with HTTP 400 (`@assert.target`, no
  handler).
- **BE-FR-8**: Where an Interface represents a direct, middleware-less
  integration, the system shall allow the Middleware association to be
  left unset. The system shall not restrict which Systems are combined:
  Source and Destination may be the same System, and Middleware may be the
  same System as Source or Destination.
- **BE-FR-9**: While an Interface's status is Inactive, the system shall
  retain that Interface and all its InterfaceComplexity and
  ActivityEstimate data and keep them readable, and shall still allow a
  Maintainer to update and delete them. Status is informational and does
  not restrict any operation. It is changed like any other field (no
  separate activate/deactivate action).
- **BE-FR-36**: When a client searches the Interfaces (`$search`), the system
  shall return the Interfaces whose name contains the search text,
  ignoring case. No other field is searched.

### Complexity variants

- **BE-FR-10**: The system shall allow each Interface to have zero or more
  InterfaceComplexity entries, at most one per complexity level (Simple,
  Medium, Complex).
- **BE-FR-11**: If a user attempts to create or update an InterfaceComplexity
  so that its complexity level already exists for the same Interface,
  whether the InterfaceComplexity is sent in its own request, nested in
  an Interface request, or saved through draft activation (BE-FR-28), then
  the system shall reject the request with
  HTTP 400. This also applies when two InterfaceComplexity entries in the
  same save use the same level. Duplicates within one save, and duplicates
  from concurrent saves, are caught by a database constraint and reported
  with the same 400 message. Deleting one level and adding a different
  level in the same save is allowed. Deleting a level and adding the same
  level again in the same save:
  - through draft activation (the Fiori app): allowed. The new level
    replaces the old one, and the old level's estimates are deleted.
  - as separate requests in one `$batch` change set (API clients):
    rejected, and nothing is stored.
- **BE-FR-32**: The system shall set the complexity level of an
  InterfaceComplexity when it is created and shall not allow it to change
  afterwards. If an update includes a different level, then the system
  shall leave the stored level unchanged. To change the level, the entry is
  deleted and a new one is created. In a draft, the level must be sent in
  the request that creates the draft entry. A later change is ignored, even
  before the first save (see FE-OQ-5).
- **BE-FR-12**: The system shall allow an optional free-text Assumptions note
  to be recorded on each InterfaceComplexity.
- **BE-FR-13**: When an InterfaceComplexity is deleted, the system shall
  delete all of its child ActivityEstimate entries.

### Activity estimates

- **BE-FR-14**: The system shall allow each InterfaceComplexity to have zero
  or more ActivityEstimate entries, each referencing one Activity together
  with an estimateDays value.
- **BE-FR-15**: If a user attempts to create or update an ActivityEstimate
  referencing an Activity that already has an estimate under the same
  InterfaceComplexity, whether the ActivityEstimate is sent in its own
  request, nested in an InterfaceComplexity or Interface request, or saved
  through draft activation (BE-FR-28), then
  the system shall reject the request with HTTP 400. This also applies
  when two ActivityEstimate entries in the same save use the same
  Activity. Duplicates within one save, and duplicates from concurrent
  saves, are caught by a database constraint and reported with the same
  400 message. Each change is checked against the data already stored, so
  swapping the Activities of two estimates is rejected. Deleting an
  estimate and adding a new estimate for the same Activity in the same
  save is allowed, and the new estimate is stored.
- **BE-FR-16**: The system shall require estimateDays to be a decimal number
  from 0.01 to 999.99 with at most two decimals. Values outside this range
  or with more decimals are rejected with HTTP 400 and are never rounded.

### Total estimate calculation

- **BE-FR-17**: When ActivityEstimate entries are created, updated, or
  deleted, whether individually, nested in an InterfaceComplexity or
  Interface request, or saved through draft activation (BE-FR-28), the
  system shall recalculate the totalEstimateDays of
  every affected InterfaceComplexity as the sum of the estimateDays of all
  its ActivityEstimate entries. The total holds up to 9,999,999.99 with two
  decimals, so the sum of any realistic number of estimates does not
  overflow. While a draft is being edited, its levels keep the last saved
  total (0 for a level added in the draft). The total is recalculated
  when the draft is saved.
- **BE-FR-18**: The system shall expose totalEstimateDays as a stored,
  read-only field that a user cannot edit directly.
- **BE-FR-19**: While an InterfaceComplexity has zero ActivityEstimate
  entries, the system shall report its totalEstimateDays as zero.

### Deletion integrity

- **BE-FR-20**: When an Interface is deleted, the system shall delete all of
  its InterfaceComplexity entries and, transitively, their
  ActivityEstimate entries.

### Authorization

- **BE-FR-21**: The system shall define two roles: `Viewer` and `Maintainer`.
- **BE-FR-22**: While a user has the Viewer or Maintainer role, the system
  shall allow reading Systems, Activities, Interfaces, InterfaceComplexity
  and ActivityEstimate entries.
- **BE-FR-23**: While a user has the Maintainer role, the system shall allow
  creating, updating and deleting Systems, Activities, Interfaces,
  InterfaceComplexity and ActivityEstimate entries, and invoking any
  action on them.
- **BE-FR-24**: If a user without the Maintainer role attempts to create,
  update or delete any entry, or to invoke any action, then the system
  shall reject the request with HTTP 403.
- **BE-FR-25**: If an authenticated user has neither the Viewer nor the
  Maintainer role, then the system shall reject every request with HTTP
  403. If a request is not authenticated, then the system shall reject it
  with HTTP 401.
- **BE-FR-26** (role assignment, local): While running in development or
  test, the system shall use CAP mocked authentication with these users (empty passwords):
  `maintainer` (Maintainer), `maintainer2` (Maintainer, a second editor
  for the edit-lock tests of BE-FR-28), `viewer` (Viewer) and `guest`
  (no role).
- **BE-FR-27** (role assignment, production): While deployed to SAP BTP
  Cloud Foundry, the system shall obtain the roles from XSUAA scopes `Viewer` and
  `Maintainer`. These are exposed as role templates and as the role
  collections `EstimationTracker_Viewer` and
  `EstimationTracker_Maintainer`, which BTP administrators assign to users
  or to identity-provider groups.

### Editing model

- **BE-FR-28** *(changed 2026-11-13: draft instead of last write wins,
  after frontend spike S1)*: The system shall provide draft editing for
  Interfaces (together with their complexity levels and activity
  estimates), Systems and Activities:
  - When a Maintainer starts editing an entry or creates a new one, the
    system shall create a draft that only that user can read and change.
    Other users keep reading the saved version.
  - While a draft exists for an entry, if another user attempts to edit
    the entry, then the system shall reject the request with HTTP 409. The
    lock lasts until the draft is saved or discarded, or until CAP's lock
    timeout (15 minutes without changes) has passed.
  - When a draft is saved, the system shall store all its changes in one
    transaction and apply every rule of this spec. If a rule rejects the
    save, the system shall store nothing, keep the draft, and return the
    reason.
  - When a draft is discarded, the system shall delete it and keep the
    saved version unchanged.
  - The system shall delete drafts that have not been changed for 30 days
    (CAP default).
  - The delete checks of BE-FR-2 and BE-FR-5 consider saved entries only.
    A System or Activity used only by an unsaved draft can be deleted, and
    saving that draft is then rejected with HTTP 400.
  - API clients and tests can still write saved entries directly, without
    a draft, by sending `IsActiveEntity: true` on create (CAP
    `bypass_draft`). The same rules apply.

### Value validation

- **BE-FR-29**: If a request sets `integrationPattern`, `status`,
  `complexity` or an Activity's `phase` to a value outside its defined set
  (Core Hybrid / Side-by-Side; Active / Inactive; Simple / Medium /
  Complex; Prepare / Explore / Realize / Deploy), then the
  system shall reject the request with HTTP 400. This applies whether the
  entry is sent in its own request or nested in a parent request.
  `integrationPattern` is optional (BE-FR-6), so it may be left out or set
  to no value (`null`), which clears it. An empty string is not "no
  value": it is outside the defined set and is rejected with HTTP 400.
- **BE-FR-30**: If a request sets an Interface's `status` to empty, then the
  system shall reject the request with HTTP 400.
- **BE-FR-37**: If a request sets a text field to a value longer than its
  maximum length (System and Activity name: 100 characters; Activity
  description: 500; Interface name: 200; Interface description and level
  assumptions: 1000), then the system shall reject the request with HTTP
  400 and store nothing. Values are never truncated. The length is checked
  on the value as sent, before leading and trailing spaces are removed
  (BE-FR-33). This applies whether the entry is sent in its own request or
  nested in a parent request.

### Display order

- **BE-FR-31**: The system shall expose for each InterfaceComplexity a
  read-only `complexityOrder` (Simple = 1, Medium = 2, Complex = 3) that
  clients can sort by, so that levels can be listed in the order Simple,
  Medium, Complex. A client-supplied value shall have no effect
  (constitution #6).
- **BE-FR-35**: The system shall store an Activity's phase with a code whose
  number prefix follows the phase sequence (`01_PREPARE`, `02_EXPLORE`,
  `03_REALIZE`, `04_DEPLOY`), so that clients can list Activities by phase
  (FE-FR-34), and the activity estimates of a level by phase and
  then by Activity name (FE-FR-13).

### Display labels

- **BE-FR-38**: The system shall provide a read-only code list for each of
  `status`, `integrationPattern`, `complexity` and an Activity's `phase`.
  Each code list gives every value of the field a display label:
  - Active, Inactive
  - Core Hybrid, Side-by-Side
  - Simple, Medium, Complex
  - "01 - Prepare", "02 - Explore", "03 - Realize", "04 - Deploy"

  The system shall link each field to its code list, so that clients can
  show and offer the labels instead of the codes (FE-FR-8, FE-FR-22,
  FE-FR-30, FE-FR-41, FE-FR-42).
  - The codes in each code list shall be exactly the values the field
    accepts (BE-FR-29).
  - The labels shall be stored as translatable texts, so that a language
    can be added without a schema change (FE-NFR-3).
  - While a user has the Viewer or Maintainer role, the system shall allow
    reading the code lists.
  - If a user attempts to create, update or delete a code-list entry, then
    the system shall reject the request.

### Messages

- ~~**BE-FR-34**~~ *(moved to BE-NFR-1, a non-functional requirement)*.

## Non-functional Requirements (EARS)

- **BE-NFR-1** (formerly BE-FR-34): When the system rejects a request, it
  shall return a message in English that states the reason. Messages are
  defined in the service handlers and are not translated, because
  languages other than English are out of scope. If translation is needed
  later, the messages move to `_i18n/messages.properties` with
  UPPER_SNAKE_CASE keys (the style of CAP's own keys, e.g.
  `ASSERT_MANDATORY`). CAP then resolves them by the user's locale, and
  the only handler change is to pass the key instead of the text.

## Status

**Implemented:**
- Data model (`db/schema.cds`).
- Service and handlers (`srv/catalog-service.cds`, `srv/lib/`).
- Authorization with mocked users (BE-FR-21–BE-FR-27).
- Test suite (`node --test`) covering BE-FR-1 to BE-FR-37, except where
  plan.md's coverage table says otherwise:
  - BE-FR-8 (same-System combinations), BE-FR-16 (upper limit and
    decimals) and BE-FR-37 are CAP behaviour and not tested.
  - BE-FR-27 is a manual check.
  - BE-FR-28 (draft editing) is specified but not implemented yet; see
    below.
- BE-NFR-1 (English messages) is met by the handler texts; it needs no
  test of its own.

**Open:**
- Fiori Elements frontend design (`specs/002-frontend/spec.md`), including
  the UI annotations deferred in plan.md (sort orders, filter fields,
  display labels).
- Draft editing (BE-FR-28, changed 2026-11-13): `@odata.draft.enabled`,
  the `maintainer2` user (BE-FR-26), the existing tests adapted (create
  saved entries with `IsActiveEntity: true`) and new draft-flow tests. These
  are tasks T051–T058 in `specs/002-frontend/tasks.md`.
- Deployment:
  - `cds add xsuaa` / `mta` with `xs-security.json` and `@sap/xssec`,
    after dependency sign-off (constitution #5).
  - On HANA, CSV data in `db/data/` is reset to the file contents on every
    deploy. Ship CSVs only for the code lists (BE-FR-38), never for
    Systems, Activities or Interfaces.
  - HANA's unique-violation code in `srv/lib/errors.js`.
  - Production database decision (constitution #3, revision_v2 M14).
    Re-verify on it the behaviours so far tested only on SQLite: the total
    overflow (BE-FR-17), `$search` ignoring case (BE-FR-36), the
    unique-violation mapping and the case-insensitive name check
    (BE-FR-11, BE-FR-15, BE-FR-33).
