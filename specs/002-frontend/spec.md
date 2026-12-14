# Estimation Tracker — Frontend Spec

## Context and target

The Estimation Tracker keeps a catalog of integration Interfaces. Each
Interface can have one or more complexity levels (Simple, Medium, Complex),
and each level has a breakdown of activity estimates in man-days that add
up to a total. The catalog relies on two master lists: Systems (used as
Source, Destination and Middleware) and Activities (task types).

This spec defines the user-facing application for consulting and
maintaining that catalog and its master data.

**Target users**

- **Viewer**: consults Interfaces, their complexity levels, totals and
  activity breakdown. Cannot change any data.
- **Maintainer**: everything a Viewer can do, plus create, edit (including
  their status) and delete Interfaces, and maintain Systems and Activities.

**Entry points**

- **Interface Catalog**: browse and maintain Interfaces, their complexity
  levels and activity estimates.
- **Master Data**: maintain Systems and Activities.

## User stories

- **FE-US-1**: As a Viewer, I want to see a list of all Interfaces with their
  systems and status, so that I can find the integration I need to estimate.
- **FE-US-2**: As a Viewer, I want to filter the Interface list by name,
  Source and Destination, so that I can narrow the catalog quickly.
- **FE-US-3**: As a Viewer, I want to open an Interface and see all of its
  complexity levels with their totals and assumptions on one page, and
  open a level to see its activity breakdown, so that I can compare levels
  at a glance.
- **FE-US-4**: As a Maintainer, I want to create a new Interface with its
  systems, its complexity levels and the activity estimates of each level
  (entered on the level pages), and save it all at once, so that the
  catalog covers new integrations.
- **FE-US-5**: As a Maintainer, I want to edit an Interface, its complexity
  levels and their estimates, and save or discard all my changes at once,
  so that partial edits never become visible to others. My unsaved changes
  are kept as a draft, so I can continue later.
- ~~**FE-US-6**~~ *(removed)*: Creating a missing Activity while adding an
  estimate line is not supported. Activities are created in Master Data
  first (FE-US-9).
- **FE-US-7**: As a Maintainer, I want to set an Interface's status to Active
  or Inactive while creating or editing it, so that I can retire or
  reinstate it.
- **FE-US-8**: As a Maintainer, I want to delete an Interface I no longer
  need, so that the catalog stays clean.
- **FE-US-9**: As a Maintainer, I want to maintain the list of Systems and
  Activities, so that Interfaces can reference consistent master data.

## Functional requirements (EARS)

Requirements follow EARS and the ID scheme in constitution #11
(`FE-FR-n`, `FE-NFR-n`; backend references are `BE-FR-n`, `BE-NFR-n`).

### Access

- **FE-FR-1**: The application shall provide two entry points: Interface
  Catalog and Master Data.
- **FE-FR-2**: While the user is a Viewer, the application shall present all
  data in read-only mode and shall not offer any create, edit or delete
  action. How the actions are hidden is still open (FE-OQ-4). Until then,
  the backend rejects any write from a Viewer (BE-FR-24).
- **FE-FR-3**: While the user is a Maintainer, the application shall offer
  the create, edit and delete actions described in this spec.

### Interface list

- **FE-FR-4**: The Interface Catalog shall display a list with one row per
  Interface.
- **FE-FR-5**: The Interface list shall show, for each row, the Interface
  name, Source System, Destination System, Middleware System and Status.
- **FE-FR-6**: The Interface list shall display Active and Inactive
  Interfaces to all users.
- **FE-FR-7**: The filter bar above the Interface list shall provide a
  free-text search box that finds Interfaces whose name contains the
  entered text, ignoring case (BE-FR-36). Next to it, the filter bar
  shall offer filters by Source System, Destination System and Status.
- **FE-FR-8**: When the user filters by Source or Destination, the
  application shall let the user choose from the existing Systems. When
  the user filters by Status, the application shall offer only Active and
  Inactive (labels as in FE-FR-30).
- **FE-FR-9**: When the user selects an Interface row, the application shall
  open the Interface detail page.

### Interface detail (read)

- **FE-FR-10**: The Interface detail page shall show the Interface name,
  description, integration pattern, status, Source, Destination and
  Middleware.
- **FE-FR-11**: The Interface detail page shall show all complexity levels of
  the Interface, each with its level, assumptions and total man-days,
  listed in the order Simple, Medium, Complex (BE-FR-31).
- **FE-FR-12**: When the user selects a complexity level, the application
  shall open a level page that shows the level, its assumptions, its total
  man-days and its activity estimates (activity name and man-days).
- **FE-FR-13**: The level page shall list activity estimates by the phase of
  their Activity (Prepare, Explore, Realize, Deploy) and then by Activity
  name (BE-FR-35).
- **FE-FR-14**: Where an Interface has no Middleware, the application shall
  show the Middleware as empty.
- **FE-FR-41**: The application shall display the integration pattern as
  Core Hybrid or Side-by-Side wherever it is shown or edited, never as
  raw codes. While a Maintainer creates or edits an Interface, the
  application shall offer it as a dropdown with only these two values and
  allow it to be left empty (BE-FR-6, BE-FR-29). Clearing the dropdown
  sends no value (`null`), not an empty string. This is confirmed in the
  UI design step.

### Interface maintenance

**Editing model** *(changed 2026-11-13: draft instead of non-draft, after
spike S1)*: the application uses standard draft editing (BE-FR-28). When a
Maintainer creates or edits an Interface, System or Activity, the changes
are kept in a draft in the backend. Only that Maintainer sees the draft.
Everyone else keeps seeing the last saved version until the Maintainer
saves. Saving stores all changes of the draft at once, and discarding
drops the draft. While a Maintainer has a draft open, no other Maintainer
can edit the same object. An unsaved draft is kept between visits, so the
Maintainer can continue later.

**Save scope**: the draft of an Interface covers the Interface header
data, its complexity levels and their activity estimates:

- **Interface page**: Edit, Save and Discard. The Maintainer changes the
  header data and adds or deletes levels and edits their assumptions.
- **Level page**: opened from the levels table. While the Interface is
  being edited, the level page is editable too. The Maintainer changes the
  level's assumptions and its activity estimates. The level page has no
  Save of its own: its changes belong to the Interface draft and are saved
  or discarded on the Interface page.

- **FE-FR-15**: When a Maintainer chooses to create an Interface, the
  application shall let the Maintainer enter name, description,
  optional integration pattern (FE-FR-41), status (default Active), Source,
  Destination and optional Middleware, add complexity levels and, on their
  level pages, activity estimates (FE-FR-43), and then save everything
  with one Save.
- **FE-FR-16**: When a Maintainer chooses to edit an Interface, the
  application shall open a draft of it, in which the Maintainer can change
  its header data (including status) and its complexity levels on the
  Interface page and their activity estimates on the level pages
  (FE-FR-43). The changes stay in the draft until the Maintainer saves or
  discards it.
- **FE-FR-43**: While a Maintainer is creating or editing an Interface, the
  application shall let the Maintainer open a complexity level's page,
  including a level added in the draft and not yet saved, and change its
  assumptions and add, change and delete its activity estimates. These
  changes belong to the Interface's draft and are saved or discarded with
  it (FE-FR-17, FE-FR-18).
- **FE-FR-17**: When the Maintainer saves an Interface, System or Activity,
  the application shall store all changes of its draft together, so that
  either all of them are stored or none (BE-FR-28). If the backend rejects
  the save, the draft and the Maintainer's input are kept (FE-FR-37).
- **FE-FR-18**: When the Maintainer discards a draft, the application shall
  drop all its changes and show the last saved version. When the
  Maintainer discards the creation of a new Interface, System or Activity,
  the application shall store nothing.
- **FE-FR-19**: If a Maintainer leaves an Interface, System or Activity that
  has an unsaved draft, then the application shall let the Maintainer
  either keep the draft to continue later or discard it. Moving between
  the Interface page and its level pages does not leave the draft and asks
  nothing. The exact standard dialog is confirmed in spike S3.
- **FE-FR-20**: When a Maintainer selects Source, Destination or Middleware,
  the application shall let the Maintainer choose only from existing
  Systems.
- **FE-FR-21**: When a Maintainer adds a complexity level, the application
  shall create it with no activity estimates.
- **FE-FR-22**: When a Maintainer adds a complexity level, the application
  shall offer only the levels Simple, Medium and Complex. The level can be
  chosen only when the level is added. Afterwards it is shown read-only
  (BE-FR-32). All three levels are always offered. A level that
  already exists on the Interface is rejected on save (FE-EC-3). Hiding the
  used levels would need custom code (FE-NFR-7). The level is chosen in a
  pop-up before the row is created; the level page then opens (FE-OQ-5).
- **FE-FR-23**: When a Maintainer adds an activity estimate, the application
  shall let the Maintainer choose an existing Activity and enter the
  man-days. Only existing Activities are offered.
- ~~**FE-FR-24**~~ *(removed)*: Activities cannot be created from the
  Interface screens. They are created in Master Data (FE-FR-35).
- **FE-FR-25**: The application shall display a complexity level's total
  man-days as read-only.
- **FE-FR-26**: When the Maintainer saves, the application shall display the
  total man-days of each complexity level as recalculated from its saved
  activity estimates.
- **FE-FR-27**: While the Maintainer is editing, the application shall show
  the last saved total man-days of each complexity level. A complexity
  level that has been added but not yet saved shows 0.00. Changes to
  activity estimates are reflected in the total only after the Maintainer
  saves the Interface (FE-FR-26). No hint is shown; this is accepted
  behaviour.
- **FE-FR-28**: When a Maintainer deletes an Interface, the application shall
  ask for confirmation and, once confirmed, remove the Interface together
  with its complexity levels and activity estimates.
- **FE-FR-29**: When a Maintainer deletes a complexity level, the application
  shall ask for confirmation and, once confirmed, remove the level together
  with its activity estimates when the changes are saved. The standard
  delete confirmation is used.

### Status

- **FE-FR-30**: While a Maintainer creates or edits an Interface, the
  application shall show the status as a dropdown that offers only Active
  and Inactive, displayed with those labels (never raw codes).
- **FE-FR-31**: When a Maintainer creates an Interface, the application shall
  pre-fill the status with Active.
- **FE-FR-32**: When the Maintainer saves, the application shall store a
  status change together with the other pending changes (FE-FR-17). There is
  no separate activate or deactivate action.
- **FE-FR-40**: While an Interface is Inactive, the application shall still
  allow a Maintainer to edit and delete it.

### Master data

- **FE-FR-33**: The Master Data entry point shall provide a list of Systems
  showing their name.
- **FE-FR-34**: The Master Data entry point shall provide a list of
  Activities showing name, description and phase, sorted by phase. The
  order within a phase is not specified for now.
- **FE-FR-42**: The application shall display an Activity's phase as
  "01 - Prepare", "02 - Explore", "03 - Realize" or "04 - Deploy" wherever
  it is shown or edited, never as raw codes. While a Maintainer
  creates or edits an Activity, the application shall offer the phase as a
  dropdown with only these four values (BE-FR-3, BE-FR-29).
- **FE-FR-35**: While the user is a Maintainer, the application shall allow
  creating, editing and deleting Systems and Activities, with the same
  draft, save and discard behaviour as Interfaces (FE-FR-17 to FE-FR-19).
- **FE-FR-36**: The application shall allow creating Systems only from the
  Master Data entry point.

### Messages and validation

- **FE-FR-37**: If a save or delete is rejected, then the application shall
  show the reason to the user and keep the user's input. The reason is
  the backend message, shown unchanged and in English (BE-NFR-1).
- **FE-FR-38**: If a required field (Interface name, Source, Destination,
  complexity level, Activity, man-days, System name, Activity name,
  Activity phase) is
  empty when saving, then the application shall mark the field and prevent
  the save.
- **FE-FR-39**: When a save or delete succeeds, the application shall
  confirm the outcome to the user.

## Non-functional requirements (EARS)

- **FE-NFR-1**: The application shall be usable on desktop, tablet and phone
  screen sizes.
- **FE-NFR-2**: The application shall display all UI texts and messages in
  English.
- **FE-NFR-3**: The application shall keep all UI texts separate from screen
  definitions, so that they can be translated later without changing
  screens. This applies
  to texts defined in the application. Backend messages are not
  translated (BE-NFR-1).
- **FE-NFR-4**: The application shall follow a consistent, standard
  enterprise look and interaction pattern across both entry points.
- **FE-NFR-5**: The application shall be operable with keyboard only and
  readable with a screen reader.
- **FE-NFR-6**: The application shall display man-day values with two
  decimal places and accept at most two decimal places on input.
- **FE-NFR-7**: The application shall use custom (non-standard) screen
  behaviour only where the standard patterns cannot meet a requirement. For this
  reason the activity breakdown is shown on a separate level page (FE-FR-12)
  rather than nested inside the Interface page.

## Edge cases

- **FE-EC-1**: An Interface with no complexity levels: the detail page shows
  an empty complexity area with no error.
- **FE-EC-2**: A complexity level with no activity estimates: its total shows
  0.00.
- **FE-EC-3**: A Maintainer adds a complexity level that already exists on
  the Interface, including two new levels with the same level added in one
  save: the save is rejected and the reason is shown (FE-FR-37).
- **FE-EC-4**: A Maintainer adds the same Activity twice under one complexity
  level, including two new lines with the same Activity in one save: the
  save is rejected and the reason is shown.
- **FE-EC-5**: A Maintainer enters man-days of zero, negative, above 999.99,
  or with more than two decimals (for example 1.257): the value is not
  accepted, it is not rounded, and the reason is shown (BE-FR-16).
  The field is checked as soon as the Maintainer leaves it (not a number,
  more than two decimals, out of range). These are standard checks taken
  from the service metadata (type `Decimal(5,2)`, minimum 0.01, maximum
  999.99), with no custom code. If an invalid value still reaches the
  backend, the save is rejected and the reason is shown (FE-FR-37). That the
  range is checked in the field is confirmed during the UI design step.
- **FE-EC-6**: A Maintainer deletes a System used by any Interface, or an
  Activity used by any estimate: the deletion is rejected and the reason
  is shown.
- **FE-EC-7** *(changed 2026-11-13)*: Two Maintainers want to edit the same
  Interface at the same time: while the first one has a draft open, the
  second one cannot start editing, and the reason is shown. The lock ends
  when the draft is saved or discarded, or after 15 minutes without
  changes (BE-FR-28). The same applies to Systems and Activities.
- **FE-EC-8**: A filter returns no Interfaces: the list shows an empty-state
  message.
- **FE-EC-9**: A Viewer opens a direct link to an edit or create screen: the
  application shows the data read-only, with no create, edit or delete
  action. If a write request still reaches the
  backend, it is rejected with HTTP 403 (BE-FR-24) and the reason is
  shown (FE-FR-37).
- **FE-EC-10**: Source and Destination are the same System, or Middleware is
  the same System as Source or Destination: allowed, no warning
  (BE-FR-8).
- **FE-EC-11**: A user who is signed in but has neither the Viewer nor the
  Maintainer role opens the application: an access-denied message is
  shown and no data is displayed (BE-FR-25).
- **FE-EC-12**: A Maintainer discards the creation of an Interface, System or
  Activity: nothing is stored and the list is unchanged.
- **FE-EC-13**: A Maintainer adds, changes or deletes activity estimates on
  a level page and saves the Interface: after the save, the levels table
  and the level page show the correct total (BE-FR-17).
- **FE-EC-14**: A Maintainer adds the same Activity twice to a complexity
  level and saves once: the save is rejected and the reason is shown
  (BE-FR-15).
- **FE-EC-15**: A Viewer opens a level page: it is shown read-only, with no
  create, edit or delete action (FE-FR-2).
- **FE-EC-16**: A Maintainer wants to change the level of an existing
  complexity row (e.g. Simple to Medium): the level field is read-only
  (FE-FR-22), so the Maintainer deletes the row and adds a new one. Both
  can be done in one Save.
- **FE-EC-17**: A Maintainer swaps the Activities of two estimate lines of the
  same level in one save: the save is rejected and the reason is shown.
  To get the same result, the Maintainer changes the man-days of the two
  lines instead (BE-FR-15).
- **FE-EC-18**: A Maintainer saves a System or Activity whose name already
  exists, ignoring case and leading/trailing spaces (for example
  "unit test " when "Unit Test" exists): the save is rejected and the
  reason is shown (FE-FR-37). Leading and trailing spaces are removed from
  the stored name (BE-FR-33).
- **FE-EC-19**: A complexity level has many large estimates, for example 11
  activities at 999.99 man-days: its total is shown correctly
  (10,999.89), with no overflow (BE-FR-17).
- **FE-EC-20**: An Interface with no integration pattern: the detail page
  shows the pattern as empty with no error, the same as Middleware
  (FE-FR-14). The Interface list has no pattern column (FE-FR-5).
- **FE-EC-21**: A Maintainer changes the man-days of an estimate and has not
  saved yet: the level total still shows the last saved value. It is
  updated after the save (FE-FR-26, FE-FR-27).
- **FE-EC-22** *(changed 2026-11-13)*: A Maintainer has unsaved changes on
  the Interface page and opens a level: the level page opens within the
  same draft, with no confirmation, and the Interface changes stay pending
  (FE-FR-19).
- **FE-EC-23** *(changed 2026-11-13)*: A Maintainer adds a level and has not
  saved the Interface yet: the level page can already be opened, and
  estimates can be added to it. They are all stored with the next Save
  (FE-FR-15, FE-FR-43).
- **FE-EC-24** *(changed 2026-11-13)*: A Maintainer deletes a level and adds
  the same level again before saving: the save succeeds. The new level
  replaces the old one, and the old level's activity estimates are removed
  (BE-FR-11). The new level starts with no estimates and a total of 0.00.
- **FE-EC-25**: A Maintainer deletes an estimate line and adds a new line
  with the same Activity before saving: the save succeeds and the level
  total is correct (BE-FR-15, BE-FR-17).
- **FE-EC-26**: A Maintainer enters more text than a field allows (for
  example an Interface name longer than 200 characters): the field accepts
  no more than the maximum length, which comes from the service metadata
  (`MaxLength`) with no custom code. If a longer value still reaches the
  backend, the save is rejected and the reason is shown (BE-FR-37,
  FE-FR-37). That the field limits input is confirmed in the UI design
  step.
- **FE-EC-27**: A System or Activity is deleted at the same moment as
  another Maintainer saves an Interface or estimate that uses it (very
  rare, accepted, BE-FR-2, BE-FR-5): the Interface or estimate shows that
  field as empty. The Maintainer edits it, chooses another System or
  Activity (the field is required, FE-FR-38), and saves.
- **FE-EC-28** *(new 2026-11-13)*: A System or Activity is deleted while an
  unsaved draft still uses it: the delete is allowed, because only saved
  data blocks it (BE-FR-28). When the draft's owner saves, the save is
  rejected and the reason is shown (FE-FR-37). The Maintainer picks another
  System or Activity and saves again.

## Out of scope

- Quoting / customer project estimations built on top of the catalog.
- Copying an Interface or a complexity level.
- Pre-filling a new complexity level with activities.
- Live recalculation of totals before saving.
- Exporting data to spreadsheets or other files.
- Filters other than the name search, Source, Destination and Status
  (FE-FR-7).
- Creating Systems from the Interface screens.
- History, versioning or audit trail of changes.
- Languages other than English.
- Reordering Activities by drag-and-drop, or ordering them differently
  per Interface (they are ordered by phase, FE-FR-13).
- Taking over another Maintainer's draft before the lock times out.
- Creating Activities from the Interface screens.
- Unique Interface names: two Interfaces may have the same name.

## Open questions

- ~~**FE-OQ-1**~~ *(resolved)*: Roles are enforced by the backend
  (`specs/001-backend/spec.md` BE-FR-21–BE-FR-27). Locally they come from the
  mocked users `maintainer`, `viewer` and `guest`. In production they come
  from the XSUAA role collections `EstimationTracker_Viewer` and
  `EstimationTracker_Maintainer`, assigned in the BTP cockpit.
- ~~**FE-OQ-2**~~ *(resolved)*: The levels are a table on the Interface page,
  ordered Simple → Medium → Complex (FE-FR-11). Each level opens its own
  level page with the activity breakdown (FE-FR-12), which keeps the UI
  standard.
- ~~**FE-OQ-3**~~ *(resolved)*: The Interface list has no default sort
  order. The order is not guaranteed, and users can sort by any column.
- **FE-OQ-4** *(open, revision_v2 H7)*: How does the application hide the
  create, edit and delete actions from Viewers (FE-FR-2, FE-EC-15)? The
  standard Fiori annotations are the same for every user, and the backend
  does not tell the UI the user's role.
  - **Until this is resolved**: the actions may be visible to Viewers. Every
    write a Viewer attempts is rejected by the backend with HTTP 403
    (BE-FR-24), and the reason is shown (FE-FR-37, FE-EC-9). No data is
    changed.
  - **Options under discussion**:
    - **A. Separate apps**: a read-only service and Display apps for
      Viewers, next to Manage apps for Maintainers. No handler code, but
      FE-FR-1 and the launchpad role setup change.
    - **B. Per-user flag**: one service and one app per entry point. A
      per-user "can edit" flag (virtual element plus a small singleton)
      drives the `@UI.CreateHidden`, `@UI.UpdateHidden` and
      `@UI.DeleteHidden` annotations. This needs new backend handlers and
      tests. Whether the Create button on a list page supports this needs a
      short spike.
  - **Still to decide**:
    - whether the actions are hidden or shown disabled (the Fiori guidelines
      recommend hiding actions the user is never authorised for)
    - whether Viewers need the Master Data entry point at all
  - Once decided, the outcome needs a backend requirement (constitution #9)
    and a row in the traceability table.
- ~~**FE-OQ-5**~~ *(resolved 2026-11-13, spike S8 / T059)*: How is the
  level of a new complexity row entered in a draft (FE-FR-22, BE-FR-32)?
  The backend keeps the level only if it is sent in the request that
  creates the draft row: `@Core.Immutable` drops any later change, even on
  a row that is new in the draft.
  - **Resolution**: standard behaviour, with no backend change. With the
    levels table's default creation mode, Fiori elements asks for the
    immutable level in a pop-up **before** it creates the row. So the level
    is sent with the create request and kept, and the level page then
    opens for assumptions and estimates.
  - **Rule**: never set `creationMode: Inline` (or `CreationRow`) for the
    levels table. Those modes create an empty row first and send the level
    as a later change, which the backend drops.

## Traceability (FE → BE)

The backend requirements each frontend item relies on. "UI only" means the
item needs no specific backend behaviour beyond reading the data. How each
BE requirement is implemented and tested is in
`specs/001-backend/plan.md` (FR coverage table). Keep this table updated
whenever a requirement is added, changed or removed (constitution #11).

### Functional requirements

| FE item | Topic | Backend requirements |
|---|---|---|
| FE-FR-1 | Two entry points | — (UI only) |
| FE-FR-2 | Viewer is read-only | BE-FR-21, BE-FR-22, BE-FR-24 |
| FE-FR-3 | Maintainer can create, edit, delete | BE-FR-21, BE-FR-23 |
| FE-FR-4 | One row per Interface | BE-FR-6 |
| FE-FR-5 | List columns | BE-FR-6 |
| FE-FR-6 | Active and Inactive shown to all | BE-FR-9, BE-FR-22 |
| FE-FR-7 | Name search, Source/Destination/Status filters | BE-FR-36 |
| FE-FR-8 | Filter values (existing Systems, status values) | BE-FR-1, BE-FR-29, BE-FR-38 |
| FE-FR-9 | Open the detail page | — (UI only) |
| FE-FR-10 | Interface detail fields | BE-FR-6 |
| FE-FR-11 | Levels with total, ordered Simple → Complex | BE-FR-10, BE-FR-12, BE-FR-17, BE-FR-31 |
| FE-FR-12 | Level page with estimates | BE-FR-14, BE-FR-17 |
| FE-FR-13 | Estimates ordered by phase, then name | BE-FR-35 |
| FE-FR-14 | Empty Middleware | BE-FR-8 |
| FE-FR-15 | Create an Interface with levels and estimates, one Save | BE-FR-6, BE-FR-10, BE-FR-14, BE-FR-28 |
| FE-FR-16 | Edit an Interface in a draft | BE-FR-28 |
| FE-FR-17 | Save all changes of a draft together | BE-FR-17, BE-FR-28 |
| FE-FR-18 | Discard drops the draft | BE-FR-28 |
| FE-FR-19 | Keep or discard the draft when leaving | BE-FR-28 |
| FE-FR-20 | Choose only existing Systems | BE-FR-7 |
| FE-FR-21 | New level has no estimates | BE-FR-14, BE-FR-19 |
| FE-FR-22 | Level values, read-only after creation | BE-FR-10, BE-FR-11, BE-FR-29, BE-FR-32, BE-FR-38 |
| FE-FR-23 | Add an estimate for an existing Activity | BE-FR-14, BE-FR-15, BE-FR-16 |
| ~~FE-FR-24~~ | *(removed)* Activities created in Master Data | BE-FR-4 |
| FE-FR-25 | Total is read-only | BE-FR-18 |
| FE-FR-26 | Total recalculated after save | BE-FR-17 |
| FE-FR-27 | Last saved total while editing; new level 0.00 | BE-FR-17, BE-FR-19 |
| FE-FR-28 | Delete an Interface with its children | BE-FR-20 |
| FE-FR-29 | Delete a level with its estimates | BE-FR-13 |
| FE-FR-30 | Status dropdown | BE-FR-6, BE-FR-29, BE-FR-30, BE-FR-38 |
| FE-FR-31 | Status pre-filled with Active | BE-FR-6 |
| FE-FR-32 | Status saved like any field, no action | BE-FR-9 |
| FE-FR-33 | System list | BE-FR-1 |
| FE-FR-34 | Activity list sorted by phase | BE-FR-3, BE-FR-35 |
| FE-FR-35 | Maintain Systems and Activities | BE-FR-1–BE-FR-5, BE-FR-23, BE-FR-33 |
| FE-FR-36 | Systems created only in Master Data | — (UI only) |
| FE-FR-37 | Show the rejection reason | BE-NFR-1 |
| FE-FR-38 | Required fields | BE-FR-1, BE-FR-3, BE-FR-6, BE-FR-7, BE-FR-14, BE-FR-37 |
| FE-FR-39 | Confirm a successful save or delete | — (UI only) |
| FE-FR-40 | Inactive Interfaces stay editable | BE-FR-9 |
| FE-FR-41 | Integration pattern labels and dropdown | BE-FR-6, BE-FR-29, BE-FR-38 |
| FE-FR-42 | Phase labels and dropdown | BE-FR-3, BE-FR-29, BE-FR-38 |
| FE-FR-43 | Edit a level and its estimates within the Interface draft | BE-FR-12, BE-FR-14, BE-FR-15, BE-FR-16, BE-FR-17, BE-FR-28 |

### Non-functional requirements

| FE item | Topic | Backend requirements |
|---|---|---|
| FE-NFR-1 | Desktop, tablet and phone | — (UI only) |
| FE-NFR-2 | English texts and messages | BE-NFR-1 |
| FE-NFR-3 | UI texts translatable | BE-NFR-1, BE-FR-38 |
| FE-NFR-4 | Consistent standard look | — (UI only) |
| FE-NFR-5 | Keyboard and screen reader | — (UI only) |
| FE-NFR-6 | Two decimal places | BE-FR-16, BE-FR-17 |
| FE-NFR-7 | Custom behaviour only where needed | — (UI only) |

### Edge cases

| FE item | Topic | Backend requirements |
|---|---|---|
| FE-EC-1 | Interface without levels | BE-FR-10 |
| FE-EC-2 | Level without estimates shows 0.00 | BE-FR-19 |
| FE-EC-3 | Duplicate level | BE-FR-11 |
| FE-EC-4 | Duplicate Activity in a level | BE-FR-15 |
| FE-EC-5 | Invalid man-days | BE-FR-16 |
| FE-EC-6 | Delete a System or Activity in use | BE-FR-2, BE-FR-5 |
| FE-EC-7 | Two Maintainers edit at once (edit lock) | BE-FR-28 |
| FE-EC-8 | Filter with no result | — (UI only) |
| FE-EC-9 | Viewer opens an edit link | BE-FR-24 |
| FE-EC-10 | Same System in several roles | BE-FR-8 |
| FE-EC-11 | User without a role | BE-FR-25 |
| FE-EC-12 | Discard a creation | BE-FR-28 |
| FE-EC-13 | Totals after saving estimates | BE-FR-17 |
| FE-EC-14 | Same Activity twice in one save | BE-FR-15 |
| FE-EC-15 | Viewer opens a level page | BE-FR-22, BE-FR-24 |
| FE-EC-16 | Change a level | BE-FR-32 |
| FE-EC-17 | Swap Activities of two lines | BE-FR-15 |
| FE-EC-18 | Duplicate System or Activity name | BE-FR-33 |
| FE-EC-19 | Large total | BE-FR-17 |
| FE-EC-20 | Interface without integration pattern | BE-FR-6 |
| FE-EC-21 | Total while estimates are unsaved | BE-FR-17 |
| FE-EC-22 | Open a level with unsaved Interface changes (same draft) | BE-FR-28 |
| FE-EC-23 | Estimates on a level not saved yet | BE-FR-10, BE-FR-28 |
| FE-EC-24 | Delete and re-add the same level in one Save (replaces it) | BE-FR-11, BE-FR-28 |
| FE-EC-25 | Delete and re-add the same Activity in one Save | BE-FR-15, BE-FR-17 |
| FE-EC-26 | Text longer than the maximum | BE-FR-37 |
| FE-EC-27 | Reference to a System or Activity deleted at the same moment | BE-FR-2, BE-FR-5, BE-FR-7 |
| FE-EC-28 | System or Activity deleted while an unsaved draft uses it | BE-FR-2, BE-FR-5, BE-FR-7, BE-FR-28 |

### Backend requirements not used by the frontend

| BE item | Reason |
|---|---|
| BE-FR-26 | Local role setup (mocked users); no UI behaviour. |
| BE-FR-27 | Production role setup (XSUAA role collections); no UI behaviour. |
| ~~BE-FR-34~~ | Moved to BE-NFR-1. |
