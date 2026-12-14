const cds = require('@sap/cds');

const { GET, POST, PUT, DELETE, PATCH, defaults, expect } = cds.test('serve', 'all', '--in-memory'); //Tell the test suite to use the in-memory database instead  SQLite database
// BE-FR-28: Interfaces, Systems and Activities are draft-enabled, so a plain POST creates a draft.
// These tests create saved (active) entries directly instead (CAP bypass_draft); drafts are tested in draft.test.js
const createActive = (entitySet, data) => POST(entitySet, { ...data, IsActiveEntity: true });


describe('Activity entity test cases', () => {
    beforeAll(async () => {
        defaults.path = '/odata/v4/catalog/'
        defaults.auth = { username: 'maintainer', password: '' } //BE-FR-23: business-rule tests run as Maintainer
    })

    it('Creation of a new activity', async () => {
        const newActivity = {
            "phase": "03_REALIZE",
            "name": "Test activity",
            "description": "Test activity description"
        }
        const { status, data } = await createActive('Activities', newActivity);
        expect(status).to.equal(201);
        expect(data.name).to.equal(newActivity.name);
        expect(data.description).to.equal(newActivity.description);
    })
    it('Read one', async () => {
        const newActivity = {
            "phase": "03_REALIZE",
            "name": "Test activity 2",
            "description": "Test activity description 2"
        }
        const { status, data } = await createActive('Activities', newActivity);
        expect(status).to.equal(201);
        expect(data.name).to.equal(newActivity.name);
        expect(data.description).to.equal(newActivity.description);
        const activityId = data.ID;
        //Read the activity that was just created
        const { status: getStatus, data: getData } = await GET(`Activities(${activityId})`);
        expect(getStatus).to.equal(200);
        expect(getData.name).to.equal(newActivity.name);
        expect(getData.description).to.equal(newActivity.description);
    })
    it('Read all activities', async () => {
        const activity1 = {
            "phase": "03_REALIZE",
            "name": "Test activity 4",
            "description": "Test activity description 4"
        }
        const activity2 = {
            "phase": "03_REALIZE",
            "name": "Test activity 5",
            "description": "Test activity description 5"
        }
        const { status: postStatus1, data: postData1 } = await createActive('Activities', activity1);
        expect(postStatus1).to.equal(201);
        expect(postData1.name).to.equal(activity1.name);
        expect(postData1.description).to.equal(activity1.description);
        const { status: postStatus2, data: postData2 } = await createActive('Activities', activity2);
        expect(postStatus2).to.equal(201);
        expect(postData2.name).to.equal(activity2.name);
        expect(postData2.description).to.equal(activity2.description);
        //Read all activities
        const { status: getStatus, data: getData } = await GET('Activities');
        expect(getStatus).to.equal(200);
        expect(getData.value.length).to.be.at.least(2);
        const activityNames = getData.value.map(activity => activity.name);
        expect(activityNames).to.include.members([activity1.name, activity2.name]);
    })
    it('Update activity', async () => {
        const newActivity = {
            "phase": "03_REALIZE",
            "name": "Test activity 3",
            "description": "Test activity description 3"
        }
        const { status, data } = await createActive('Activities', newActivity);
        expect(status).to.equal(201);
        expect(data.name).to.equal(newActivity.name);
        expect(data.description).to.equal(newActivity.description);
        const activityId = data.ID;
        //Update the activity
        const updatedActivity = {
            "phase": "03_REALIZE",
            "name": "Test activity 3 updated",
            "description": "Test activity description 3 updated"
        }
        const { status: updateStatus, data: updateData } = await PATCH(`Activities(${activityId})`, updatedActivity);
        expect(updateStatus).to.equal(200);
        expect(updateData.name).to.equal(updatedActivity.name);
        expect(updateData.description).to.equal(updatedActivity.description);
    })
    it('Deletion of an activity in use by  ActivityEstimate', async () => {

        //Create a new activity
        const newActivity = {
            "phase": "03_REALIZE",
            "name": "Test activity 6",
            "description": "Test activity description 6"
        }
        const { status, data } = await createActive('Activities', newActivity);
        expect(status).to.equal(201);
        expect(data.name).to.equal(newActivity.name);
        expect(data.description).to.equal(newActivity.description);
        const activityId = data.ID;
        const newSystem1 = {
            "name": "Test system1"
        }
        const newSystem2 = {
            "name": "Test system2"
        }
        const { status: systemStatus1, data: systemData1 } = await createActive('Systems', newSystem1);
        expect(systemStatus1).to.equal(201);
        const systemId1 = systemData1.ID;
        const { status: systemStatus2, data: systemData2 } = await createActive('Systems', newSystem2);
        expect(systemStatus2).to.equal(201);
        const systemId2 = systemData2.ID;

        //Create a new Interface with an ActivityEstimate that uses the activity created above
        const newInterface = {
            "name": "Test interface",
            "description": "Test interface description",
            "integrationPattern": "CORE_HYBRID",
            "status": "ACTIVE",
            "source": { "ID": systemId1 },
            "destination": { "ID": systemId2 },
            "complexities": [
                {
                    "complexity": "SIMPLE",
                    "activityEstimates": [
                        {
                            "activity": { "ID": activityId },
                            "estimateDays": 1
                        }
                    ]
                }
            ]
        }
        const { status: interfaceStatus, data: interfaceData } = await createActive('Interfaces', newInterface);
        expect(interfaceStatus).to.equal(201);
        expect(interfaceData.name).to.equal(newInterface.name);
        const interfaceId = interfaceData.ID;   
        // Now that we have an interface that uses the activity, we should not be able to delete the activity

        let error;
        try {
            await DELETE(`Activities(${activityId})`);
        } catch (err) {
            error = err;
        }
        expect(error, 'delete should have been rejected').to.exist;
        expect(error.response.status).to.equal(400);
        expect(error.response.data.error.message).to.match(/being used in an ActivityEstimate/);
        //Now delete the interface and then try to delete the activity again
        await DELETE(`Interfaces(${interfaceId})`);
        const { status: deleteStatus } = await DELETE(`Activities(${activityId})`);
        expect(deleteStatus).to.equal(204);
    })
    it('Deletion of an unused activity', async ()=>{
        const newActivity = {
            "phase": "03_REALIZE",
            "name": "Test activity 7",
            "description": "Test activity description 7"
        };
        const { status: activityStatus, data: activityData } = await createActive('Activities', newActivity);
        expect(activityStatus).to.equal(201);
        const activityId = activityData.ID;
        const { status: deleteStatus } = await DELETE(`Activities(${activityId})`);
        expect(deleteStatus).to.equal(204);
    })

    // BE-FR-3, BE-FR-33: Activity names are unique, ignoring case and leading/trailing spaces
    // Returns the error response of a request that must be rejected
    async function rejected(request) {
        try {
            await request;
        } catch (err) {
            return err.response;
        }
        throw new Error('Request should have been rejected');
    }
    // Sends the requests as one save (one change set) and returns the status and error message of each response
    async function saveTogether(requests) {
        const { data } = await POST('$batch', { "requests": requests.map((request, index) => ({
            "id": String(index + 1), "atomicityGroup": "save", "headers": { "content-type": "application/json" }, ...request
        })) })
        return data.responses.map(response => ({ status: response.status, message: response.body?.error?.message }))
    }

    it('Reject an activity with a duplicate name', async () => {
        await createActive('Activities', { "phase": "03_REALIZE", "name": "Activity duplicate check" });
        const response = await rejected(createActive('Activities', { "phase": "03_REALIZE", "name": "Activity duplicate check" }));
        expect(response.status).to.equal(400);
        expect(response.data.error.message).to.equal('Activity with this name already exists');
    })
    it('Reject an activity name that differs only in case or surrounding spaces', async () => {
        const { status, data } = await createActive('Activities', { "phase": "03_REALIZE", "name": " Unit Test " });
        expect(status).to.equal(201);
        expect(data.name).to.equal('Unit Test');
        const response = await rejected(createActive('Activities', { "phase": "03_REALIZE", "name": "unit test " }));
        expect(response.status).to.equal(400);
        expect(response.data.error.message).to.match(/already exists/);
    })
    it('Reject renaming an activity to an existing name', async () => {
        await createActive('Activities', { "phase": "03_REALIZE", "name": "Activity rename target" });
        const { data } = await createActive('Activities', { "phase": "03_REALIZE", "name": "Activity rename source" });
        const response = await rejected(PATCH(`Activities(${data.ID})`, { "name": "ACTIVITY RENAME TARGET" }));
        expect(response.status).to.equal(400);
        expect(response.data.error.message).to.match(/already exists/);
    })
    it('Allow renaming an activity to its own name with different case', async () => {
        const { data } = await createActive('Activities', { "phase": "03_REALIZE", "name": "Activity own rename" });
        const { status, data: updated } = await PATCH(`Activities(${data.ID})`, { "name": "Activity Own Rename" });
        expect(status).to.equal(200);
        expect(updated.name).to.equal('Activity Own Rename');
    })
    it('Allow updating an activity without sending its name', async () => {
        const { data } = await createActive('Activities', { "phase": "03_REALIZE", "name": "Activity description only" });
        const { status, data: updated } = await PATCH(`Activities(${data.ID})`, { "description": "New description" });
        expect(status).to.equal(200);
        expect(updated.description).to.equal('New description');
    })
    it('Reject an activity name made only of spaces', async () => {
        const response = await rejected(createActive('Activities', { "phase": "03_REALIZE", "name": "   " }));
        expect(response.status).to.equal(400);
    })
    it('Two new activities with the same name in one save are rejected', async () => {
        const newActivity = { "method": "POST", "url": "Activities", "body": { "phase": "03_REALIZE", "name": "Activity batch duplicate", "IsActiveEntity": true } };
        const responses = await saveTogether([ newActivity, newActivity ]);
        const failed = responses.find(response => response.status !== 201);
        expect(failed.status).to.equal(400);
        expect(failed.message).to.equal('Activity with this name already exists');
        const { data } = await GET(`Activities?$filter=name eq 'Activity batch duplicate'`);
        expect(data.value).to.have.length(0);
    })

    // BE-FR-3, BE-FR-29: every Activity belongs to one of the four SAP Activate phases
    it('Reject an activity without a phase', async () => {
        const response = await rejected(createActive('Activities', { "name": "Activity without phase" }));
        expect(response.status).to.equal(400);
    })
    it('Reject an invalid phase on create and update', async () => {
        const createResponse = await rejected(createActive('Activities', { "phase": "FOO", "name": "Activity with invalid phase" }));
        expect(createResponse.status).to.equal(400);
        const { data } = await createActive('Activities', { "phase": "01_PREPARE", "name": "Activity to get invalid phase" });
        const updateResponse = await rejected(PATCH(`Activities(${data.ID})`, { "phase": "FOO" }));
        expect(updateResponse.status).to.equal(400);
    })
    // BE-FR-35, FE-FR-34: sorting by the phase code follows the phase sequence
    it('Activities are listed in phase order', async () => {
        await createActive('Activities', { "phase": "04_DEPLOY", "name": "Phase sort deploy" });
        await createActive('Activities', { "phase": "01_PREPARE", "name": "Phase sort prepare" });
        await createActive('Activities', { "phase": "03_REALIZE", "name": "Phase sort realize" });
        const { data } = await GET(`Activities?$filter=startswith(name,'Phase sort')&$orderby=phase`);
        expect(data.value.map(activity => activity.phase)).to.deep.equal(['01_PREPARE', '03_REALIZE', '04_DEPLOY']);
    })

})