const cds = require('@sap/cds');

const {GET,POST,DELETE,PATCH,defaults, expect } = cds.test('serve', 'all', '--in-memory'); //Tell the test suite to use the in-memory database instead  SQLite database
// BE-FR-28: Interfaces, Systems and Activities are draft-enabled, so a plain POST creates a draft.
// These tests create saved (active) entries directly instead (CAP bypass_draft); drafts are tested in draft.test.js
const createActive = (entitySet, data) => POST(entitySet, { ...data, IsActiveEntity: true })

describe('InterfaceComplexity entity test cases', ()=>{
    let sourceID, destinationID, interfaceID
    beforeAll(async()=>{
        defaults.path = '/odata/v4/catalog/'
        defaults.auth = { username: 'maintainer', password: '' } //BE-FR-23: business-rule tests run as Maintainer
        const newSystem = {
            "name": "Source System"
        }
        const {status: status1, data: data1} = await createActive('Systems', newSystem);
        expect(status1).to.equal(201);
        expect(data1.name).to.equal(newSystem.name);
        sourceID = data1.ID;
        const newSystem2 = {
            "name": "Destination System"
        };
        const {status: status2, data: data2} = await createActive('Systems', newSystem2);
        expect(status2).to.equal(201);
        expect(data2.name).to.equal(newSystem2.name);
        destinationID = data2.ID;
    })
    beforeEach(async()=>{

        const newInterface = {
            "name": "Test interface",
            "description": "Test interface",
            "integrationPattern": "SIDE_BY_SIDE",
            "source_ID": sourceID,
            "destination_ID": destinationID,
        }
        const {status, data} = await createActive('Interfaces',newInterface)
        expect(status).to.equal(201)
        expect(data.name).to.equal(newInterface.name)
        interfaceID = data.ID

    })

    it('Creation of a new InterfaceComplexity', async () => {
        const newInterfaceComplexity = {
            "complexity": "SIMPLE",
            "assumptions": "No custom fields"
        }
        
        const {status, data} = await POST(`Interfaces(${interfaceID})/complexities`, newInterfaceComplexity)
        expect(status).to.equal(201)
        expect(data.complexity).to.equal(newInterfaceComplexity.complexity)
    })
    it('POST InterfaceComplexity totalEstimateDays value ignored', async()=>{
        const newInterfaceComplexity = {
            "complexity": "SIMPLE",
            "assumptions": "No custom fields",
            "totalEstimateDays": 8
        }
        
        const {status, data} = await POST(`Interfaces(${interfaceID})/complexities`, newInterfaceComplexity)
        expect(status).to.equal(201)
        expect(data.complexity).to.equal(newInterfaceComplexity.complexity)
        expect(data.totalEstimateDays).to.equal("0.00")
        
    })

    it('Update InterfaceComplexity', async()=>{
        const newInterfaceComplexity = {
            "complexity": "SIMPLE",
        }
        const {status, data} = await POST(`Interfaces(${interfaceID})/complexities`, newInterfaceComplexity)
        expect(status).to.equal(201)
        expect(data.complexity).to.equal(newInterfaceComplexity.complexity)       
        const complexityID = data.ID
        //Update complexity
        const updatedComplexity = {
            "assumptions": "New assumption"
        }
        const {status:updatedStatus, data: updatedData} = await PATCH(`Interfaces(${interfaceID})/complexities/${complexityID}`,updatedComplexity)
        expect(updatedStatus).to.equal(200)
        expect(updatedData.assumptions).to.equal(updatedComplexity.assumptions)    
    })
    it('Delete interfaceComplexity',async()=>{
        const newInterfaceComplexity = {
            "complexity": "SIMPLE",

        }
        const {status,data} = await POST(`Interfaces(${interfaceID})/complexities`, newInterfaceComplexity)
        expect(status).to.equal(201)
        expect(data.complexity).to.equal(newInterfaceComplexity.complexity)   
        const id = data.ID
        const {status:deleteStatus} =  await DELETE(`Interfaces(${interfaceID})/complexities(${id})`)
        expect(deleteStatus).to.equal(204)
    })
    it('Post duplicate complexity should be rejected', async()=>{
        const newInterfaceComplexity = {
            "complexity": "SIMPLE",

        }
        const {status,data} = await POST(`Interfaces(${interfaceID})/complexities`, newInterfaceComplexity)
        expect(status).to.equal(201)
        expect(data.complexity).to.equal(newInterfaceComplexity.complexity) 
        let error;
        
        try{
            await POST(`Interfaces(${interfaceID})/complexities`, newInterfaceComplexity)
        }catch(err){
            error = err
        }
        expect(error, 'duplicate interfaceComplexity should be reject').to.exist;
        expect(error.response.status).to.equal(400);
        expect(error.response.data.error.message).to.match(/same complexity level already exists/);

    })
    // BE-FR-32: the level is fixed after creation, so a change has no effect (CAP drops @Core.Immutable fields on update)
    it('Changing the level of an existing row has no effect', async()=>{
        const {status: status1} = await POST(`Interfaces(${interfaceID})/complexities`, { "complexity": "SIMPLE" })
        expect(status1).to.equal(201)
        const {status: status2, data: medium} = await POST(`Interfaces(${interfaceID})/complexities`, { "complexity": "MEDIUM" })
        expect(status2).to.equal(201)
        // Try to change MEDIUM into SIMPLE (which would also be a duplicate) and into COMPLEX (which would be free)
        for (const otherLevel of ['SIMPLE', 'COMPLEX']) {
            const {status: updateStatus} = await PATCH(`Interfaces(${interfaceID})/complexities(${medium.ID})`, { "complexity": otherLevel, "assumptions": `Tried ${otherLevel}` })
            expect(updateStatus).to.equal(200)
            const {data: readData} = await GET(`Interfaces(${interfaceID})/complexities(${medium.ID})`)
            expect(readData.complexity).to.equal('MEDIUM')
            expect(readData.assumptions).to.equal(`Tried ${otherLevel}`)
        }
    })
    it('Changing the level through a deep Interface update never changes it', async()=>{
        const {data: medium} = await POST(`Interfaces(${interfaceID})/complexities`, { "complexity": "MEDIUM" })
        // A deep update may ignore or reject the change, but the level must stay MEDIUM
        await PATCH(`Interfaces(${interfaceID})`, { "complexities": [ { "ID": medium.ID, "complexity": "COMPLEX" } ] })
            .catch(err => expect(err.response.status).to.equal(400))
        const {data} = await GET(`Interfaces(${interfaceID})/complexities`)
        expect(data.value.map(level => level.complexity)).to.deep.equal(['MEDIUM'])
    })
    // BE-FR-11: two new rows with the same level in one save (one $batch change set) are rejected
    it('Two new rows with the same level in one save are rejected', async()=>{
        const newLevel = (id) => ({
            "id": id, "method": "POST", "url": `Interfaces(${interfaceID})/complexities`, "atomicityGroup": "save",
            "headers": { "content-type": "application/json" }, "body": { "complexity": "MEDIUM" }
        })
        const {data: batchData} = await POST('$batch', { "requests": [ newLevel('1'), newLevel('2') ] })
        const rejected = batchData.responses.find(response => response.status !== 201)
        expect(rejected, 'one of the two levels should have been rejected').to.exist
        expect(rejected.status).to.equal(400)
        expect(rejected.body.error.message).to.match(/same complexity level already exists/)
        const {data} = await GET(`Interfaces(${interfaceID})/complexities`)
        expect(data.value).to.have.length(0)
    })
    // Sends the requests as one save (one $batch change set) and returns the response statuses
    async function saveTogether(requests){
        const {data} = await POST('$batch', { "requests": requests.map((request, index) => ({
            "id": String(index + 1), "atomicityGroup": "save", "headers": { "content-type": "application/json" }, ...request
        })) })
        return data.responses.map(response => ({ status: response.status, message: response.body?.error?.message }))
    }
    // BE-FR-11, FE-EC-24: deleting a level and adding the same level again in one save is rejected and nothing changes
    it('Deleting a level and re-adding the same level in one save is rejected', async()=>{
        const levels = `Interfaces(${interfaceID})/complexities`
        const {data: medium} = await POST(levels, { "complexity": "MEDIUM", "assumptions": "Old assumptions" })
        const responses = await saveTogether([
            { "method": "DELETE", "url": `${levels}(${medium.ID})` },
            { "method": "POST", "url": levels, "body": { "complexity": "MEDIUM", "assumptions": "New assumptions" } }
        ])
        const rejected = responses.find(response => response.status === 400)
        expect(rejected, 'the re-added level should have been rejected').to.exist
        expect(rejected.message).to.match(/same complexity level already exists/)
        //The whole save is rolled back: the old level is still there, unchanged
        const {data} = await GET(levels)
        expect(data.value.map(level => `${level.ID}/${level.assumptions}`)).to.deep.equal([`${medium.ID}/Old assumptions`])
    })
    // BE-FR-11, FE-EC-16: deleting one level and adding a different level in one save is allowed
    it('Deleting a level and adding a different level in one save is allowed', async()=>{
        const levels = `Interfaces(${interfaceID})/complexities`
        const {data: simple} = await POST(levels, { "complexity": "SIMPLE" })
        const responses = await saveTogether([
            { "method": "DELETE", "url": `${levels}(${simple.ID})` },
            { "method": "POST", "url": levels, "body": { "complexity": "MEDIUM" } }
        ])
        expect(responses.map(response => response.status)).to.deep.equal([204, 201])
        const {data} = await GET(levels)
        expect(data.value.map(level => level.complexity)).to.deep.equal(['MEDIUM'])
    })
    it('Creation of one InterfaceComplexity per complexity level', async()=>{
        for (const complexity of ['SIMPLE', 'MEDIUM', 'COMPLEX']) {
            const {status, data} = await POST(`Interfaces(${interfaceID})/complexities`, { "complexity": complexity })
            expect(status).to.equal(201)
            expect(data.complexity).to.equal(complexity)
        }
        const {data} = await GET(`Interfaces(${interfaceID})/complexities`)
        expect(data.value.map(item => item.complexity)).to.have.members(['SIMPLE', 'MEDIUM', 'COMPLEX'])
    })
    it('Assumptions round-trip', async()=>{
        const newInterfaceComplexity = {
            "complexity": "MEDIUM",
            "assumptions": "Up to 10 fields mapped"
        }
        const {status, data} = await POST(`Interfaces(${interfaceID})/complexities`, newInterfaceComplexity)
        expect(status).to.equal(201)
        const complexityID = data.ID
        //Read the stored assumptions back
        const {status: readStatus, data: readData} = await GET(`Interfaces(${interfaceID})/complexities(${complexityID})`)
        expect(readStatus).to.equal(200)
        expect(readData.assumptions).to.equal(newInterfaceComplexity.assumptions)
        //Update the assumptions and read them back again
        const updatedAssumptions = "Up to 20 fields mapped"
        await PATCH(`Interfaces(${interfaceID})/complexities(${complexityID})`, { "assumptions": updatedAssumptions })
        const {data: updatedData} = await GET(`Interfaces(${interfaceID})/complexities(${complexityID})`)
        expect(updatedData.assumptions).to.equal(updatedAssumptions)
    })
    it('Update keeping the same complexity level is allowed', async()=>{
        const {status, data} = await POST(`Interfaces(${interfaceID})/complexities`, { "complexity": "COMPLEX" })
        expect(status).to.equal(201)
        const complexityID = data.ID
        const {status: updateStatus, data: updateData} = await PATCH(`Interfaces(${interfaceID})/complexities(${complexityID})`, {
            "complexity": "COMPLEX",
            "assumptions": "Same level, new assumptions"
        })
        expect(updateStatus).to.equal(200)
        expect(updateData.complexity).to.equal("COMPLEX")
    })
    it('Same complexity level on different interfaces is allowed', async()=>{
        const {status: status1} = await POST(`Interfaces(${interfaceID})/complexities`, { "complexity": "SIMPLE" })
        expect(status1).to.equal(201)
        const {data: otherInterface} = await createActive('Interfaces', {
            "name": "Other test interface",
            "source_ID": sourceID,
            "destination_ID": destinationID
        })
        const {status: status2} = await POST(`Interfaces(${otherInterface.ID})/complexities`, { "complexity": "SIMPLE" })
        expect(status2).to.equal(201)
    })
    it('Deep insert with duplicate complexity levels should be rejected', async()=>{
        const newInterface = {
            "name": "Deep insert interface",
            "source_ID": sourceID,
            "destination_ID": destinationID,
            "complexities": [
                { "complexity": "MEDIUM" },
                { "complexity": "MEDIUM" }
            ]
        }
        let error;
        try{
            await createActive('Interfaces', newInterface)
        }catch(err){
            error = err
        }
        expect(error, 'deep insert with duplicate complexities should be rejected').to.exist;
        expect(error.response.status).to.equal(400);
        expect(error.response.data.error.message).to.match(/Duplicate complexity levels/);
    })
    it('Delete InterfaceComplexity removes its ActivityEstimates', async()=>{
        const {data: activity} = await createActive('Activities', { "phase": "03_REALIZE", "name": "Cascade delete activity" })
        const {status, data} = await POST(`Interfaces(${interfaceID})/complexities`, { "complexity": "SIMPLE" })
        expect(status).to.equal(201)
        const complexityID = data.ID
        const {status: estimateStatus, data: estimateData} = await POST(`Interfaces(${interfaceID})/complexities(${complexityID})/activityEstimates`, { "activity_ID": activity.ID, "estimateDays": 1 })
        expect(estimateStatus).to.equal(201)
        const {status: deleteStatus} = await DELETE(`Interfaces(${interfaceID})/complexities(${complexityID})`)
        expect(deleteStatus).to.equal(204)
        //Check directly in the database that the ActivityEstimate row is gone
        const estimate = await SELECT.one.from('my.estimationTracker.ActivityEstimate').where({ ID: estimateData.ID })
        expect(estimate).to.be.undefined
    })
    // BE-FR-29: complexity only accepts SIMPLE, MEDIUM or COMPLEX, in single and deep requests
    it('Invalid complexity level is rejected', async()=>{
        const requests = [
            () => POST(`Interfaces(${interfaceID})/complexities`, { "complexity": "XYZ" }),
            () => createActive('Interfaces', {
                "name": "Deep interface with invalid complexity",
                "source_ID": sourceID,
                "destination_ID": destinationID,
                "complexities": [ { "complexity": "XYZ" } ]
            })
        ]
        for (const request of requests){
            let error;
            try{
                await request()
            }catch(err){
                error = err
            }
            expect(error, 'invalid complexity should have been rejected').to.exist;
            expect(error.response.status).to.equal(400);
        }
        const {data} = await GET(`Interfaces(${interfaceID})/complexities?$filter=complexity eq 'XYZ'`)
        expect(data.value).to.have.length(0)
    })
    // BE-FR-31: levels can be listed Simple -> Medium -> Complex (alphabetical order would be wrong)
    it('Complexity levels sort as Simple, Medium, Complex by complexityOrder', async()=>{
        const {data: orderedInterface} = await createActive('Interfaces', {
            "name": "Interface for level order",
            "source_ID": sourceID,
            "destination_ID": destinationID,
            "complexities": [ { "complexity": "COMPLEX" }, { "complexity": "SIMPLE" }, { "complexity": "MEDIUM" } ]
        })
        const {status, data} = await GET(`Interfaces(${orderedInterface.ID})/complexities?$orderby=complexityOrder`)
        expect(status).to.equal(200)
        expect(data.value.map(level => level.complexity)).to.deep.equal(["SIMPLE", "MEDIUM", "COMPLEX"])
        expect(data.value.map(level => level.complexityOrder)).to.deep.equal([1, 2, 3])
    })
    // BE-FR-31, constitution #6: a client cannot set the derived complexityOrder
    it('Client-supplied complexityOrder has no effect', async()=>{
        const {data: otherInterface} = await createActive('Interfaces', {
            "name": "Interface for complexityOrder input",
            "source_ID": sourceID,
            "destination_ID": destinationID
        })
        const levels = `Interfaces(${otherInterface.ID})/complexities`
        // CAP may ignore or reject the value; either way the derived value must stay correct
        const sendIgnoringRejection = (request) => request().catch(err => expect(err.response.status).to.equal(400))
        await sendIgnoringRejection(() => POST(levels, { "complexity": "SIMPLE", "complexityOrder": 99 }))
        let {data} = await GET(levels)
        if (data.value.length === 0) {
            // The POST was rejected: create the level without the derived value
            await POST(levels, { "complexity": "SIMPLE" })
            data = (await GET(levels)).data
        }
        const levelID = data.value[0].ID
        expect(data.value[0].complexityOrder).to.equal(1)
        await sendIgnoringRejection(() => PATCH(`${levels}(${levelID})`, { "complexityOrder": 99 }))
        const {data: readData} = await GET(`${levels}(${levelID})`)
        expect(readData.complexityOrder).to.equal(1)
    })
})