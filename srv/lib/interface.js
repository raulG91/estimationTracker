const { updateEstimateDays, hasDuplicateActivity } = require('./activityEstimate');

async function onCreateUpdateInterfaceComplexity(req) {

    const {data} = req;

    // BE-FR-30: status may be omitted on create (defaults to ACTIVE) but never set to empty
    if('status' in data && !data.status){
        return req.error(400, 'Status must not be empty');
    }

    if(data.complexities){

        for(let value in data.complexities){
            const complexityLevel = data.complexities[value].complexity;
            const filteredComplexities = data.complexities.filter((item) => item.complexity === complexityLevel);
            if(filteredComplexities.length > 1){
                return req.error(400, 'Duplicate complexity levels are not allowed in the request payload');
            }
            // BE-FR-15: the same Activity must not appear twice in the nested estimates of one level
            if(hasDuplicateActivity(data.complexities[value].activityEstimates)){
                return req.error(400, 'Duplicate activities are not allowed in the request payload');
            }
        }
    }
}

// BE-FR-17: on a deep create/update the ActivityEstimate handlers do not run,
// so recalculate the totals of all complexity levels of the Interface here
async function afterCreateUpdateInterface(result, req) {

    if(!req.data.complexities){
        return;
    }
    const interfaceID = result?.ID ?? req.data.ID ?? req.params[0]?.ID;
    const complexities = await SELECT.from `InterfaceComplexity`.columns `ID`.where `interface_ID = ${interfaceID}`;
    for(const complexity of complexities){
        await updateEstimateDays(complexity.ID);
    }
}

module.exports = { onCreateUpdateInterfaceComplexity, afterCreateUpdateInterface };
