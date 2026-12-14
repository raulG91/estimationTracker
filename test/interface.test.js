const cds = require('@sap/cds');

const { GET, POST, PATCH, DELETE, defaults, expect } = cds.test('serve', 'all', '--in-memory'); //Tell the test suite to use the in-memory database instead  SQLite database
// BE-FR-28: Interfaces, Systems and Activities are draft-enabled, so a plain POST creates a draft.
// These tests create saved (active) entries directly instead (CAP bypass_draft); drafts are tested in draft.test.js
const createActive = (entitySet, data) => POST(entitySet, { ...data, IsActiveEntity: true });


describe('Interface entity test cases', () => {
    let sourceID, destinationID, middlewareID;

    beforeAll(async () => {
        defaults.path = '/odata/v4/catalog/';
        defaults.auth = { username: 'maintainer', password: '' }; //BE-FR-23: business-rule tests run as Maintainer
        //Systems shared by all interface test cases
        const { data: source } = await createActive('Systems', { "name": "Interface test source" });
        const { data: destination } = await createActive('Systems', { "name": "Interface test destination" });
        const { data: middleware } = await createActive('Systems', { "name": "Interface test middleware" });
        sourceID = source.ID;
        destinationID = destination.ID;
        middlewareID = middleware.ID;
    })

    it('Creation of an interface with all fields', async () => {
        const newInterface = {
            "name": "Interface with all fields",
            "description": "Interface with all fields description",
            "integrationPattern": "CORE_HYBRID",
            "status": "ACTIVE",
            "source_ID": sourceID,
            "destination_ID": destinationID,
            "middleware_ID": middlewareID
        }
        const { status, data } = await createActive('Interfaces', newInterface);
        expect(status).to.equal(201);
        expect(data).to.include(newInterface);
    })
    it('Creation of an interface without middleware', async () => {
        const newInterface = {
            "name": "Interface without middleware",
            "source_ID": sourceID,
            "destination_ID": destinationID
        }
        const { status, data } = await createActive('Interfaces', newInterface);
        expect(status).to.equal(201);
        expect(data.name).to.equal(newInterface.name);
        expect(data.middleware_ID).to.be.null;
        expect(data.status).to.equal('ACTIVE');
    })
    it('Creation of an interface without source or destination', async () => {
        const interfacesWithoutSystems = [
            { "name": "Interface without source", "destination_ID": destinationID },
            { "name": "Interface without destination", "source_ID": sourceID }
        ]
        for (const newInterface of interfacesWithoutSystems) {
            let error;
            try {
                await createActive('Interfaces', newInterface);
            } catch (err) {
                error = err;
            }
            expect(error, `${newInterface.name} should have been rejected`).to.exist;
            expect(error.response.status).to.equal(400);
        }
    })
    it('Creation of an interface with a non-existing source or destination', async () => {
        const nonExistingID = cds.utils.uuid();
        const interfacesWithInvalidSystems = [
            { "name": "Interface with invalid source", "source_ID": nonExistingID, "destination_ID": destinationID },
            { "name": "Interface with invalid destination", "source_ID": sourceID, "destination_ID": nonExistingID }
        ]
        for (const newInterface of interfacesWithInvalidSystems) {
            let error;
            try {
                await createActive('Interfaces', newInterface);
            } catch (err) {
                error = err;
            }
            expect(error, `${newInterface.name} should have been rejected`).to.exist;
            expect(error.response.status).to.equal(400);
        }
    })
    it('Update of an interface with a non-existing source', async () => {
        const { data } = await createActive('Interfaces', {
            "name": "Interface to update with invalid source",
            "source_ID": sourceID,
            "destination_ID": destinationID
        });
        let error;
        try {
            await PATCH(`Interfaces(${data.ID})`, { "source_ID": cds.utils.uuid() });
        } catch (err) {
            error = err;
        }
        expect(error, 'Update should have been rejected').to.exist;
        expect(error.response.status).to.equal(400);
    })
    // BE-FR-7: if set, Middleware must reference an existing System
    it('Creation of an interface with a non-existing middleware', async () => {
        let error;
        try {
            await createActive('Interfaces', {
                "name": "Interface with invalid middleware",
                "source_ID": sourceID,
                "destination_ID": destinationID,
                "middleware_ID": cds.utils.uuid()
            });
        } catch (err) {
            error = err;
        }
        expect(error, 'Insertion should have been rejected').to.exist;
        expect(error.response.status).to.equal(400);
    })
    it('Update of an interface with a non-existing middleware', async () => {
        const { data } = await createActive('Interfaces', {
            "name": "Interface to update with invalid middleware",
            "source_ID": sourceID,
            "destination_ID": destinationID,
            "middleware_ID": middlewareID
        });
        let error;
        try {
            await PATCH(`Interfaces(${data.ID})`, { "middleware_ID": cds.utils.uuid() });
        } catch (err) {
            error = err;
        }
        expect(error, 'Update should have been rejected').to.exist;
        expect(error.response.status).to.equal(400);
        const { data: stored } = await GET(`Interfaces(${data.ID})`);
        expect(stored.middleware_ID).to.equal(middlewareID);
    })
    // BE-FR-36: the search box finds interfaces by part of the name, ignoring case, and searches nothing else
    it('Search finds interfaces by part of the name, ignoring case', async () => {
        await createActive('Interfaces', {
            "name": "Search target SuccessFactors to S4",
            "description": "Nothing to find here",
            "source_ID": sourceID,
            "destination_ID": destinationID
        });
        await createActive('Interfaces', {
            "name": "Search other interface",
            "description": "Mentions successfactors only in the description",
            "source_ID": sourceID,
            "destination_ID": destinationID
        });
        const { status, data } = await GET('Interfaces?$search=SUCCESSFACTORS');
        expect(status).to.equal(200);
        const names = data.value.map(found => found.name);
        expect(names).to.include('Search target SuccessFactors to S4');
        expect(names).to.not.include('Search other interface');
    })
    // BE-FR-8: Middleware is optional, so it can be removed again
    it('Middleware can be removed from an interface', async () => {
        const { data } = await createActive('Interfaces', {
            "name": "Interface to remove middleware",
            "source_ID": sourceID,
            "destination_ID": destinationID,
            "middleware_ID": middlewareID
        });
        const { status } = await PATCH(`Interfaces(${data.ID})`, { "middleware_ID": null });
        expect(status).to.equal(200);
        const { data: stored } = await GET(`Interfaces(${data.ID})`);
        expect(stored.middleware_ID).to.be.null;
    })
    it('Inactive interface stays readable with its complexities and estimates', async () => {
        const { data: activity } = await createActive('Activities', { "phase": "03_REALIZE", "name": "Interface test activity" });
        const newInterface = {
            "name": "Interface to deactivate",
            "source_ID": sourceID,
            "destination_ID": destinationID,
            "complexities": [
                {
                    "complexity": "MEDIUM",
                    "assumptions": "Interface test assumptions",
                    "activityEstimates": [
                        { "activity_ID": activity.ID, "estimateDays": 2.5 }
                    ]
                }
            ]
        }
        const { status, data } = await createActive('Interfaces', newInterface);
        expect(status).to.equal(201);
        const interfaceID = data.ID;

        const { status: updateStatus } = await PATCH(`Interfaces(${interfaceID})`, { "status": "INACTIVE" });
        expect(updateStatus).to.equal(200);

        const { status: readStatus, data: readData } = await GET(`Interfaces(${interfaceID})?$expand=complexities($expand=activityEstimates)`);
        expect(readStatus).to.equal(200);
        expect(readData.status).to.equal('INACTIVE');
        expect(readData.complexities).to.have.length(1);
        expect(readData.complexities[0].assumptions).to.equal('Interface test assumptions');
        expect(readData.complexities[0].activityEstimates).to.have.length(1);
        expect(Number(readData.complexities[0].activityEstimates[0].estimateDays)).to.equal(2.5);
    })
    it('Delete interface removes its complexities and estimates', async () => {
        const { data: activity } = await createActive('Activities', { "phase": "03_REALIZE", "name": "Interface cascade delete activity" });
        const newInterface = {
            "name": "Interface to delete",
            "source_ID": sourceID,
            "destination_ID": destinationID,
            "complexities": [
                {
                    "complexity": "SIMPLE",
                    "activityEstimates": [
                        { "activity_ID": activity.ID, "estimateDays": 1 }
                    ]
                }
            ]
        }
        const { status, data } = await createActive('Interfaces', newInterface);
        expect(status).to.equal(201);
        const interfaceID = data.ID;

        const { status: deleteStatus } = await DELETE(`Interfaces(${interfaceID})`);
        expect(deleteStatus).to.equal(204);

        //Check directly in the database that no child rows are left
        const complexities = await SELECT.from('my.estimationTracker.InterfaceComplexity').where({ interface_ID: interfaceID });
        expect(complexities).to.have.length(0);
        const estimates = await SELECT.from('my.estimationTracker.ActivityEstimate').where({ activity_ID: activity.ID });
        expect(estimates).to.have.length(0);
    })
    it('Inactive interface can still be updated and deleted (BE-FR-9)', async () => {
        const { data } = await createActive('Interfaces', {
            "name": "Inactive interface to maintain",
            "status": "INACTIVE",
            "source_ID": sourceID,
            "destination_ID": destinationID
        });
        expect(data.status).to.equal('INACTIVE');
        const { status: updateStatus, data: updateData } = await PATCH(`Interfaces(${data.ID})`, { "name": "Inactive interface renamed" });
        expect(updateStatus).to.equal(200);
        expect(updateData.name).to.equal('Inactive interface renamed');
        expect(updateData.status).to.equal('INACTIVE');
        const { status: deleteStatus } = await DELETE(`Interfaces(${data.ID})`);
        expect(deleteStatus).to.equal(204);
    })

    // BE-FR-29, BE-FR-30: enum fields only accept their defined values
    async function expectRejected(request, message) {
        let error;
        try {
            await request();
        } catch (err) {
            error = err;
        }
        expect(error, message).to.exist;
        expect(error.response.status).to.equal(400);
    }
    it('Creation of an interface with an invalid status or integration pattern is rejected (BE-FR-29)', async () => {
        await expectRejected(() => createActive('Interfaces', {
            "name": "Interface with invalid status",
            "status": "FOO",
            "source_ID": sourceID,
            "destination_ID": destinationID
        }), 'invalid status should have been rejected');
        await expectRejected(() => createActive('Interfaces', {
            "name": "Interface with invalid pattern",
            "integrationPattern": "BAR",
            "source_ID": sourceID,
            "destination_ID": destinationID
        }), 'invalid integration pattern should have been rejected');
        const { data } = await GET(`Interfaces?$filter=startswith(name,'Interface with invalid')`);
        expect(data.value).to.have.length(0);
    })
    it('Update of an interface with an invalid or empty status is rejected (BE-FR-29, BE-FR-30)', async () => {
        const { data } = await createActive('Interfaces', {
            "name": "Interface for status validation",
            "source_ID": sourceID,
            "destination_ID": destinationID
        });
        await expectRejected(() => PATCH(`Interfaces(${data.ID})`, { "status": "FOO" }), 'invalid status should have been rejected');
        await expectRejected(() => PATCH(`Interfaces(${data.ID})`, { "status": null }), 'empty status should have been rejected');
        await expectRejected(() => PATCH(`Interfaces(${data.ID})`, { "integrationPattern": "BAR" }), 'invalid integration pattern should have been rejected');
        const { data: readData } = await GET(`Interfaces(${data.ID})`);
        expect(readData.status).to.equal('ACTIVE');
        expect(readData.integrationPattern).to.be.null;
    })

})
