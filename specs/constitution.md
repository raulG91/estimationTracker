# Estimation Tracker — Constitution

1. **Single stack** — Backend code is JavaScript on Node.js via SAP CAP
   (`@sap/cds`) only; no other backend language/framework is introduced.
   *Verify:* no `.java`/`.ts` files or non-CAP framework deps in `srv/`.

2. **Schema is the source of truth** — All persisted entities are defined
   in `.cds` files under `db/`; no service file declares a new persistent
   entity inline. *Verify:* `srv/*.js` contains no `CREATE TABLE`/ad hoc
   entity definitions.

3. **SQLite for dev and tests** — Local development and `node --test` runs
   exclusively against SQLite; any other database target is a deliberate,
   separately-agreed decision before go-live. *Verify:* `package.json`
   `cds.requires.db.kind` is `sqlite` for the `test`/`development` profile.

4. **camelCase everywhere** — All CDS elements, JS variables and function
   names use camelCase; entity/type names use PascalCase. *Verify:* code
   review / lint rule catches deviations.

5. **No dependency changes without sign-off** — No `npm` package is
   added, removed, or upgraded without the user's explicit authorization.
   *Verify:* every `package.json` diff has a corresponding approval in the
   conversation/PR.

6. **Derived fields are never client-writable** — Any value computed from
   other entities (e.g. `totalEstimateDays`) is only ever set by a service
   handler; create/update requests supplying it are ignored or rejected.
   *Verify:* a test exists asserting client-supplied values for that field
   have no effect.

7. **Every handler has a test** — Each custom event handler in `srv/` has
   at least one `node --test` covering its main success path and one
   failure/validation path. *Verify:* every handler file in `srv/lib/` is
   mapped to at least one test file in the `specs/001-backend/plan.md` test
   strategy, and `node --test` passes.

8. **Referential integrity is enforced in code** — Deletions that would
   orphan a reference (e.g. a `System` used by an `Interface`, an
   `Activity` used by an `ActivityEstimate`) are rejected by a handler, not
   left to chance. *Verify:* a test exists exercising each rejection path.

9. **Scope tracks the spec** — The backend implements exactly the entities
   and behavior described in the current `specs/*/spec.md`; any schema or
   scope change is preceded by an update to that spec. *Verify:* a commit
   touching `db/schema.cds` also touches a file under `specs/`.

10. **No premature versioning/history** — Per the agreed data model, the
    catalog keeps a single current value per record; features like
    audit trails or historical snapshots are out of scope unless a future
    spec explicitly introduces them. *Verify:* schema has no
    version/effective-dated tables unless a spec justifies it.

11. **Requirements use EARS and layer-prefixed IDs** — Every functional
    and non-functional requirement is an EARS statement: *The … shall …*
    (ubiquitous), *When …, the … shall …* (event), *While …, the … shall …*
    (state), *If …, then the … shall …* (unwanted behaviour) or
    *Where …, the … shall …* (optional feature). IDs are `BE-FR-n` and
    `BE-NFR-n` for the backend, and `FE-FR-n`, `FE-NFR-n`, `FE-US-n`,
    `FE-EC-n` and `FE-OQ-n` for the frontend. User stories and edge cases
    keep their own formats. Numbers are never reused; a removed or moved
    requirement stays as a struck-through entry. *Verify:*
    `grep -rnE '\b(RF|RNF)-[0-9]|(^|[^-A-Z])FR-[0-9]' specs srv db test`
    returns nothing.
