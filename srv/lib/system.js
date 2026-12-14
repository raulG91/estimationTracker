async function onDeleteSystem(req){

    const  systemID = req.params[0]?req.params[0].ID : null;
    
    if(systemID){
        //Check if there is any interface that is using the systemID as source, target or middleware
        const interfaces = await SELECT.from `Interface`.where `source_ID = ${systemID} OR destination_ID = ${systemID} OR middleware_ID = ${systemID} `;
        if(interfaces.length > 0){
            return req.error(400, 'System is being used in an interface and cannot be deleted');
        }
    }
    else{
        return req.error(400, 'System ID is required for deletion');
    }
 }

// The name check (BE-FR-1, BE-FR-33) is shared with Activities, see ./uniqueName.js
module.exports = { onDeleteSystem };