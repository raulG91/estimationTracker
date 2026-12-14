const { updateEstimateDays, hasDuplicateActivity } = require('./activityEstimate');

async function beforeCreateUpdateInterfaceComplexity(req) {

    // BE-FR-15: the same Activity must not appear twice in the nested estimates
    if (hasDuplicateActivity(req.data.activityEstimates)) {
        return req.error(400, 'Duplicate activities are not allowed in the request payload');
    }
    const interfaceID = req.params[0] ? req.params[0].ID : null;
    const complexityLevel = req.data.complexity;
    // BE-FR-11: only needed on create. BE-FR-32: the level cannot change on update (@Core.Immutable)
    if (interfaceID && req.method === 'POST') {
        // Check if there is another InterfaceComplexity with the same interfaceID and same complexity level
        const existingInterfaceComplexity = await SELECT.from `InterfaceComplexity`.where `interface_ID = ${interfaceID} AND complexity = ${complexityLevel}`;
        if (existingInterfaceComplexity.length > 0) {
            return req.error(400, 'An InterfaceComplexity with the same complexity level already exists');
        }
    }

}



// BE-FR-17: when estimates are sent nested in the level request, the
// ActivityEstimate handlers do not run, so recalculate the level total here
async function afterCreateUpdateInterfaceComplexity(result, req) {

    if (!req.data.activityEstimates) {
        return;
    }
    const interfaceComplexityID = result?.ID ?? req.data.ID ?? req.params[1]?.ID;
    if (interfaceComplexityID) {
        await updateEstimateDays(interfaceComplexityID);
    }
}

module.exports = { beforeCreateUpdateInterfaceComplexity, afterCreateUpdateInterfaceComplexity };