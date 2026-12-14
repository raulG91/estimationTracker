const cds = require('@sap/cds');

const {GET,POST,PUT,DELETE,PATCH,defaults, expect } = cds.test('serve', 'all', '--in-memory'); //Tell the test suite to use the in-memory database instead  SQLite database
// BE-FR-28: Interfaces, Systems and Activities are draft-enabled, so a plain POST creates a draft.
// These tests create saved (active) entries directly instead (CAP bypass_draft); drafts are tested in draft.test.js
const createActive = (entitySet, data) => POST(entitySet, { ...data, IsActiveEntity: true });


describe('System entity test cases',()=>{
    beforeAll(async()=> {
        defaults.path = '/odata/v4/catalog/'
        defaults.auth = { username: 'maintainer', password: '' } //BE-FR-23: business-rule tests run as Maintainer
    })

    it('Creattion of a new system',async () =>{
        const newSystem = {
            "name" : "Test system"
        }
        const {status, data} = await createActive('Systems', newSystem);
        expect(status).to.equal(201);
        expect(data.name).to.equal(newSystem.name);

    })
    it('Deletion of a system that is being used in an interface', async () => {
        const newSystemToDelete = {
            "name" : "Test system to delete"
        }
        const {status, data} = await createActive('Systems', newSystemToDelete);
        expect(status).to.equal(201);
        expect(data.name).to.equal(newSystemToDelete.name);
        const systemID = data.ID;
        const newInterface = {
            "name" : "Test interface",
            "description": "Test interface description",
            "source_ID" : systemID,
            "destination_ID" : systemID,
            "integrationPattern" : "CORE_HYBRID",
        }
        const {status: interfaceStatus, data: interfaceData} = await createActive('Interfaces', newInterface);
        expect(interfaceStatus).to.equal(201);
        expect(interfaceData.name).to.equal(newInterface.name);
        const interfaceID = interfaceData.ID;
        //Deletion must be rejected while the system is used by the interface
        let error;
        try{
            await DELETE(`Systems(${systemID})`);
        }catch(err){
            error = err;
        }
        expect(error, 'delete should have been rejected').to.exist;
        expect(error.response.status).to.equal(400);
        expect(error.response.data.error.message).to.match(/being used in an interface/);

        //Once the interface is removed, the system can be deleted
        await DELETE(`Interfaces(${interfaceID})`);
        const {status: deleteStatus} = await DELETE(`Systems(${systemID})`);
        expect(deleteStatus).to.equal(204);

    })
    it('Deletion of a system that is being used in an interface as middleware', async () => {

        const newMiddlewareSystem = {
            "name": "Test middleware system"
        }
        const newSystem1 = {
            "name" : "New system 1"
        }
        const newSystem2 = {
            "name" : "New system 2"
        }
        const {status: middlewareStatus, data: middlewareData} = await createActive('Systems', newMiddlewareSystem);
        expect(middlewareStatus).to.equal(201);
        expect(middlewareData.name).to.equal(newMiddlewareSystem.name);
        const middlewareSystemID = middlewareData.ID;
        const {status, data} = await createActive('Systems', newSystem1);
        expect(status).to.equal(201);
        expect(data.name).to.equal(newSystem1.name);
        const system1ID = data.ID;
        const {status: status2, data: data2} = await createActive('Systems', newSystem2);
        expect(status2).to.equal(201);
        expect(data2.name).to.equal(newSystem2.name);
        const system2ID = data2.ID;
        const newInterface = {
            "name" : "Test interface",
            "description": "Test interface description",
            "source_ID" : system1ID,
            "destination_ID" : system2ID,
            "middleware_ID" : middlewareSystemID,
            "integrationPattern" : "CORE_HYBRID",
        }
        const {status: interfaceStatus, data: interfaceData} = await createActive('Interfaces', newInterface);
        expect(interfaceStatus).to.equal(201);
        expect(interfaceData.name).to.equal(newInterface.name);
        const interfaceID = interfaceData.ID;
        //Deletion must be rejected while the system is used by the interface
        let error;
        try{
            await DELETE(`Systems(${middlewareSystemID})`);
        }catch(err){
            error = err;
        }
        expect(error, 'delete should have been rejected').to.exist;
        expect(error.response.status).to.equal(400);
        expect(error.response.data.error.message).to.match(/being used in an interface/);

        //Once the interface is removed, the system can be deleted
        await DELETE(`Interfaces(${interfaceID})`);
        const {status: deleteStatus} = await DELETE(`Systems(${middlewareSystemID})`);
        expect(deleteStatus).to.equal(204);

    })
    it('Reads one', async ()=>{
        const newSystem = {
            "name": "Test system to read"
        }
        const {status, data} = await createActive('Systems', newSystem);
        expect(status).to.equal(201);
        const systemID = data.ID;
        const {status: readStatus, data: readData} = await GET(`Systems(${systemID})`);
        expect(readStatus).to.equal(200);
        expect(readData.name).to.equal(newSystem.name);
    })
    it('Reads list', async ()=>{
        const newSystem1 = {
            "name": "Test system 1"
        }
        const newSystem2 = {
            "name": "Test system 2"
        }
        await createActive('Systems', newSystem1);
        await createActive('Systems', newSystem2);

        const {status: readStatus, data: readData} = await GET('Systems');
        expect(readStatus).to.equal(200);
        expect(readData.value.length).to.be.at.least(2);

    })
    it('Updates a system', async ()=>{
        const newSystemToUpdate = {
            "name": "Test system to update"
        }

        const {status, data} = await createActive('Systems', newSystemToUpdate);
        expect(status).to.equal(201);
        const systemID = data.ID;
        const updatedSystem = {
            "name": "Updated system name"
        }
        const {status: updateStatus, data: updateData} = await PATCH(`Systems(${systemID})`, updatedSystem);
        expect(updateStatus).to.equal(200);
        expect(updateData.name).to.equal(updatedSystem.name);
    })
    it('Delete unused system', async ()=>{
        const newSystemToDelete = {
            "name": "Test system to delete"
        }
        const {status, data} = await createActive('Systems', newSystemToDelete);
        expect(status).to.equal(201);
        const systemID = data.ID;
        const {status: deleteStatus} = await DELETE(`Systems(${systemID})`);
        expect(deleteStatus).to.equal(204);
    })
    it('Create a system without name', async ()=>{
        const newSystemWithoutName = {
        }
        let error
        try{
            await createActive('Systems', newSystemWithoutName);
        }catch(err){
            error = err;
        }
        expect(error, 'Insertion should have been rejected').to.exist;
        expect(error.response.status).to.equal(400);
    })
    it('Create a system with duplicate name', async ()=>{
        const newSystem = {
            "name": "Test system with duplicate name"
        }
        const {status} = await createActive('Systems', newSystem);
        expect(status).to.equal(201);
        //Try to create the same system again, should be rejected
        let error; 
        try{
            const {status: duplicateStatus} = await createActive('Systems', newSystem);
            expect(duplicateStatus).to.equal(201);
        }catch(err){
            error = err;
        }
        expect(error, 'Insertion should have been rejected').to.exist;
        expect(error.response.status).to.equal(400);
        expect(error.response.data.error.message).to.match(/already exists/);
        
    })

    it('Update a system with a duplicate name', async()=>{

        const newSystem1 = {
            "name": "Test system duplicate 1"
        }
        const newSystem2 = {
            "name": "Test system duplicate 2"
        }
        const {status: status1} = await createActive('Systems', newSystem1);
        expect(status1).to.equal(201);
        const {status: status2, data: data2} = await createActive('Systems', newSystem2);
        expect(status2).to.equal(201);
        const system2ID = data2.ID;
        let error;
        try{
            const updatedSystem = {
                "name": newSystem1.name
            }
            const {status: updateStatus} = await PATCH(`Systems(${system2ID})`, updatedSystem);
            expect(updateStatus).to.equal(200);
        }catch(err){
            error = err;
        }
        expect(error, 'Insertion should have been rejected').to.exist;
        expect(error.response.status).to.equal(400);
        expect(error.response.data.error.message).to.match(/already exists/);


    })

    // BE-FR-33: names are compared ignoring case and leading/trailing spaces
    // Returns the error response of a request that must be rejected
    async function rejected(request){
        try{
            await request;
        }catch(err){
            return err.response;
        }
        throw new Error('Request should have been rejected');
    }
    // Sends the requests as one save (one change set) and returns the status and error message of each response
    async function saveTogether(requests){
        const {data} = await POST('$batch', { "requests": requests.map((request, index) => ({
            "id": String(index + 1), "atomicityGroup": "save", "headers": { "content-type": "application/json" }, ...request
        })) })
        return data.responses.map(response => ({ status: response.status, message: response.body?.error?.message }))
    }

    it('Reject a system name that differs only in case', async()=>{
        await createActive('Systems', { "name": "System case check" });
        const response = await rejected(createActive('Systems', { "name": "SYSTEM CASE CHECK" }));
        expect(response.status).to.equal(400);
        expect(response.data.error.message).to.equal('System with this name already exists');
    })
    it('Store a system name without surrounding spaces and reject the same name with spaces', async()=>{
        const {status, data} = await createActive('Systems', { "name": "  System trim check  " });
        expect(status).to.equal(201);
        expect(data.name).to.equal('System trim check');
        const response = await rejected(createActive('Systems', { "name": " system trim check" }));
        expect(response.status).to.equal(400);
        expect(response.data.error.message).to.match(/already exists/);
    })
    it('Reject a system name made only of spaces', async()=>{
        const response = await rejected(createActive('Systems', { "name": "   " }));
        expect(response.status).to.equal(400);
    })
    it('Allow renaming a system to its own name with different case', async()=>{
        const {data} = await createActive('Systems', { "name": "System rename check" });
        const {status, data: updated} = await PATCH(`Systems(${data.ID})`, { "name": "System Rename Check " });
        expect(status).to.equal(200);
        expect(updated.name).to.equal('System Rename Check');
    })
    it('Two new systems with the same name in one save are rejected', async()=>{
        const newSystem = { "method": "POST", "url": "Systems", "body": { "name": "System batch duplicate", "IsActiveEntity": true } };
        const responses = await saveTogether([ newSystem, newSystem ]);
        const failed = responses.find(response => response.status !== 201);
        expect(failed.status).to.equal(400);
        expect(failed.message).to.equal('System with this name already exists');
        const {data} = await GET(`Systems?$filter=name eq 'System batch duplicate'`);
        expect(data.value).to.have.length(0);
    })

})