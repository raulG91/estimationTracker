const cds = require('@sap/cds');

const { GET, POST, PATCH, DELETE, defaults, expect } = cds.test('serve', 'all', '--in-memory'); //Tell the test suite to use the in-memory database instead  SQLite database
// BE-FR-28: Interfaces, Systems and Activities are draft-enabled, so a plain POST creates a draft.
// These tests create saved (active) entries directly instead (CAP bypass_draft); drafts are tested in draft.test.js
const createActive = (entitySet, data) => POST(entitySet, { ...data, IsActiveEntity: true });

// Mocked users defined in package.json (BE-FR-26)
const maintainer = { username: 'maintainer', password: '' };
const viewer = { username: 'viewer', password: '' };
const guest = { username: 'guest', password: '' };

// Runs a request and returns the HTTP status, whether it succeeded or failed
async function statusOf(request) {
    try {
        const { status } = await request();
        return status;
    } catch (err) {
        if (!err.response) throw err;
        return err.response.status;
    }
}

describe('Authorization (BE-FR-21 to BE-FR-27)', () => {
    let systemID, activityID, interfaceID, complexityID, estimateID;

    beforeAll(async () => {
        defaults.path = '/odata/v4/catalog/';
        defaults.auth = maintainer;
        // Test data created as Maintainer
        const { data: source } = await createActive('Systems', { "name": "Auth test source" });
        const { data: destination } = await createActive('Systems', { "name": "Auth test destination" });
        systemID = source.ID;
        const { data: activity } = await createActive('Activities', { "phase": "03_REALIZE", "name": "Auth test activity" });
        activityID = activity.ID;
        const { data: newInterface } = await createActive('Interfaces', {
            "name": "Auth test interface",
            "integrationPattern": "CORE_HYBRID",
            "source_ID": source.ID,
            "destination_ID": destination.ID
        });
        interfaceID = newInterface.ID;
        const { data: complexity } = await POST(`Interfaces(${interfaceID})/complexities`, { "complexity": "SIMPLE" });
        complexityID = complexity.ID;
        const { data: estimate } = await POST(`Interfaces(${interfaceID})/complexities(${complexityID})/activityEstimates`, {
            "activity_ID": activityID,
            "estimateDays": 2
        });
        estimateID = estimate.ID;
    });

    afterEach(() => { defaults.auth = maintainer; });

    describe('Viewer', () => {
        beforeEach(() => { defaults.auth = viewer; });

        it('can read Systems, Activities and Interfaces with their children (BE-FR-22)', async () => {
            expect(await statusOf(() => GET('Systems'))).to.equal(200);
            expect(await statusOf(() => GET('Activities'))).to.equal(200);
            const { status, data } = await GET(`Interfaces(${interfaceID})?$expand=complexities($expand=activityEstimates)`);
            expect(status).to.equal(200);
            expect(data.complexities[0].activityEstimates[0].ID).to.equal(estimateID);
        });

        it('cannot create, update or delete Systems (BE-FR-24)', async () => {
            expect(await statusOf(() => createActive('Systems', { "name": "Viewer system" }))).to.equal(403);
            expect(await statusOf(() => PATCH(`Systems(${systemID})`, { "name": "Renamed" }))).to.equal(403);
            expect(await statusOf(() => DELETE(`Systems(${systemID})`))).to.equal(403);
        });

        it('cannot create, update or delete Activities (BE-FR-24)', async () => {
            expect(await statusOf(() => createActive('Activities', { "phase": "03_REALIZE", "name": "Viewer activity" }))).to.equal(403);
            expect(await statusOf(() => PATCH(`Activities(${activityID})`, { "name": "Renamed" }))).to.equal(403);
            expect(await statusOf(() => DELETE(`Activities(${activityID})`))).to.equal(403);
        });

        it('cannot create, update or delete Interfaces (BE-FR-24)', async () => {
            expect(await statusOf(() => createActive('Interfaces', { "name": "Viewer interface" }))).to.equal(403);
            expect(await statusOf(() => PATCH(`Interfaces(${interfaceID})`, { "name": "Renamed" }))).to.equal(403);
            expect(await statusOf(() => DELETE(`Interfaces(${interfaceID})`))).to.equal(403);
        });

        it('cannot write complexities or activity estimates through navigation paths (BE-FR-24)', async () => {
            const complexities = `Interfaces(${interfaceID})/complexities`;
            const estimates = `${complexities}(${complexityID})/activityEstimates`;
            expect(await statusOf(() => POST(complexities, { "complexity": "MEDIUM" }))).to.equal(403);
            expect(await statusOf(() => PATCH(`${complexities}(${complexityID})`, { "assumptions": "x" }))).to.equal(403);
            expect(await statusOf(() => DELETE(`${complexities}(${complexityID})`))).to.equal(403);
            expect(await statusOf(() => POST(estimates, { "activity_ID": activityID, "estimateDays": 1 }))).to.equal(403);
            expect(await statusOf(() => PATCH(`${estimates}(${estimateID})`, { "estimateDays": 5 }))).to.equal(403);
            expect(await statusOf(() => DELETE(`${estimates}(${estimateID})`))).to.equal(403);
        });

        // BE-FR-24, BE-FR-28: a Viewer can neither start editing (draftEdit) nor create a new draft
        it('cannot edit or create through a draft (BE-FR-24, BE-FR-28)', async () => {
            const savedEntries = { Interfaces: interfaceID, Systems: systemID, Activities: activityID };
            for (const [entitySet, ID] of Object.entries(savedEntries)) {
                const draftEdit = `${entitySet}(ID=${ID},IsActiveEntity=true)/CatalogService.draftEdit`;
                expect(await statusOf(() => POST(draftEdit, { "PreserveChanges": true })), `draftEdit on ${entitySet}`).to.equal(403);
            }
            // A POST without IsActiveEntity creates a draft
            expect(await statusOf(() => POST('Interfaces', { "name": "Viewer draft interface" }))).to.equal(403);
            expect(await statusOf(() => POST('Systems', { "name": "Viewer draft system" }))).to.equal(403);
            expect(await statusOf(() => POST('Activities', { "phase": "03_REALIZE", "name": "Viewer draft activity" }))).to.equal(403);
        });

        it('leaves the data unchanged after the rejected writes', async () => {
            defaults.auth = maintainer;
            const { data } = await GET(`Interfaces(${interfaceID})?$expand=complexities($expand=activityEstimates)`);
            expect(data.name).to.equal("Auth test interface");
            expect(data.complexities).to.have.length(1);
            expect(data.complexities[0].activityEstimates[0].estimateDays).to.equal("2.00");
        });
    });

    describe('User without role', () => {
        it('gets 403 on reads (BE-FR-25)', async () => {
            defaults.auth = guest;
            expect(await statusOf(() => GET('Interfaces'))).to.equal(403);
            expect(await statusOf(() => GET('Systems'))).to.equal(403);
        });

        it('gets 401 when not authenticated (BE-FR-25)', async () => {
            defaults.auth = undefined;
            expect(await statusOf(() => GET('Interfaces'))).to.equal(401);
        });
    });

    describe('Maintainer', () => {
        it('can create, update and delete (BE-FR-23)', async () => {
            const { status, data } = await createActive('Systems', { "name": "Maintainer system" });
            expect(status).to.equal(201);
            expect(await statusOf(() => PATCH(`Systems(${data.ID})`, { "name": "Maintainer system renamed" }))).to.equal(200);
            expect(await statusOf(() => DELETE(`Systems(${data.ID})`))).to.equal(204);
        });
    });
});
