# Estimation tracker 

This SAP CAP Service is created to handle integration estimations in our company. The proposal is to store different estimations and make simple interact with them.
 Appart from the service a frontend application created with Fiori elements to interact with the service. 

 ## Stack
- Language: Javascript
- Framework: SAP CAP
- Database: sqlite for local development

## Commands 

- `cds deploy` : create/refresh the local `db.sqlite` (schema + code lists); needed on first run and after schema/CSV changes, `cds watch` does not create the tables
- `cds watch` : to start server locally (launchpad sandbox: http://localhost:4004/launchpage.html)
- `node --test`: to run test scenarios
- `mbt build` : build the MTA archive for Cloud Foundry (`mta_archives/estimationTracker_1.0.0.mtar`)
- `cf deploy mta_archives/estimationTracker_1.0.0.mtar` : deploy to the logged-in CF space

## Deployment (Cloud Foundry + SAP Build Work Zone)

- `mta.yaml` deploys the CAP server from the project root (not `gen/srv`), so `db/data` CSVs and `app/*.cds` are included.
- Production uses SQLite **in memory** (`package.json` → `[production]`): the schema and CSV code lists are loaded at every start and all entered data is lost on restart/restage/redeploy. Keep 1 instance.
- Auth in production is XSUAA (`xs-security.json`): role collections `EstimationTracker_Viewer` / `EstimationTracker_Maintainer`.
- The Fiori apps are zipped (`app/*/ui5.yaml`, `ui5-task-zipper`) into the HTML5 Application Repository and launched from a Work Zone site (managed approuter, `app/*/xs-app.json`).
- The apps' manifests use the relative OData URI `odata/v4/catalog/` (needed by Work Zone). Locally `srv/server.js` maps `/<app>/webapp/odata/...` to `/odata/...`.
- `app/launchpage.html` (UI5 sandbox launchpad) is for local development only.

## Project structure

- `db/schema.cds` : domain model (namespace `my.estimationTracker`), source of truth for entities
- `db/data` : CSV data for the read-only code lists (statuses, patterns, complexity levels, phases)
- `srv/catalog-service.cds` : `CatalogService` (`/odata/v4/catalog/`) and its Viewer/Maintainer rules
- `srv/catalog-service.js` : registers the event handlers
- `srv/lib` : handler implementations, one file per concern (validation, derived totals, delete checks, error mapping)
- `srv/server.js` : local-only URL mapping for the apps' relative OData URI
- `app/interfaces`, `app/masterdata` : Fiori elements apps (Interface Catalog, Master Data)
- `app/common.cds` : UI annotations shared by both apps; `app/services.cds` loads each app's `annotations.cds`
- `_i18n` : UI texts used by the annotations
- `test` : `node --test` suites (`@cap-js/cds-test`)
- `specs` : constitution, backend (`001-backend`) and frontend (`002-frontend`) specs, plans and tasks

## Conventions

- Use camelCase for functions and variables

## Important 

- Don't install dependencies without explicit authorization