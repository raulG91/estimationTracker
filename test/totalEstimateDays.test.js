const cds = require('@sap/cds')

const {GET,POST,PUT,DELETE,PATCH,defaults, expect } = cds.test('serve', 'all', '--in-memory'); //Tell the test suite to use the in-memory database instead  SQLite database
// BE-FR-28: Interfaces, Systems and Activities are draft-enabled, so a plain POST creates a draft.
// These tests create saved (active) entries directly instead (CAP bypass_draft); drafts are tested in draft.test.js
const createActive = (entitySet, data) => POST(entitySet, { ...data, IsActiveEntity: true })


describe('Test total estimate days functionality', ()=>{

    let sourceID, destinationID, interfaceID, complexityID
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
        /*
        const interfaceComplexity = {
            "complexity": "SIMPLE",
            "assumptions": "Only 4 custom fields"
        }
        const{status: interfaceComplexityStatus, data: interfaceComplexityData} = await POST(`Interfaces(${interfaceID})/complexities`,interfaceComplexity)
        expect(interfaceComplexityStatus).to.equal(201)
        expect(interfaceComplexityData.complexity).to.equal(interfaceComplexity.complexity)
        complexityID = interfaceComplexityData.ID
        */
    })
    beforeEach(async()=>{

        const interfaceComplexity = {
            "complexity": "SIMPLE",
            "assumptions": "Only 4 custom fields"
        }
        const{status: interfaceComplexityStatus, data: interfaceComplexityData} = await POST(`Interfaces(${interfaceID})/complexities`,interfaceComplexity)
        expect(interfaceComplexityStatus).to.equal(201)
        expect(interfaceComplexityData.complexity).to.equal(interfaceComplexity.complexity)
        complexityID = interfaceComplexityData.ID

    })
    afterEach(async()=>{
        const{status: interfaceComplexityStatus, data: interfaceComplexityData} = await DELETE(`Interfaces(${interfaceID})/complexities(${complexityID})`)
        expect(interfaceComplexityStatus).to.equal(204)
    })
    it('POST ActivityEstimate update totalEstimateDays', async()=>{

        const newActivity = {
            "phase": "03_REALIZE",
            "name": "Activity name",
            "description": "Activity description"
        }
        const {status: activityStatus, data: activityData} = await createActive('Activities', newActivity)
        expect(activityStatus).to.equal(201)
        expect(activityData.name).to.equal(newActivity.name)
         const activityID = activityData.ID
        // Add activity to Interface complexity
        const newActivityEstimate = {
            "activity_ID" : activityID,
            "estimateDays": 1
        }
        const{status: activityEstimateStatus,data:activityEstimateDate} = await POST(`Interfaces(${interfaceID})/complexities(${complexityID})/activityEstimates`,newActivityEstimate)
        expect(activityEstimateStatus).to.equal(201)
        // Now get data for InterfaceComplexity

        const{status: interfaceComplexityStatus, data: interfaceComplexityData} = await GET(`Interfaces(${interfaceID})/complexities(${complexityID})`)
        expect(interfaceComplexityStatus).to.equal(200)
        expect(interfaceComplexityData.totalEstimateDays).to.equal("1.00")

    })
    it('PATCH ActivityEstimate update totalEstimateDays', async()=>{
        const newActivity = {
            "phase": "03_REALIZE",
            "name": "Activity for update",
            "description": "Activity to be updated"
        }
        const {status: activityStatus, data: activityData} = await createActive('Activities', newActivity)
        expect(activityStatus).to.equal(201)
        expect(activityData.name).to.equal(newActivity.name)      
        const activityID = activityData.ID
        // Add activity to Interface complexity
        const newActivityEstimate = {
            "activity_ID" : activityID,
            "estimateDays": 1
        }
        const{status: activityEstimateStatus,data:activityEstimateDate} = await POST(`Interfaces(${interfaceID})/complexities(${complexityID})/activityEstimates`,newActivityEstimate)
        expect(activityEstimateStatus).to.equal(201)
        const activityEstimateId = activityEstimateDate.ID
        // Now get data for InterfaceComplexity
        let{status: interfaceComplexityStatus, data: interfaceComplexityData} = await GET(`Interfaces(${interfaceID})/complexities(${complexityID})`)
        expect(interfaceComplexityStatus).to.equal(200)
        expect(interfaceComplexityData.totalEstimateDays).to.equal("1.00")
        
        //Now update the ActivityEstimate from 1 day to 2
        newActivityEstimate.estimateDays = 2
        const{status: activityEstimateUpdateStatus, data: activityEstimateUpdateData} = await PATCH(`Interfaces(${interfaceID})/complexities(${complexityID})/activityEstimates(${activityEstimateId})`,newActivityEstimate)
        expect(activityEstimateUpdateStatus).to.equal(200)
        expect(activityEstimateUpdateData.estimateDays).to.equal("2.00")

        //Fetch again the data for InterfaceComplexity
       let {status: interfaceComplexityStatus2, data: interfaceComplexityData2} = await GET(`Interfaces(${interfaceID})/complexities(${complexityID})`)
        expect(interfaceComplexityStatus2).to.equal(200)
        expect(interfaceComplexityData2.totalEstimateDays).to.equal("2.00")
        
    })
    it('DELETE  ActivityEstimate update totalEstimateDays', async()=>{
         const newActivity = {
            "phase": "03_REALIZE",
            "name": "Activity for delete", // BE-FR-33: Activity names must be unique
            "description": "Activity to be deleted"
        }
        const {status: activityStatus, data: activityData} = await createActive('Activities', newActivity)
        expect(activityStatus).to.equal(201)
        expect(activityData.name).to.equal(newActivity.name)      
        const activityID = activityData.ID
        // Add activity to Interface complexity
        const newActivityEstimate = {
            "activity_ID" : activityID,
            "estimateDays": 1
        }
        const{status: activityEstimateStatus,data:activityEstimateDate} = await POST(`Interfaces(${interfaceID})/complexities(${complexityID})/activityEstimates`,newActivityEstimate)
        expect(activityEstimateStatus).to.equal(201)
        const activityEstimateId = activityEstimateDate.ID
        // Now get data for InterfaceComplexity
        let{status: interfaceComplexityStatus, data: interfaceComplexityData} = await GET(`Interfaces(${interfaceID})/complexities(${complexityID})`)
        expect(interfaceComplexityStatus).to.equal(200)
        expect(interfaceComplexityData.totalEstimateDays).to.equal("1.00")
        const{status: InterfaceComplexityDeleteStatus} = await DELETE(`Interfaces(${interfaceID})/complexities(${complexityID})/activityEstimates(${activityEstimateId})`)
        expect(InterfaceComplexityDeleteStatus).to.equal(204)
        //CHec interface complexity again
        let {status: interfaceComplexityStatus2, data: interfaceComplexityData2} = await GET(`Interfaces(${interfaceID})/complexities(${complexityID})`)
        expect(interfaceComplexityStatus2).to.equal(200)
        expect(interfaceComplexityData2.totalEstimateDays).to.equal("0.00")
    })
    it('Multiple ActivityEstimates are summed into totalEstimateDays', async()=>{
        const {status: firstActivityStatus, data: firstActivityData} = await createActive('Activities', { "phase": "03_REALIZE", "name": "First activity for sum", "description": "First activity for sum" })
        expect(firstActivityStatus).to.equal(201)
        const {status: secondActivityStatus, data: secondActivityData} = await createActive('Activities', { "phase": "03_REALIZE", "name": "Second activity for sum", "description": "Second activity for sum" })
        expect(secondActivityStatus).to.equal(201)
        // Add both activities to Interface complexity
        const {status: firstEstimateStatus} = await POST(`Interfaces(${interfaceID})/complexities(${complexityID})/activityEstimates`, { "activity_ID": firstActivityData.ID, "estimateDays": 1 })
        expect(firstEstimateStatus).to.equal(201)
        const {status: secondEstimateStatus, data: secondEstimateData} = await POST(`Interfaces(${interfaceID})/complexities(${complexityID})/activityEstimates`, { "activity_ID": secondActivityData.ID, "estimateDays": 2.5 })
        expect(secondEstimateStatus).to.equal(201)
        let {status: interfaceComplexityStatus, data: interfaceComplexityData} = await GET(`Interfaces(${interfaceID})/complexities(${complexityID})`)
        expect(interfaceComplexityStatus).to.equal(200)
        expect(interfaceComplexityData.totalEstimateDays).to.equal("3.50")
        // Delete one estimate, only its days must be subtracted
        const {status: deleteStatus} = await DELETE(`Interfaces(${interfaceID})/complexities(${complexityID})/activityEstimates(${secondEstimateData.ID})`)
        expect(deleteStatus).to.equal(204)
        let {status: interfaceComplexityStatus2, data: interfaceComplexityData2} = await GET(`Interfaces(${interfaceID})/complexities(${complexityID})`)
        expect(interfaceComplexityStatus2).to.equal(200)
        expect(interfaceComplexityData2.totalEstimateDays).to.equal("1.00")
    })
    it('PATCH InterfaceComplexity totalEstimateDays value ignored', async()=>{
        const {status: activityStatus, data: activityData} = await createActive('Activities', { "phase": "03_REALIZE", "name": "Activity for ignored total", "description": "Activity for ignored total" })
        expect(activityStatus).to.equal(201)
        const {status: activityEstimateStatus} = await POST(`Interfaces(${interfaceID})/complexities(${complexityID})/activityEstimates`, { "activity_ID": activityData.ID, "estimateDays": 2 })
        expect(activityEstimateStatus).to.equal(201)
        // Try to overwrite the calculated total
        const {status: patchStatus} = await PATCH(`Interfaces(${interfaceID})/complexities(${complexityID})`, { "totalEstimateDays": 99 })
        expect(patchStatus).to.equal(200)
        const {status: interfaceComplexityStatus, data: interfaceComplexityData} = await GET(`Interfaces(${interfaceID})/complexities(${complexityID})`)
        expect(interfaceComplexityStatus).to.equal(200)
        expect(interfaceComplexityData.totalEstimateDays).to.equal("2.00")
    })
})

// BE-FR-17: totals must also be recalculated when estimates are sent nested in a
// parent request (deep create/update). Saving a draft is also a deep update (BE-FR-28).
describe('Total estimate days on deep create/update', ()=>{
    let sourceID, destinationID, firstActivityID, secondActivityID

    beforeAll(async()=>{
        defaults.path = '/odata/v4/catalog/'
        defaults.auth = { username: 'maintainer', password: '' }
        sourceID = (await createActive('Systems', { "name": "Deep source system" })).data.ID
        destinationID = (await createActive('Systems', { "name": "Deep destination system" })).data.ID
        firstActivityID = (await createActive('Activities', { "phase": "03_REALIZE", "name": "First deep activity" })).data.ID
        secondActivityID = (await createActive('Activities', { "phase": "03_REALIZE", "name": "Second deep activity" })).data.ID
    })

    async function getTotals(interfaceID){
        const {data} = await GET(`Interfaces(${interfaceID})?$expand=complexities`)
        return Object.fromEntries(data.complexities.map(c => [c.complexity, c.totalEstimateDays]))
    }

    it('Deep POST of an Interface with levels and estimates calculates the totals', async()=>{
        const {status, data} = await createActive('Interfaces', {
            "name": "Deep created interface",
            "integrationPattern": "CORE_HYBRID",
            "source_ID": sourceID,
            "destination_ID": destinationID,
            "complexities": [
                { "complexity": "SIMPLE", "activityEstimates": [
                    { "activity_ID": firstActivityID, "estimateDays": 2 },
                    { "activity_ID": secondActivityID, "estimateDays": 3 }
                ]},
                { "complexity": "MEDIUM", "activityEstimates": [
                    { "activity_ID": firstActivityID, "estimateDays": 4.5 }
                ]},
                { "complexity": "COMPLEX" }
            ]
        })
        expect(status).to.equal(201)
        expect(await getTotals(data.ID)).to.deep.equal({ SIMPLE: "5.00", MEDIUM: "4.50", COMPLEX: "0.00" })
    })

    it('POST of a complexity level with nested estimates calculates its total', async()=>{
        const {data: newInterface} = await createActive('Interfaces', {
            "name": "Interface for nested level",
            "integrationPattern": "SIDE_BY_SIDE",
            "source_ID": sourceID,
            "destination_ID": destinationID
        })
        const {status} = await POST(`Interfaces(${newInterface.ID})/complexities`, {
            "complexity": "MEDIUM",
            "activityEstimates": [
                { "activity_ID": firstActivityID, "estimateDays": 1 },
                { "activity_ID": secondActivityID, "estimateDays": 1.25 }
            ]
        })
        expect(status).to.equal(201)
        expect(await getTotals(newInterface.ID)).to.deep.equal({ MEDIUM: "2.25" })
    })

    it('Deep PATCH of an Interface with changed estimates recalculates the totals', async()=>{
        const {data: newInterface} = await createActive('Interfaces', {
            "name": "Interface for deep update",
            "integrationPattern": "CORE_HYBRID",
            "source_ID": sourceID,
            "destination_ID": destinationID,
            "complexities": [
                { "complexity": "SIMPLE", "activityEstimates": [ { "activity_ID": firstActivityID, "estimateDays": 2 } ] }
            ]
        })
        const {data: created} = await GET(`Interfaces(${newInterface.ID})?$expand=complexities($expand=activityEstimates)`)
        const simple = created.complexities[0]
        const {status} = await PATCH(`Interfaces(${newInterface.ID})`, {
            "complexities": [
                { "ID": simple.ID, "complexity": "SIMPLE", "activityEstimates": [
                    { "ID": simple.activityEstimates[0].ID, "activity_ID": firstActivityID, "estimateDays": 6 },
                    { "activity_ID": secondActivityID, "estimateDays": 1 }
                ]}
            ]
        })
        expect(status).to.equal(200)
        expect(await getTotals(newInterface.ID)).to.deep.equal({ SIMPLE: "7.00" })
    })

    // BE-FR-17 (M2), FE-EC-19: a total above 9,999.99 is stored without overflow
    it('A level with 11 estimates of 999.99 has a total of 10999.89', async()=>{
        const activityEstimates = []
        for (let index = 1; index <= 11; index++) {
            const {data: activity} = await createActive('Activities', { "phase": "03_REALIZE", "name": `Large estimate activity ${index}` })
            activityEstimates.push({ "activity_ID": activity.ID, "estimateDays": 999.99 })
        }
        const {status, data} = await createActive('Interfaces', {
            "name": "Interface with a large total",
            "integrationPattern": "CORE_HYBRID",
            "source_ID": sourceID,
            "destination_ID": destinationID,
            "complexities": [ { "complexity": "COMPLEX", "activityEstimates": activityEstimates } ]
        })
        expect(status).to.equal(201)
        const totals = await getTotals(data.ID)
        expect(Number(totals.COMPLEX)).to.equal(10999.89)
    })
})