const cds = require('@sap/cds')

const {GET,POST,DELETE,PATCH,PUT,defaults, expect} = cds.test('serve', 'all', '--in-memory')  //Tell the test suite to use the in-memory database instead  SQLite database
// BE-FR-28: Interfaces, Systems and Activities are draft-enabled, so a plain POST creates a draft.
// These tests create saved (active) entries directly instead (CAP bypass_draft); drafts are tested in draft.test.js
const createActive = (entitySet, data) => POST(entitySet, { ...data, IsActiveEntity: true })

describe('ActivityEstimate entity test cases', ()=>{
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
        const interfaceComplexity = {
            "complexity": "SIMPLE",
            "assumptions": "Only 4 custom fields"
        }
        const{status: interfaceComplexityStatus, data: interfaceComplexityData} = await POST(`Interfaces(${interfaceID})/complexities`,interfaceComplexity)
        expect(interfaceComplexityStatus).to.equal(201)
        expect(interfaceComplexityData.complexity).to.equal(interfaceComplexity.complexity)
        complexityID = interfaceComplexityData.ID

 
    })

    it('POST ActivityEstimate',async()=>{
        const activity = {

            "phase": "03_REALIZE",
            "name": "Activity name",
            "description": "Activity description"
        }

        const {status: activityStatus, data: activityData} = await createActive('Activities', activity)
        expect(activityStatus).to.equal(201)
        expect(activityData.name).to.equal(activity.name)
         const activityID = activityData.ID
        // Add activity to Interface complexity
        const newActivityEstimate = {
            "activity_ID" : activityID,
            "estimateDays": 1
        }
        const {status: statusActivityEstimate, data: dataActivityEstimate } = await POST(`Interfaces(${interfaceID})/complexities(${complexityID})/activityEstimates`,newActivityEstimate)
        expect(statusActivityEstimate).to.equal(201)
        expect(dataActivityEstimate.estimateDays).to.equal("1.00")
    })
    it('GET ActivityEstimate', async()=>{

        const newActivity = {
            "phase": "03_REALIZE",
            "name": "New GET activity",
            "description": "New GET activity"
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
        const {status: statusActivityEstimate, data: dataActivityEstimate } = await POST(`Interfaces(${interfaceID})/complexities(${complexityID})/activityEstimates`,newActivityEstimate)
        expect(statusActivityEstimate).to.equal(201)
        expect(dataActivityEstimate.estimateDays).to.equal("1.00")
        const activityEstimateID = dataActivityEstimate.ID
        const {status: statusGET, data: dataActivityEstimateGET} = await GET(`Interfaces(${interfaceID})/complexities(${complexityID})/activityEstimates/${activityEstimateID}`)
        expect(statusGET).to.equal(200)
        expect(dataActivityEstimateGET.estimateDays).to.equal("1.00")
    })
    it('PATCH ActivityEstimate',async()=>{
        const newActivity = {
            "phase": "03_REALIZE",
            "name": "New PATCH activity",
            "description": "New PATCH activity"           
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
        const {status: statusActivityEstimate, data: dataActivityEstimate } = await POST(`Interfaces(${interfaceID})/complexities(${complexityID})/activityEstimates`,newActivityEstimate)
        expect(statusActivityEstimate).to.equal(201)
        expect(dataActivityEstimate.estimateDays).to.equal("1.00")
        const activityEstimateID = dataActivityEstimate.ID 
        const updatedActivtyEstimate = {
            "estimateDays": 2
        }
        const{ status: statusActivityEstimateUpdate, data: dataActivityEstimateUpdate } = await PATCH(`Interfaces(${interfaceID})/complexities(${complexityID})/activityEstimates(${activityEstimateID})`,updatedActivtyEstimate)
        expect(statusActivityEstimateUpdate).to.equal(200)
        expect(dataActivityEstimateUpdate.estimateDays).to.equal("2.00")
    })

    it('POST ActivityEstimate with negative days',async()=>{
        const newActivity = {
            "phase": "03_REALIZE",
            "name": "New activity for POST",
            "description": "New activity for POST"
        }    
        const {status: activityStatus, data: activityData} = await createActive('Activities', newActivity)
        expect(activityStatus).to.equal(201)
        expect(activityData.name).to.equal(newActivity.name)
        const activityID = activityData.ID
        // Add activity to Interface complexity
        const newActivityEstimate = {
            "activity_ID" : activityID,
            "estimateDays": -1
        }
        let error;
        try{
            const {status: statusActivityEstimate, data: dataActivityEstimate } = await POST(`Interfaces(${interfaceID})/complexities(${complexityID})/activityEstimates`,newActivityEstimate)
        }catch(err){
            error = err
        }
        expect(error, 'ActivityEstimate could not have a negative estimateDays').to.exist;
        expect(error.response.status).to.equal(400);
    })
    it('PUT ActivityEstimate', async()=>{
        const newActivity = {
            "phase": "03_REALIZE",
            "name": "Activity used for PUT",
            "description": "Activity used for PUT"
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
        const {status: statusActivityEstimate, data: dataActivityEstimate } = await POST(`Interfaces(${interfaceID})/complexities(${complexityID})/activityEstimates`,newActivityEstimate)
        expect(statusActivityEstimate).to.equal(201)
        expect(dataActivityEstimate.estimateDays).to.equal("1.00")
        const activityEstimate = dataActivityEstimate.ID
        //Update the activity using PUT
        newActivityEstimate.estimateDays = 2.00
        const {status:statusActivityEstimatePUT, data: dataActivityEstimatePUT } = await PUT(`Interfaces(${interfaceID})/complexities(${complexityID})/activityEstimates(${activityEstimate})`,newActivityEstimate)
        expect(statusActivityEstimatePUT).to.equal(200)
        expect(dataActivityEstimatePUT.estimateDays).to.equal("2.00")

    })
    it('DELETE ActivityEstimate', async()=>{
        const newActivity = {
            "phase": "03_REALIZE",
            "name": "Activity for delete",
            "description": "Activity for delete"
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
        const {status: statusActivityEstimate, data: dataActivityEstimate } = await POST(`Interfaces(${interfaceID})/complexities(${complexityID})/activityEstimates`,newActivityEstimate)
        expect(statusActivityEstimate).to.equal(201)
        expect(dataActivityEstimate.estimateDays).to.equal("1.00")
        const activityEstimate = dataActivityEstimate.ID
        //Now let's delete it
        const {status: deleteStatus} = await DELETE(`Interfaces(${interfaceID})/complexities(${complexityID})/activityEstimates/${activityEstimate}`)
        expect(deleteStatus).to.equal(204)
    })
    it('Reject ActivityEstimate with activity existing in another ActivityEstimate', async()=>{
        const  duplicateActivity = {
            "phase": "03_REALIZE",
            "name": "Activity duplicate",
            "description": "This activity will be used in the same interface complexity"
        }
        const {status: activityStatus, data: activityData} = await createActive('Activities', duplicateActivity)
        expect(activityStatus).to.equal(201)
        expect(activityData.name).to.equal(duplicateActivity.name)
        const activityID = activityData.ID
        // Add activity to Interface complexity
        const newActivityEstimate = {
            "activity_ID" : activityID,
            "estimateDays": 1
        }
        const {status: statusActivityEstimate, data: dataActivityEstimate } = await POST(`Interfaces(${interfaceID})/complexities(${complexityID})/activityEstimates`,newActivityEstimate)
        expect(statusActivityEstimate).to.equal(201)
        expect(dataActivityEstimate.estimateDays).to.equal("1.00")
        let error;
        try{
            //Post again same activity
            const {status: statusActivityEstimate, data: dataActivityEstimate } = await POST(`Interfaces(${interfaceID})/complexities(${complexityID})/activityEstimates`,newActivityEstimate)

        }catch(err){
            error = err
        }
        expect(error, 'ActivityEstimate should be rejected').to.exist;
        expect(error.response.status).to.equal(400);
        expect(error.response.data.error.message).to.match(/already exist for InterfaceComplexity/);
    })
    it('Reject PATCH ActivityEstimate with activity existing in another ActivityEstimate', async()=>{
        const firstActivity = {
            "phase": "03_REALIZE",
            "name": "First activity for PATCH duplicate",
            "description": "First activity for PATCH duplicate"
        }
        const {status: firstActivityStatus, data: firstActivityData} = await createActive('Activities', firstActivity)
        expect(firstActivityStatus).to.equal(201)
        const firstActivityID = firstActivityData.ID
        const secondActivity = {
            "phase": "03_REALIZE",
            "name": "Second activity for PATCH duplicate",
            "description": "Second activity for PATCH duplicate"
        }
        const {status: secondActivityStatus, data: secondActivityData} = await createActive('Activities', secondActivity)
        expect(secondActivityStatus).to.equal(201)
        const secondActivityID = secondActivityData.ID
        // Add both activities to the same Interface complexity
        const {status: firstEstimateStatus} = await POST(`Interfaces(${interfaceID})/complexities(${complexityID})/activityEstimates`,{ "activity_ID": firstActivityID, "estimateDays": 1 })
        expect(firstEstimateStatus).to.equal(201)
        const {status: secondEstimateStatus, data: secondEstimateData} = await POST(`Interfaces(${interfaceID})/complexities(${complexityID})/activityEstimates`,{ "activity_ID": secondActivityID, "estimateDays": 1 })
        expect(secondEstimateStatus).to.equal(201)
        const secondEstimateID = secondEstimateData.ID
        let error;
        try{
            //Change second estimate to use the activity of the first one
            await PATCH(`Interfaces(${interfaceID})/complexities(${complexityID})/activityEstimates(${secondEstimateID})`,{ "activity_ID": firstActivityID })
        }catch(err){
            error = err
        }
        expect(error, 'ActivityEstimate update should be rejected').to.exist;
        expect(error.response.status).to.equal(400);
        expect(error.response.data.error.message).to.match(/already exist for InterfaceComplexity/);
    })
    // Helpers for the $batch tests: each test uses its own Interface and level so the shared one stays untouched
    async function newLevel(name){
        const {data: ownInterface} = await createActive('Interfaces', { "name": name, "source_ID": sourceID, "destination_ID": destinationID })
        const {data: level} = await POST(`Interfaces(${ownInterface.ID})/complexities`, { "complexity": "MEDIUM" })
        return `Interfaces(${ownInterface.ID})/complexities(${level.ID})/activityEstimates`
    }
    // Sends the requests as one save (one change set) and returns the status and error message of each response
    async function saveTogether(requests){
        const {data} = await POST('$batch', { "requests": requests.map((request, index) => ({
            "id": String(index + 1), "atomicityGroup": "save", "headers": { "content-type": "application/json" }, ...request
        })) })
        return data.responses.map(response => ({ status: response.status, message: response.body?.error?.message }))
    }
    // BE-FR-15: two new lines with the same Activity in one save (one $batch change set) are rejected
    it('Two new estimates with the same activity in one save are rejected', async()=>{
        const {data: activityData} = await createActive('Activities', { "phase": "03_REALIZE", "name": "Activity for batch duplicate" })
        const estimates = await newLevel("Interface for batch duplicate estimates")
        const newEstimate = { "method": "POST", "url": estimates, "body": { "activity_ID": activityData.ID, "estimateDays": 1 } }
        const responses = await saveTogether([ newEstimate, newEstimate ])
        const rejected = responses.find(response => response.status !== 201)
        expect(rejected.status).to.equal(400)
        expect(rejected.message).to.match(/already exist for InterfaceComplexity/)
        const {data} = await GET(estimates)
        expect(data.value).to.have.length(0)
    })
    // BE-FR-35, FE-FR-13: the estimates of a level can be listed by Activity phase, then Activity name
    it('Estimates of a level can be listed by activity phase and name', async()=>{
        const estimates = await newLevel("Interface for phase order")
        const activities = [
            { "phase": "04_DEPLOY", "name": "Phase order cutover" },
            { "phase": "02_EXPLORE", "name": "Phase order fit-gap" },
            { "phase": "02_EXPLORE", "name": "Phase order design" },
            { "phase": "01_PREPARE", "name": "Phase order kickoff" }
        ]
        for (const activity of activities) {
            const {data} = await createActive('Activities', activity)
            await POST(estimates, { "activity_ID": data.ID, "estimateDays": 1 })
        }
        const {data} = await GET(`${estimates}?$expand=activity&$orderby=activity/phase,activity/name`)
        expect(data.value.map(estimate => estimate.activity.name)).to.deep.equal([
            "Phase order kickoff", "Phase order design", "Phase order fit-gap", "Phase order cutover"
        ])
    })
    // BE-FR-15: swapping the Activities of two lines in one save is rejected and nothing changes
    it('Swapping the activities of two estimates in one save is rejected', async()=>{
        const {data: first} = await createActive('Activities', { "phase": "03_REALIZE", "name": "First activity for swap" })
        const {data: second} = await createActive('Activities', { "phase": "03_REALIZE", "name": "Second activity for swap" })
        const estimates = await newLevel("Interface for activity swap")
        const {data: firstEstimate} = await POST(estimates, { "activity_ID": first.ID, "estimateDays": 1 })
        const {data: secondEstimate} = await POST(estimates, { "activity_ID": second.ID, "estimateDays": 2 })
        const changeActivity = (estimateID, activityID) => ({ "method": "PATCH", "url": `${estimates}(${estimateID})`, "body": { "activity_ID": activityID } })
        const responses = await saveTogether([ changeActivity(firstEstimate.ID, second.ID), changeActivity(secondEstimate.ID, first.ID) ])
        const rejected = responses.find(response => response.status !== 200)
        expect(rejected.status).to.equal(400)
        expect(rejected.message).to.match(/already exist for InterfaceComplexity/)
        const {data} = await GET(`${estimates}?$orderby=estimateDays`)
        expect(data.value.map(estimate => estimate.activity_ID)).to.deep.equal([first.ID, second.ID])
    })
    // BE-FR-15, FE-EC-25: deleting a line and adding the same Activity again in one save is allowed.
    // This works because of timing (plan.md Decision 3), so this test shows it if a CAP upgrade or HANA changes it
    it('Deleting an estimate and re-adding the same activity in one save is allowed', async()=>{
        const {data: activityData} = await createActive('Activities', { "phase": "03_REALIZE", "name": "Activity for delete and re-add" })
        const estimates = await newLevel("Interface for delete and re-add")
        const {data: oldEstimate} = await POST(estimates, { "activity_ID": activityData.ID, "estimateDays": 1 })
        const responses = await saveTogether([
            { "method": "DELETE", "url": `${estimates}(${oldEstimate.ID})` },
            { "method": "POST", "url": estimates, "body": { "activity_ID": activityData.ID, "estimateDays": 5 } }
        ])
        expect(responses.map(response => response.status)).to.deep.equal([204, 201])
        const {data} = await GET(estimates)
        expect(data.value.map(estimate => estimate.estimateDays)).to.deep.equal(["5.00"])
        //BE-FR-17: the level total follows the new line
        const {data: level} = await GET(estimates.replace('/activityEstimates', ''))
        expect(level.totalEstimateDays).to.equal("5.00")
    })
    // BE-FR-15: duplicates nested in a parent request (deep create) must be rejected with 400, not a DB error
    it('Reject deep Interface POST with the same activity twice in one complexity level', async()=>{
        const {data: activityData} = await createActive('Activities', { "phase": "03_REALIZE", "name": "Activity for deep duplicate" })
        let error;
        try{
            await createActive('Interfaces', {
                "name": "Interface with deep duplicate",
                "integrationPattern": "CORE_HYBRID",
                "source_ID": sourceID,
                "destination_ID": destinationID,
                "complexities": [
                    { "complexity": "SIMPLE", "activityEstimates": [
                        { "activity_ID": activityData.ID, "estimateDays": 1 },
                        { "activity_ID": activityData.ID, "estimateDays": 2 }
                    ]}
                ]
            })
        }catch(err){
            error = err
        }
        expect(error, 'Deep POST should be rejected').to.exist;
        expect(error.response.status).to.equal(400);
        expect(error.response.data.error.message).to.match(/Duplicate activities/);
        // Nothing was stored
        const {data} = await GET(`Interfaces?$filter=name eq 'Interface with deep duplicate'`)
        expect(data.value).to.have.length(0)
    })
    it('Reject complexity level POST with the same activity twice in its nested estimates', async()=>{
        const {data: activityData} = await createActive('Activities', { "phase": "03_REALIZE", "name": "Activity for nested duplicate" })
        let error;
        try{
            await POST(`Interfaces(${interfaceID})/complexities`, {
                "complexity": "COMPLEX",
                "activityEstimates": [
                    { "activity_ID": activityData.ID, "estimateDays": 1 },
                    { "activity_ID": activityData.ID, "estimateDays": 2 }
                ]
            })
        }catch(err){
            error = err
        }
        expect(error, 'Nested POST should be rejected').to.exist;
        expect(error.response.status).to.equal(400);
        expect(error.response.data.error.message).to.match(/Duplicate activities/);
        // The level was not stored
        const {data} = await GET(`Interfaces(${interfaceID})/complexities?$filter=complexity eq 'COMPLEX'`)
        expect(data.value).to.have.length(0)
    })


})  