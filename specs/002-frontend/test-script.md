# Estimation Tracker — Frontend Test Script (002-frontend)

Manual test script for the two Fiori elements apps (`plan.md`,
Verification step 3). There are no automated UI tests yet: OPA5/wdi5 need
new dependencies and sign-off (constitution #5).

- **Part 1** (T048): one or more steps for each functional requirement
  (FE-FR).
- **Part 2** (T049): one or more steps for each edge case (FE-EC) and
  non-functional requirement (FE-NFR).

Run it in T050, and again after any change to the annotations, the
manifests or the UI5 version. Write **Pass** or **Fail + a short note** in
the Result column.

## Setup

1. Run `cds watch` in the project root.
2. Open `http://localhost:4004/launchpage.html`. The browser asks for a user
   name; the password is empty.
3. Users (mocked, `package.json`):

   | User | Role | Used for |
   |---|---|---|
   | `maintainer` | Maintainer | Most steps |
   | `maintainer2` | Maintainer | Edit lock (E07) |
   | `viewer` | Viewer | Read-only steps (F30, E09, E15) |
   | `guest` | none | Access denied (E11) |

   The browser remembers the user. Use a **separate private window** (or
   browser profile) for each user, and close it to sign out.
4. Open the browser dev tools (F12) where a step says "dev tools". In the
   Network tab, filter on `$batch`.

### Test data

The project has no sample data for Systems, Activities or Interfaces
(`db/data/` holds only the code lists). Part 1 creates the data it needs,
so run Part 1 in order. Part 2 reuses that data.

| Kind | Records created in Part 1 |
|---|---|
| Systems | SAP SuccessFactors, SAP Concur, SAP Integration Suite |
| Activities | Kickoff (01 - Prepare), Fit-gap (02 - Explore), Design (02 - Explore), Build (03 - Realize), Cutover (04 - Deploy) |
| Interface A | "Employee master data SuccessFactors to Concur": SuccessFactors → Concur via Integration Suite, levels Simple, Medium and Complex |
| Interface B | "Inactive test interface": no Middleware, no pattern, status Inactive |

### Open tasks that affect steps

- **T028** (filter fields Source, Destination, Status) is not done yet:
  F11 and F12 fail until it is.
- **T026** (spike S7, what `guest` sees) is not done yet: record the
  observed screen in E11.

---

## Part 1 — Functional requirements (FE-FR)

All steps as `maintainer` unless the User column says otherwise.

### A. Entry points and master data

| # | Req | User | Steps | Expected result | Result |
|---|---|---|---|---|---|
| F01 | FE-FR-1 | maintainer | Open `/launchpage.html`. Open each tile, then go back with the shell's back arrow. | Two tiles: **Interface Catalog** and **Master Data**. Interface Catalog opens the Interface list. Master Data opens one list with two tabs, **Systems** and **Activities**. | |
| F02 | FE-FR-33, FE-FR-35, FE-FR-39 | maintainer | Master Data → Systems tab → **Create**. Enter the name "SAP SuccessFactors", **Save**. Repeat for "SAP Concur" and "SAP Integration Suite". | Create opens the System page in edit mode. Save shows a success message. The Systems tab lists the three Systems by name, and the tab count goes up. | |
| F03 | FE-FR-34, FE-FR-42, FE-FR-35 | maintainer | Activities tab → **Create**. Open the Phase dropdown. Create, in this order: Cutover (04), Design (02), Kickoff (01), Build (03), Fit-gap (02), each with a short description. | The dropdown offers exactly "01 - Prepare", "02 - Explore", "03 - Realize", "04 - Deploy", never codes like `02_EXPLORE`. The tab shows name, description and phase (as label), sorted by phase: Kickoff, Design/Fit-gap, Build, Cutover. | |
| F04 | FE-FR-35, FE-FR-17, FE-FR-18, FE-FR-19 | maintainer | (a) Open "Build" → **Edit** → change the description → **Save**. (b) Open "SAP Concur" → **Edit** → change the name → **Discard**. (c) **Edit** again, change the name, then go back to the list. (d) Create a System "Temp", **Save**, then delete it from its page or from the list. | (a) The new description is stored and shown. (b) The original name is shown again. (c) A dialog offers to keep or discard the draft; choose **Discard**. (d) Delete asks for confirmation; "Temp" is removed and a success message is shown. | |

### B. Create an Interface

| # | Req | User | Steps | Expected result | Result |
|---|---|---|---|---|---|
| F05 | FE-FR-3, FE-FR-15, FE-FR-20, FE-FR-30, FE-FR-31, FE-FR-36, FE-FR-41 | maintainer | Interface Catalog → **Create**. Check the Status, Integration Pattern, Source, Destination and Middleware fields. Fill in Interface A: name, description, Source SAP SuccessFactors, Destination SAP Concur, Middleware SAP Integration Suite, pattern **Core Hybrid**. | The page opens in edit mode. Status is pre-filled with **Active**, and its dropdown offers only Active and Inactive. Pattern offers only Core Hybrid and Side-by-Side and can be left empty. The System value helps list only existing Systems and have **no create option**. Maintainers see Create, Edit and Delete. | |
| F06 | FE-FR-21, FE-FR-22, FE-FR-27 | maintainer | In the Complexity Levels table, choose **Create**. Open the level dropdown in the pop-up and choose **Complex**. | A pop-up asks for the level before the row is created, offering Simple, Medium and Complex. The level page then opens, with no estimates and a total of 0.00. | |
| F07 | FE-FR-23, FE-FR-43 | maintainer | On the Complex level page (not saved yet), add estimates: Fit-gap 4, Design 6, Kickoff 1.5, Cutover 2. Open the Activity value help first. Go back to the Interface page, then add **Simple** (Kickoff 1, Design 2.5) and **Medium** (no estimates) the same way. | The Activity value help lists only existing Activities, with name and phase. The level page has **no Save** of its own. Going back to the Interface page asks nothing. | |
| F08 | FE-FR-15, FE-FR-17, FE-FR-26, FE-FR-39 | maintainer | dev tools open. On the Interface page, choose **Save**. | One Save stores the header, the three levels and their estimates: the Network tab shows one `$batch` with the `draftActivate` call. A success message is shown. Totals: Complex 13.50, Simple 3.50, Medium 0.00. | |
| F09 | FE-FR-15 | maintainer | Create Interface B: name "Inactive test interface", Source and Destination SAP Concur, no Middleware, no pattern, status **Inactive**, no levels. **Save**. | Saved with no error. | |

### C. Interface list

| # | Req | User | Steps | Expected result | Result |
|---|---|---|---|---|---|
| F10 | FE-FR-4, FE-FR-5 | maintainer | Open the Interface list and choose **Go** if needed. | One row per Interface. Columns: name, Source System, Destination System, Middleware System, Status. Systems show by name and status shows as Active/Inactive. There is no pattern or description column. | |
| F11 | FE-FR-6 | viewer and maintainer | Look at the list as each user. | Interface A (Active) and Interface B (Inactive) are both listed for both users. | |
| F12 | FE-FR-7 | maintainer | Type `employee` in the search box and choose Go. Then `MASTER DATA`. Then clear it. | Both searches find Interface A (part of the name, case ignored). The filter bar shows filters for Source System, Destination System and Status (needs T028). | |
| F13 | FE-FR-8 | maintainer | Open the value help of the Source and Destination filters, and the Status filter. Filter Status = Inactive. | Source and Destination offer the existing Systems. Status offers only Active and Inactive. With Status = Inactive, only Interface B is listed. | |
| F14 | FE-FR-9 | maintainer | Select the row of Interface A. | The Interface page opens in display mode. | |

### D. Interface page and level page (read)

| # | Req | User | Steps | Expected result | Result |
|---|---|---|---|---|---|
| F15 | FE-FR-10, FE-FR-41 | maintainer | Look at the General section of Interface A. | Name, description, Integration Pattern ("Core Hybrid", not a code), Status, Source, Destination and Middleware are shown. | |
| F16 | FE-FR-14 | maintainer | Open Interface B. | Middleware (and pattern) are shown as empty, with no error. | |
| F17 | FE-FR-11, FE-FR-25 | maintainer | On Interface A, look at the Complexity Levels table. Choose **Edit**, look again, then **Discard**. | Rows in the order Simple, Medium, Complex (they were created Complex first). Columns: level, assumptions, total man-days. The total is not editable, also in edit mode. | |
| F18 | FE-FR-12, FE-FR-13 | maintainer | Open the **Complex** level. | The page shows the level, assumptions, total and an estimates table (Activity, Phase, Man-Days). Order: Kickoff (01 - Prepare), Design and Fit-gap (02 - Explore, by name), Cutover (04 - Deploy). The phase shows as its label. | |

### E. Edit, save and discard an Interface

| # | Req | User | Steps | Expected result | Result |
|---|---|---|---|---|---|
| F19 | FE-FR-16, FE-FR-43, FE-FR-17, FE-FR-27 | maintainer | dev tools open. Interface A → **Edit**. Change the description. Open the Simple level: change the assumptions, change Kickoff to 2, delete Design, add Build 3. Note the total, go back and **Save**. | The level opens in the same draft with no dialog. Before Save, the Simple total still shows 3.50 (last saved). Save stores all changes together: one `$batch` with `draftActivate`. | |
| F20 | FE-FR-26 | maintainer | After F19, look at the levels table, then open Simple. | The total is 5.00 in the levels table and on the level page. | |
| F21 | FE-FR-41 | maintainer | dev tools open. **Edit** Interface A, clear the Integration Pattern, **Save**. Then set it back to Core Hybrid and **Save**. | In the PATCH request for the draft, the body has `"integrationPattern": null`, not `""`. The page shows the pattern as empty, then as Core Hybrid again. | |
| F22 | FE-FR-18 | maintainer | (a) **Edit** Interface A, change the name, **Discard**. (b) Choose **Create** on the list, enter a name, **Discard**. | (a) The saved name is shown again. (b) No new Interface appears in the list. | |
| F23 | FE-FR-19 | maintainer | **Edit** Interface A, change the description, go back to the list. Choose **Keep Draft**. Open Interface A again. Then choose **Discard**. | Leaving shows the keep/discard dialog. The kept draft is still there on return, with the change. Moving between the Interface page and level pages never shows the dialog. | |

### F. Status

| # | Req | User | Steps | Expected result | Result |
|---|---|---|---|---|---|
| F24 | FE-FR-30, FE-FR-32 | maintainer | **Edit** Interface A, set Status to **Inactive** and change the description, **Save**. Then set it back to **Active**, **Save**. | Both changes are stored with one Save. There is no separate Activate/Deactivate button. | |
| F25 | FE-FR-40 | maintainer | Open Interface B (Inactive) → **Edit** → change the description → **Save**. | Editing works as for an Active Interface. | |

### G. Deletes

| # | Req | User | Steps | Expected result | Result |
|---|---|---|---|---|---|
| F26 | FE-FR-29 | maintainer | **Edit** Interface A, select the Medium row, **Delete**. Before saving, check in a `viewer` window that Medium still exists. Then **Save**. | A confirmation is asked. The row leaves the draft at once, but the saved data keeps it until Save. After Save, Medium is gone with its estimates. | |
| F27 | FE-FR-28, FE-FR-39, FE-FR-40 | maintainer | Create an Interface "Delete me" with one level and one estimate, **Save**, set it Inactive, **Save**. Delete it from its page. | A confirmation is asked. A success message is shown. The Interface is gone from the list, with its level and estimate. | |

### H. Messages and validation

| # | Req | User | Steps | Expected result | Result |
|---|---|---|---|---|---|
| F28 | FE-FR-38 | maintainer | (a) Create an Interface and choose **Save** with name, Source and Destination empty. (b) On a level page, add an estimate row with no Activity and no man-days, **Save**. (c) Create a System with no name; an Activity with no name and no phase. **Save** each. | Each empty required field is marked, and the Save does not go through. Discard the drafts afterwards. | |
| F29 | FE-FR-37 | maintainer | **Edit** Interface A, add a level **Simple** (already exists), **Save**. | The save is rejected. The backend message is shown unchanged, in English. The draft and the new row are kept, so the Maintainer can fix it. Delete the new row and **Discard**. | |

### I. Viewer

| # | Req | User | Steps | Expected result | Result |
|---|---|---|---|---|---|
| F30 | FE-FR-2 | viewer | Open both apps, Interface A and a level page. Try **Create**, **Edit** and **Delete** where they are offered. | All data is readable. Interim behaviour until FE-OQ-4 is decided: the actions may be visible, but each write is rejected with a "403"-type message and nothing changes. | |

### Part 1 coverage

| FE-FR | Steps | FE-FR | Steps | FE-FR | Steps |
|---|---|---|---|---|---|
| 1 | F01 | 16 | F19 | 31 | F05 |
| 2 | F30 | 17 | F04, F08, F19 | 32 | F24 |
| 3 | F05 | 18 | F04, F22 | 33 | F02 |
| 4 | F10 | 19 | F04, F23 | 34 | F03 |
| 5 | F10 | 20 | F05 | 35 | F02, F03, F04 |
| 6 | F11 | 21 | F06 | 36 | F05 |
| 7 | F12 | 22 | F06 | 37 | F29 |
| 8 | F13 | 23 | F07 | 38 | F28 |
| 9 | F14 | 25 | F17 | 39 | F02, F08, F27 |
| 10 | F15 | 26 | F08, F20 | 40 | F25, F27 |
| 11 | F17 | 27 | F06, F19 | 41 | F05, F15, F21 |
| 12 | F18 | 28 | F27 | 42 | F03 |
| 13 | F18 | 29 | F26 | 43 | F07, F19 |
| 14 | F16 | 30 | F05, F24 | | |
| 15 | F05–F09 | | | | |

FE-FR-24 was removed from the spec.

---

## Part 2 — Edge cases (FE-EC) and non-functional requirements (FE-NFR)

Run after Part 1. All steps as `maintainer` unless the User column says
otherwise. After each rejected Save, fix or **Discard** the draft before
the next step.

### Edge cases

| # | Req | User | Steps | Expected result | Result |
|---|---|---|---|---|---|
| E01 | FE-EC-1 | maintainer | Open Interface B (no levels). | The Complexity Levels table is empty, with no error. | |
| E02 | FE-EC-2 | maintainer | Open Interface A's Medium level, or add one with no estimates and **Save**. | Its total shows 0.00. | |
| E03 | FE-EC-3 | maintainer | (a) **Edit** Interface A, add **Simple** (exists), **Save**. (b) **Edit** Interface B, add **Medium** twice, **Save**. | Both saves are rejected and the reason is shown. The draft is kept. | |
| E04 | FE-EC-4 | maintainer | (a) **Edit** Interface A, open Complex, add Kickoff (exists), **Save**. (b) On a level, add two new lines with the same Activity, **Save**. | Both saves are rejected and the reason is shown. | |
| E05 | FE-EC-5 | maintainer | On a level page in edit mode, enter man-days `0`, `-1`, `1000`, `1.257` and `abc`, leaving the field after each. | Each value is marked as invalid when you leave the field. It is not rounded (1.257 does not become 1.26). The Save does not store it. | |
| E06 | FE-EC-6 | maintainer | In Master Data, delete SAP Concur (used by Interface A), then Kickoff (used by an estimate). | Both deletes are rejected and the reason is shown. Both records stay. | |
| E07 | FE-EC-7 | maintainer, maintainer2 | `maintainer`: **Edit** Interface A and leave the draft open. `maintainer2` (private window): open Interface A, choose **Edit**. Repeat with a System. Then `maintainer` **Discards**, and `maintainer2` tries again. | `maintainer2` cannot edit while the draft is open, and a message says another user is editing. After the discard, `maintainer2` can edit. (The lock also ends after 15 minutes without changes.) | |
| E08 | FE-EC-8 | maintainer | Search `zzz` in the Interface list. | The list shows an empty-state message (no data). | |
| E09 | FE-EC-9 | viewer | As `maintainer`, copy the URL of Interface A's page. Open it as `viewer`. Try **Edit**, if shown. | The page opens in display mode with the data. Any write is rejected with a 403-type message, and nothing changes (FE-OQ-4 interim behaviour). | |
| E10 | FE-EC-10 | maintainer | Create an Interface with Source = Destination = SAP Concur and Middleware = SAP Concur. **Save**. Delete it afterwards. | Saved with no warning. | |
| E11 | FE-EC-11 | guest | Open `/launchpage.html` and both apps as `guest`. | An access-denied message is shown, and no data is displayed. Record what the screen shows (T026, spike S7). | |
| E12 | FE-EC-12 | maintainer | Create an Interface, a System and an Activity; **Discard** each one instead of saving. | Nothing is stored, and each list is unchanged. | |
| E13 | FE-EC-13 | maintainer | **Edit** Interface A, on Complex: add Build 1, change Cutover to 3, delete Fit-gap. **Save**. | The levels table and the Complex page both show the new total (here 13.50 + 1 + 1 − 4 = 11.50, if Complex still had 13.50). | |
| E14 | FE-EC-14 | maintainer | On a level with no Build line, add Build twice as two new lines, **Save** once. | The save is rejected and the reason is shown. | |
| E15 | FE-EC-15 | viewer | Open a level page of Interface A. | The page is read-only. There is no way to create, change or delete an estimate; any write attempt is rejected with a 403-type message. | |
| E16 | FE-EC-16 | maintainer | **Edit** Interface A: the level of existing rows is read-only. Delete the Simple row and add **Medium**; or, if Medium exists, delete Medium and add it as Simple. **Save** once. | The level field is not editable on existing rows. The delete and add are stored with one Save. | |
| E17 | FE-EC-17 | maintainer | On a level with two lines (e.g. Kickoff and Cutover), swap their Activities in one edit, **Save**. | The save is rejected and the reason is shown. | |
| E18 | FE-EC-18 | maintainer | Create a System `sap concur ` (lower case, trailing space). Then create a System `  New System  ` and an Activity `design`. | `sap concur ` and `design` are rejected and the reason is shown. "New System" is saved without the leading and trailing spaces. Delete "New System" afterwards. | |
| E19 | FE-EC-19 | maintainer | Create 6 more Activities (11 in all), add a level with all 11 at 999.99, **Save**. | The total shows 10,999.89, with no overflow. | |
| E20 | FE-EC-20 | maintainer | Open Interface B. Look at the Interface list. | The pattern is empty, with no error. The list has no pattern column. | |
| E21 | FE-EC-21 | maintainer | **Edit** Interface A, change the man-days of one estimate, do not save. Look at the total on the level page and in the levels table. Then **Save**. | Before Save, both show the last saved total. After Save, both show the new total. | |
| E22 | FE-EC-22 | maintainer | **Edit** Interface A, change the description, then open a level. Go back. | The level opens with no confirmation, in the same draft. The description change is still pending on return. **Discard** afterwards. | |
| E23 | FE-EC-23 | maintainer | **Edit** Interface B, add a level Simple, open it, add two estimates, go back, **Save**. | The unsaved level can be opened and gets estimates. All are stored with the Save. | |
| E24 | FE-EC-24 | maintainer | **Edit** Interface A, delete the Complex row, add **Complex** again, **Save**. | The save succeeds. The new Complex level has no estimates and a total of 0.00. The old estimates are gone. | |
| E25 | FE-EC-25 | maintainer | On a level with a Kickoff line, delete the line, add a new Kickoff line with another value, **Save**. | The save succeeds and the total is correct. | |
| E26 | FE-EC-26 | maintainer | **Edit** an Interface and paste a text of 210 characters into the name. | The field keeps at most 200 characters (the `MaxLength` from the metadata). | |
| E27 | FE-EC-27 | maintainer | Run right after E28 (b). In the draft whose System was deleted, look at the Middleware field. Choose another System and **Save**. | The field shows as empty, with no error. After choosing a System, the Save succeeds. | |
| E28 | FE-EC-28 | maintainer | (a) Create a System "Draft only", **Save**. (b) **Edit** Interface A, set Middleware to "Draft only", go back and **Keep Draft**. In Master Data, delete "Draft only". (c) Return to Interface A's draft and **Save**. | (a)–(b) The delete is allowed, because only saved data blocks it. (c) The save is rejected and the reason is shown; the draft is kept. Continue with E27. | |

### Non-functional requirements

| # | Req | User | Steps | Expected result | Result |
|---|---|---|---|---|---|
| N01 | FE-NFR-1 | maintainer | dev tools → device toolbar. Check the launchpad, Interface list, Interface page, level page and both Master Data tabs at desktop (1440 px), tablet (768 px) and phone (375 px) width. | Everything is usable with no horizontal page scroll. On narrow screens, columns marked `@UI.Importance: #High` stay visible; others move under each row or behind **Show Details**. | |
| N02 | FE-NFR-2 | maintainer | During Parts 1 and 2, note every label, button, dialog and message. | All texts are in English, including the backend messages. | |
| N03 | FE-NFR-3 | — | Review `app/common.cds`, `app/*/annotations.cds` and `app/*/webapp/manifest.json`. | Every UI text is an i18n key (`{i18n>…}` or `{{…}}`), with the text in `_i18n/i18n.properties` or the app's `i18n.properties`. Known exception: the tile texts in `app/launchpage/config.js` (local sandbox only, not deployed). | |
| N04 | FE-NFR-4 | maintainer | Compare both apps. | Both use the Horizon theme and the standard List Report and Object Page layouts. Edit, Save, Discard, Create and Delete are in the same places in both apps. | |
| N05 | FE-NFR-5 | maintainer | Without the mouse (Tab, Shift+Tab, Enter, Space, arrow keys): open a tile, search the list, open an Interface, **Edit**, change a field, open a level, add an estimate, **Save**. Spot-check with a screen reader (Windows Narrator: Ctrl+Win+Enter). | Every step is possible with the keyboard and the focus is always visible. Narrator reads field labels, column headers and messages. | |
| N06 | FE-NFR-6 | maintainer | Look at man-days and totals; enter `5` and `1.25` as man-days. | Values show with two decimals (5.00, 1.25). More than two decimals is rejected (E05). | |
| N07 | FE-NFR-7 | — | Review `app/interfaces/webapp` and `app/masterdata/webapp`. | No controller extensions or custom fragments: only `Component.js`, `manifest.json`, `index.html`, `i18n/` and `css/`. The manifests have no `controllerExtensions`. Any exception is listed under FE-NFR-7 in `plan.md`. | |

### Part 2 coverage

| FE-EC | Step | FE-EC | Step | FE-EC | Step | FE-NFR | Step |
|---|---|---|---|---|---|---|---|
| 1 | E01 | 11 | E11 | 21 | E21 | 1 | N01 |
| 2 | E02 | 12 | E12 | 22 | E22 | 2 | N02 |
| 3 | E03 | 13 | E13 | 23 | E23 | 3 | N03 |
| 4 | E04 | 14 | E14 | 24 | E24 | 4 | N04 |
| 5 | E05 | 15 | E15 | 25 | E25 | 5 | N05 |
| 6 | E06 | 16 | E16 | 26 | E26 | 6 | N06 |
| 7 | E07 | 17 | E17 | 27 | E27 | 7 | N07 |
| 8 | E08 | 18 | E18 | 28 | E28 | | |
| 9 | E09 | 19 | E19 | | | | |
| 10 | E10 | 20 | E20 | | | | |
