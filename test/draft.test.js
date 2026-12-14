const cds = require('@sap/cds');

const { GET, POST, PATCH, DELETE, defaults, expect } = cds.test('serve', 'all', '--in-memory'); //Tell the test suite to use the in-memory database instead  SQLite database

// BE-FR-28: the draft flow the Fiori app uses. Test data that is not under test is created
// as saved (active) entries directly (CAP bypass_draft), as in the other test files
const createActive = (entitySet, data) => POST(entitySet, { ...data, IsActiveEntity: true });

// A draft-enabled entry has two versions: the saved one (IsActiveEntity=true) and the draft (IsActiveEntity=false)
const interfacePath = (interfaceID, isActive) => `Interfaces(ID=${interfaceID},IsActiveEntity=${isActive})`;
const levelPath = (interfaceID, levelID, isActive) => `${interfacePath(interfaceID, isActive)}/complexities(ID=${levelID},IsActiveEntity=${isActive})`;
const estimatePath = (interfaceID, levelID, estimateID, isActive) => `${levelPath(interfaceID, levelID, isActive)}/activityEstimates(ID=${estimateID},IsActiveEntity=${isActive})`;

// The draft actions behind the Edit, Save and Discard buttons (config: optional request options, e.g. another user)
const editDraft = (interfaceID, config) => POST(`${interfacePath(interfaceID, true)}/CatalogService.draftEdit`, { "PreserveChanges": true }, config);
const saveDraft = (interfaceID) => POST(`${interfacePath(interfaceID, false)}/CatalogService.draftActivate`, {});
const discardDraft = (interfaceID) => DELETE(interfacePath(interfaceID, false));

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

// Runs a request that must fail and returns its HTTP status and error message
async function rejectionOf(request) {
    try {
        await request();
    } catch (err) {
        if (!err.response) throw err;
        return { status: err.response.status, message: err.response.data.error.message };
    }
    throw new Error('Request should have been rejected');
}

describe('Draft editing (BE-FR-28)', () => {
    let sourceID, destinationID, firstActivityID, secondActivityID;

    beforeAll(async () => {
        defaults.path = '/odata/v4/catalog/';
        defaults.auth = { username: 'maintainer', password: '' }; //BE-FR-23: business-rule tests run as Maintainer
        sourceID = (await createActive('Systems', { "name": "Draft test source" })).data.ID;
        destinationID = (await createActive('Systems', { "name": "Draft test destination" })).data.ID;
        firstActivityID = (await createActive('Activities', { "phase": "02_EXPLORE", "name": "Draft test first activity" })).data.ID;
        secondActivityID = (await createActive('Activities', { "phase": "03_REALIZE", "name": "Draft test second activity" })).data.ID;
    });

    // Saved totals per level, e.g. { SIMPLE: "3.50" }
    async function savedTotals(interfaceID) {
        const { data } = await GET(`${interfacePath(interfaceID, true)}?$expand=complexities`);
        return Object.fromEntries(data.complexities.map(level => [level.complexity, level.totalEstimateDays]));
    }

    // A saved Interface with one SIMPLE level and one estimate of 2 days
    async function savedInterfaceWithOneEstimate(name) {
        const { data } = await createActive('Interfaces', {
            "name": name,
            "source_ID": sourceID,
            "destination_ID": destinationID,
            "complexities": [
                { "complexity": "SIMPLE", "activityEstimates": [ { "activity_ID": firstActivityID, "estimateDays": 2 } ] }
            ]
        });
        return data.ID;
    }

    // The draft levels of an Interface with their estimates, by level code
    async function draftLevels(interfaceID) {
        const { data } = await GET(`${interfacePath(interfaceID, false)}/complexities?$expand=activityEstimates`);
        return Object.fromEntries(data.value.map(level => [level.complexity, level]));
    }

    // FE-FR-15, BE-FR-17: an Interface with levels and estimates is created in a draft and stored with one Save
    it('Creates an Interface with levels and estimates in a draft and saves it at once', async () => {
        const { status, data: draft } = await POST('Interfaces', {
            "name": "Draft created interface",
            "source_ID": sourceID,
            "destination_ID": destinationID
        });
        expect(status).to.equal(201);
        expect(draft.IsActiveEntity).to.equal(false);
        const interfaceID = draft.ID;

        const { data: simple } = await POST(`${interfacePath(interfaceID, false)}/complexities`, { "complexity": "SIMPLE" });
        const { data: medium } = await POST(`${interfacePath(interfaceID, false)}/complexities`, { "complexity": "MEDIUM" });
        await POST(`${levelPath(interfaceID, simple.ID, false)}/activityEstimates`, { "activity_ID": firstActivityID, "estimateDays": 2 });
        await POST(`${levelPath(interfaceID, simple.ID, false)}/activityEstimates`, { "activity_ID": secondActivityID, "estimateDays": 1.5 });
        await POST(`${levelPath(interfaceID, medium.ID, false)}/activityEstimates`, { "activity_ID": firstActivityID, "estimateDays": 4 });

        // Before the Save: nothing is stored yet, and the draft levels still show 0.00 (BE-FR-17)
        expect(await statusOf(() => GET(interfacePath(interfaceID, true)))).to.equal(404);
        const levels = await draftLevels(interfaceID);
        expect(levels.SIMPLE.totalEstimateDays).to.equal("0.00");
        expect(levels.MEDIUM.totalEstimateDays).to.equal("0.00");

        const { status: saveStatus } = await saveDraft(interfaceID);
        expect(saveStatus).to.equal(201);
        expect(await savedTotals(interfaceID)).to.deep.equal({ SIMPLE: "3.50", MEDIUM: "4.00" });
        // The Save removes the draft
        expect(await statusOf(() => GET(interfacePath(interfaceID, false)))).to.equal(404);
    });

    // FE-FR-16, FE-FR-27, BE-FR-17: while editing, the last saved total is kept; the Save recalculates it
    it('Recalculates the total when a draft with a changed estimate is saved', async () => {
        const interfaceID = await savedInterfaceWithOneEstimate("Draft edited interface");
        expect(await savedTotals(interfaceID)).to.deep.equal({ SIMPLE: "2.00" });

        const { status: editStatus } = await editDraft(interfaceID);
        expect(editStatus).to.equal(201);
        const simple = (await draftLevels(interfaceID)).SIMPLE;
        const estimateID = simple.activityEstimates[0].ID;
        const { status: patchStatus } = await PATCH(estimatePath(interfaceID, simple.ID, estimateID, false), { "estimateDays": 5 });
        expect(patchStatus).to.equal(200);

        // Before the Save: the saved data and the draft both still show the last saved total
        expect(await savedTotals(interfaceID)).to.deep.equal({ SIMPLE: "2.00" });
        expect((await draftLevels(interfaceID)).SIMPLE.totalEstimateDays).to.equal("2.00");

        const { status: saveStatus } = await saveDraft(interfaceID);
        expect(saveStatus).to.equal(200);
        expect(await savedTotals(interfaceID)).to.deep.equal({ SIMPLE: "5.00" });
        const { data: savedEstimate } = await GET(estimatePath(interfaceID, simple.ID, estimateID, true));
        expect(savedEstimate.estimateDays).to.equal("5.00");
    });

    // FE-FR-18: discarding a draft drops all its changes and keeps the saved version
    it('Discarding a draft keeps the saved version unchanged', async () => {
        const interfaceID = await savedInterfaceWithOneEstimate("Draft discarded interface");

        await editDraft(interfaceID);
        const simple = (await draftLevels(interfaceID)).SIMPLE;
        await PATCH(interfacePath(interfaceID, false), { "name": "Changed in the draft" });
        await PATCH(estimatePath(interfaceID, simple.ID, simple.activityEstimates[0].ID, false), { "estimateDays": 9 });
        await POST(`${interfacePath(interfaceID, false)}/complexities`, { "complexity": "MEDIUM" });

        const { status: discardStatus } = await discardDraft(interfaceID);
        expect(discardStatus).to.equal(204);
        expect(await statusOf(() => GET(interfacePath(interfaceID, false)))).to.equal(404);

        const { data: saved } = await GET(`${interfacePath(interfaceID, true)}?$expand=complexities($expand=activityEstimates)`);
        expect(saved.name).to.equal("Draft discarded interface");
        expect(saved.complexities.map(level => level.complexity)).to.deep.equal(["SIMPLE"]);
        expect(saved.complexities[0].totalEstimateDays).to.equal("2.00");
        expect(saved.complexities[0].activityEstimates[0].estimateDays).to.equal("2.00");
    });

    // FE-FR-18, FE-EC-12: discarding the draft of a new Interface stores nothing
    it('Discarding the draft of a new Interface stores nothing', async () => {
        const { data: draft } = await POST('Interfaces', {
            "name": "Draft never saved",
            "source_ID": sourceID,
            "destination_ID": destinationID
        });
        await POST(`${interfacePath(draft.ID, false)}/complexities`, { "complexity": "SIMPLE" });

        const { status: discardStatus } = await discardDraft(draft.ID);
        expect(discardStatus).to.equal(204);
        expect(await statusOf(() => GET(interfacePath(draft.ID, true)))).to.equal(404);
        expect(await statusOf(() => GET(interfacePath(draft.ID, false)))).to.equal(404);
        const { data } = await GET(`Interfaces?$filter=name eq 'Draft never saved'`);
        expect(data.value).to.have.length(0);
    });

    // T056: the uniqueness rules run when the draft is saved (a draft may hold invalid data until then)
    describe('Rules checked on Save (BE-FR-11, BE-FR-15)', () => {

        // FE-EC-3, BE-FR-11: a level that already exists is rejected on Save; the draft stays for correction
        it('Rejects a duplicate level on Save and keeps the draft', async () => {
            const interfaceID = await savedInterfaceWithOneEstimate("Draft duplicate level");
            await editDraft(interfaceID);
            const { status: addStatus } = await POST(`${interfacePath(interfaceID, false)}/complexities`, { "complexity": "SIMPLE" });
            expect(addStatus).to.equal(201);

            const { status, message } = await rejectionOf(() => saveDraft(interfaceID));
            expect(status).to.equal(400);
            expect(message).to.match(/Duplicate complexity levels/);
            expect(await statusOf(() => GET(interfacePath(interfaceID, false)))).to.equal(200);
            expect(await savedTotals(interfaceID)).to.deep.equal({ SIMPLE: "2.00" });
        });

        // FE-EC-4, BE-FR-15: an Activity that already has an estimate in the level is rejected on Save
        it('Rejects a duplicate Activity on Save and keeps the draft', async () => {
            const interfaceID = await savedInterfaceWithOneEstimate("Draft duplicate activity");
            await editDraft(interfaceID);
            const simple = (await draftLevels(interfaceID)).SIMPLE;
            const { status: addStatus } = await POST(`${levelPath(interfaceID, simple.ID, false)}/activityEstimates`, { "activity_ID": firstActivityID, "estimateDays": 1 });
            expect(addStatus).to.equal(201);

            const { status, message } = await rejectionOf(() => saveDraft(interfaceID));
            expect(status).to.equal(400);
            expect(message).to.match(/Duplicate activities/);
            expect(await statusOf(() => GET(interfacePath(interfaceID, false)))).to.equal(200);
            expect(await savedTotals(interfaceID)).to.deep.equal({ SIMPLE: "2.00" });
        });

        // FE-EC-17, BE-FR-15: swapping the Activities of two estimates is rejected and nothing changes
        it('Rejects swapping the Activities of two estimates on Save', async () => {
            const { data: saved } = await createActive('Interfaces', {
                "name": "Draft activity swap",
                "source_ID": sourceID,
                "destination_ID": destinationID,
                "complexities": [
                    { "complexity": "SIMPLE", "activityEstimates": [
                        { "activity_ID": firstActivityID, "estimateDays": 1 },
                        { "activity_ID": secondActivityID, "estimateDays": 2 }
                    ]}
                ]
            });
            const interfaceID = saved.ID;
            await editDraft(interfaceID);
            const simple = (await draftLevels(interfaceID)).SIMPLE;
            const first = simple.activityEstimates.find(estimate => estimate.activity_ID === firstActivityID);
            const second = simple.activityEstimates.find(estimate => estimate.activity_ID === secondActivityID);
            await PATCH(estimatePath(interfaceID, simple.ID, first.ID, false), { "activity_ID": secondActivityID });
            await PATCH(estimatePath(interfaceID, simple.ID, second.ID, false), { "activity_ID": firstActivityID });

            const { status, message } = await rejectionOf(() => saveDraft(interfaceID));
            expect(status).to.equal(400);
            expect(message).to.match(/already exist for InterfaceComplexity/);
            const { data } = await GET(`${levelPath(interfaceID, simple.ID, true)}/activityEstimates?$orderby=estimateDays`);
            expect(data.value.map(estimate => estimate.activity_ID)).to.deep.equal([firstActivityID, secondActivityID]);
        });

        // FE-EC-25, BE-FR-15, BE-FR-17: deleting an estimate and adding its Activity again is allowed
        it('Allows deleting an estimate and re-adding the same Activity in one Save', async () => {
            const interfaceID = await savedInterfaceWithOneEstimate("Draft estimate re-add");
            await editDraft(interfaceID);
            const simple = (await draftLevels(interfaceID)).SIMPLE;
            await DELETE(estimatePath(interfaceID, simple.ID, simple.activityEstimates[0].ID, false));
            await POST(`${levelPath(interfaceID, simple.ID, false)}/activityEstimates`, { "activity_ID": firstActivityID, "estimateDays": 7 });

            const { status } = await saveDraft(interfaceID);
            expect(status).to.equal(200);
            expect(await savedTotals(interfaceID)).to.deep.equal({ SIMPLE: "7.00" });
            const { data } = await GET(`${levelPath(interfaceID, simple.ID, true)}/activityEstimates`);
            expect(data.value.map(estimate => estimate.estimateDays)).to.deep.equal(["7.00"]);
        });

        // FE-EC-24, BE-FR-11: deleting a level and adding the same level again replaces it, without its estimates
        it('Replaces a level that is deleted and added again in one Save', async () => {
            const interfaceID = await savedInterfaceWithOneEstimate("Draft level re-add");
            const oldLevelID = (await GET(`${interfacePath(interfaceID, true)}/complexities`)).data.value[0].ID;
            await editDraft(interfaceID);
            await DELETE(levelPath(interfaceID, oldLevelID, false));
            await POST(`${interfacePath(interfaceID, false)}/complexities`, { "complexity": "SIMPLE", "assumptions": "Started over" });

            const { status } = await saveDraft(interfaceID);
            expect(status).to.equal(200);
            const { data } = await GET(`${interfacePath(interfaceID, true)}/complexities?$expand=activityEstimates`);
            expect(data.value).to.have.length(1);
            const newLevel = data.value[0];
            expect(newLevel.ID).to.not.equal(oldLevelID);
            expect(newLevel.complexity).to.equal("SIMPLE");
            expect(newLevel.assumptions).to.equal("Started over");
            expect(newLevel.totalEstimateDays).to.equal("0.00");
            expect(newLevel.activityEstimates).to.have.length(0);
            //Check directly in the database that the old level's estimates are gone
            const oldEstimates = await SELECT.from('my.estimationTracker.ActivityEstimate').where({ interfaceComplexity_ID: oldLevelID });
            expect(oldEstimates).to.have.length(0);
        });
    });

    // T057: what other users and other changes do while a draft is open
    describe('Edit lock and deleted references (BE-FR-28)', () => {
        const secondMaintainer = { auth: { username: 'maintainer2', password: '' } }; // mocked user, BE-FR-26

        // FE-EC-7: while one Maintainer has a draft open, another one cannot start editing
        it('Locks the Interface for a second Maintainer while a draft is open', async () => {
            const interfaceID = await savedInterfaceWithOneEstimate("Draft locked interface");
            const { status: editStatus } = await editDraft(interfaceID);
            expect(editStatus).to.equal(201);

            const { status, message } = await rejectionOf(() => editDraft(interfaceID, secondMaintainer));
            expect(status).to.equal(409);
            expect(message).to.match(/draft for this entity already exists/);

            // The lock ends when the draft is discarded
            await discardDraft(interfaceID);
            const { status: secondEditStatus } = await editDraft(interfaceID, secondMaintainer);
            expect(secondEditStatus).to.equal(201);
            await DELETE(interfacePath(interfaceID, false), secondMaintainer);
        });

        // FE-EC-28: only saved data blocks deleting a System, so a draft can lose its System before it is saved
        it('Rejects saving a draft whose System was deleted in the meantime', async () => {
            const { data: system } = await createActive('Systems', { "name": "Draft only system" });
            const { data: draft } = await POST('Interfaces', {
                "name": "Draft with a deleted system",
                "source_ID": system.ID,
                "destination_ID": destinationID
            });

            const { status: deleteStatus } = await DELETE(`Systems(ID=${system.ID},IsActiveEntity=true)`);
            expect(deleteStatus).to.equal(204);

            const { status, message } = await rejectionOf(() => saveDraft(draft.ID));
            expect(status).to.equal(400);
            expect(message).to.match(/doesn't exist/);
            expect(await statusOf(() => GET(interfacePath(draft.ID, false)))).to.equal(200);
            expect(await statusOf(() => GET(interfacePath(draft.ID, true)))).to.equal(404);
        });
    });
});
