# Estimation Tracker

Estimation Tracker is a central catalog of **integration interface estimates** (for example SAP
Integration Suite interfaces between SuccessFactors and SAP ERP). It replaces the Excel workbook
the company used as a rate card.

Each **Interface** connects a Source and a Destination system, optionally through a Middleware
system. It can be estimated at up to three **complexity levels** (Simple, Medium, Complex). Each
level breaks down into **activity estimates** in man-days, and the level's total is always
**derived** from those estimates. It is never typed in, so the summary and the breakdown can't
drift apart.

The project has two parts:

- an **SAP CAP service** (Node.js) that stores the catalog and enforces its rules
- two **SAP Fiori elements apps**, *Interface Catalog* and *Master Data*, to consult and
  maintain it

## Features

- **Interface Catalog app**: list, filter and search Interfaces. Open an Interface to see its
  complexity levels, their totals and assumptions, and the activity breakdown of each level.
- **Master Data app**: maintain the **Systems** (used as Source, Destination or Middleware) and
  the **Activities** (task types, each tied to an SAP Activate phase).
- **Draft editing**: Interfaces, Systems and Activities are edited as drafts. Saving an
  Interface writes the Interface, its levels and its estimates in one step.
- **Derived totals**: `totalEstimateDays` is recalculated by the service whenever an estimate is
  created, changed or deleted. Clients can't write it.
- **Validation**: names are unique (case and surrounding spaces are ignored), each complexity
  level and each activity appear only once per parent, and estimates must be between 0.01 and
  999.99 days.
- **Referential integrity**: a System or Activity that is still in use can't be deleted.
- **Authorization**: **Viewer** can only read. **Maintainer** can read and write everything.

## Tech stack

| Layer | Technology |
|---|---|
| Runtime | Node.js ≥ 22 |
| Backend | SAP CAP (`@sap/cds` 10), JavaScript |
| Database | SQLite: a file (`db.sqlite`) locally, in memory in production |
| Frontend | SAP Fiori elements (OData V4), SAPUI5 loaded from `ui5.sap.com` |
| Auth | Mocked users locally, XSUAA in production |
| Hosting | SAP BTP Cloud Foundry, HTML5 Application Repository, SAP Build Work Zone |

## Data model

The model is in `my.estimationTracker` ([db/schema.cds](db/schema.cds)) and is exposed by
`CatalogService` at `/odata/v4/catalog/` ([srv/catalog-service.cds](srv/catalog-service.cds)).

| Entity | Description |
|---|---|
| `System` | Master list of systems, reused for the Source, Destination and Middleware roles |
| `Activity` | Shared list of task types (name, description, SAP Activate `phase`) |
| `Interface` | A catalog entry: name, description, integration pattern, status, and the source, destination and middleware systems |
| `InterfaceComplexity` | One complexity level of an Interface (`SIMPLE` / `MEDIUM` / `COMPLEX`): assumptions and derived `totalEstimateDays` |
| `ActivityEstimate` | Man-days for one Activity at one complexity level |

`Interface` → `InterfaceComplexity` → `ActivityEstimate` are compositions: deleting a parent
deletes its children.

Four read-only code lists supply the display texts. Their values are loaded from
[db/data/](db/data):

| Code list | Values |
|---|---|
| `InterfaceStatuses` | `ACTIVE`, `INACTIVE` |
| `IntegrationPatterns` | `CORE_HYBRID`, `SIDE_BY_SIDE` |
| `ComplexityLevels` | `SIMPLE`, `MEDIUM`, `COMPLEX` |
| `Phases` | `01_PREPARE`, `02_EXPLORE`, `03_REALIZE`, `04_DEPLOY` |

## Project structure

| Path | Contents |
|---|---|
| `app/interfaces/` | Interface Catalog app (Fiori elements, `annotations.cds`, `webapp/`, `ui5.yaml`, `xs-app.json`) |
| `app/masterdata/` | Master Data app (Systems and Activities) |
| `app/common.cds` | UI annotations shared by both apps (labels, value helps) |
| `app/services.cds` | Entry point that loads each app's `annotations.cds` |
| `_i18n/` | UI texts (English) used by the annotations |
| `app/launchpage.html`, `app/launchpage/` | Local UI5 sandbox launchpad. Local development only |
| `db/schema.cds` | Domain model |
| `db/data/` | CSV data for the code lists |
| `srv/catalog-service.cds` | OData service definition and authorization rules |
| `srv/catalog-service.js` | Registers the event handlers |
| `srv/lib/` | Handler implementations (validation, derived totals, delete checks, error mapping) |
| `srv/server.js` | Local-only URL mapping for the apps' relative OData URI |
| `test/` | `node --test` suites built on `@cap-js/cds-test` |
| `specs/` | Constitution, specs, plans and tasks for the backend and frontend |
| `mta.yaml`, `xs-security.json` | Cloud Foundry deployment descriptor and XSUAA roles |

## Getting started (local)

### Prerequisites

- [Node.js](https://nodejs.org/) 22 or later
- SAP CAP development kit installed globally:

  ```sh
  npm install -g @sap/cds-dk
  ```

### Install and run

```sh
npm install
cds deploy      # creates db.sqlite with the schema and loads the code lists
cds watch       # starts the server on http://localhost:4004 and restarts it on changes
```

Run `cds deploy` again after changing `db/schema.cds` or the CSV files. `cds watch` does not
create the tables in `db.sqlite` itself. Without them, requests fail with `no such table`.

In VS Code you can also start the server from **Terminal → Run Task → cds watch**.

### Local URLs

| URL | What it is |
|---|---|
| http://localhost:4004/launchpage.html | Sandbox launchpad with the *Interface Catalog* and *Master Data* tiles |
| http://localhost:4004/interfaces/webapp/index.html | Interface Catalog app on its own |
| http://localhost:4004/masterdata/webapp/index.html | Master Data app on its own |
| http://localhost:4004/odata/v4/catalog/ | OData V4 service (`$metadata`, entity sets) |
| http://localhost:4004/ | CAP index page |

### Local users

Locally the app uses CAP's mocked authentication, configured in `package.json`. The browser
asks for basic-auth credentials. Enter one of the users below and leave the password empty.

| User | Role | Access |
|---|---|---|
| `maintainer` | Maintainer | Read and write everything |
| `maintainer2` | Maintainer | Same as `maintainer` (useful for testing draft edit locks) |
| `viewer` | Viewer | Read only |
| `guest` | — | Signed in but no role: every request returns **403** |

Requests without credentials return **401**.

To switch users, close the browser (or use a private window), because the browser caches
basic-auth credentials.

## Running tests

```sh
node --test
```

The tests start the service in memory with `@cap-js/cds-test`, so they don't touch
`db.sqlite`.

| Test file | Covers |
|---|---|
| `system.test.js` | Systems: unique names, delete blocked while referenced |
| `activity.test.js` | Activities: unique names, delete blocked while referenced |
| `interface.test.js` | Interfaces: required and existing systems, search by name, cascade delete |
| `interfaceComplexity.test.js` | Complexity levels: one per level, level is immutable |
| `activityEstimate.test.js` | Estimates: range, one per activity per level |
| `totalEstimateDays.test.js` | Derived totals, including deep create and update |
| `draft.test.js` | Draft editing, checks on save, edit locks |
| `authorization.test.js` | Viewer, Maintainer and no-role access |
| `codeLists.test.js` | Code lists and their texts |

## Deployment (SAP BTP Cloud Foundry + SAP Build Work Zone)

### Prerequisites

- [Cloud MTA Build Tool](https://sap.github.io/cloud-mta-build-tool/) (`mbt`)
- [Cloud Foundry CLI](https://docs.cloudfoundry.org/cf-cli/) with the
  [MultiApps plugin](https://github.com/cloudfoundry/multiapps-cli-plugin)
- A subaccount with **SAP Build Work Zone, standard edition** subscribed and a CF space you are
  logged in to (`cf login`)

### Build and deploy

```sh
mbt build
cf deploy mta_archives/estimationTracker_1.0.0.mtar
```

`mta.yaml` creates:

- `estimationTracker-srv`: the CAP server. It is deployed from the project root (not
  `gen/srv`), so the `db/data` CSVs and the `app/*.cds` annotations are included.
- The two UI apps, built with the UI5 CLI and zipped (`ui5-task-zipper`) into the **HTML5
  Application Repository**.
- The services `xsuaa` (`estimationTracker-auth`), `destination` and `html5-apps-repo`, plus
  the destinations the Work Zone managed approuter uses (`srv-api`, see `app/*/xs-app.json`).

### After deploying

1. In the BTP cockpit, assign the role collections **`EstimationTracker_Viewer`** or
   **`EstimationTracker_Maintainer`** to users (defined in `xs-security.json`).
2. In Work Zone, refresh the **HTML5 Apps** content channel, then add *Interface Catalog* and
   *Master Data* to a site.

> **⚠ Production limits (demo setup)**
>
> - Production uses **in-memory SQLite**. The schema and code lists are loaded at every start,
>   and **all entered data is lost** on every restart, restage or redeploy.
> - Keep the server at **1 instance**. Each instance would have its own separate database.
>
> A persistent database such as SAP HANA Cloud is a separate decision that has to be agreed
> before go-live (see the constitution).

The apps' manifests use the relative OData URI `odata/v4/catalog/`, which Work Zone requires.
Locally, [srv/server.js](srv/server.js) maps `/<app>/webapp/odata/...` to `/odata/...` so the
same manifests also work with `cds watch`.

## Specifications

The project is spec-driven. Requirements are written in EARS and carry layer-prefixed IDs
(`BE-FR-n`, `BE-NFR-n` for the backend; `FE-FR-n`, `FE-US-n`, … for the frontend). These IDs
are referenced in the code comments and the test names.

| Document | Purpose |
|---|---|
| [specs/constitution.md](specs/constitution.md) | Rules that every change must follow |
| [specs/001-backend/spec.md](specs/001-backend/spec.md) | Backend data model, behaviour and authorization ([plan](specs/001-backend/plan.md), [tasks](specs/001-backend/tasks.md)) |
| [specs/002-frontend/spec.md](specs/002-frontend/spec.md) | Fiori apps ([plan](specs/002-frontend/plan.md), [tasks](specs/002-frontend/tasks.md), [manual test script](specs/002-frontend/test-script.md)) |

## Conventions

- camelCase for functions, variables and CDS elements. PascalCase for entity and type names.
- Every custom handler in `srv/lib/` has tests for its success path and at least one failure
  path.
- No npm dependency is added, removed or upgraded without explicit approval.
- Any schema or scope change is preceded by an update to the relevant spec.

See [specs/constitution.md](specs/constitution.md) for the full list.

## Learn more

- SAP CAP documentation: https://cap.cloud.sap/docs/
- SAP Fiori elements: https://ui5.sap.com/#/topic/03265b0408e2432c9571d6b3feb6b1fd
