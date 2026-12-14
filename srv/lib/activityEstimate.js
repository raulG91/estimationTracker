async function updateEstimateDays(interfaceComplexityID) {
    const result = await SELECT.from`ActivityEstimate`.columns`{sum(estimateDays) }`.where`interfaceComplexity = ${interfaceComplexityID}`
    const totalEstimate = result[0].sum ?? 0
    try {
       await UPDATE`InterfaceComplexity`.set`totalEstimateDays=${totalEstimate}`.where`ID = ${interfaceComplexityID}`
    } catch (err) {
        return Promise.reject(new Error('Error updating InterfaceComplexity'))
    }

}

// BE-FR-15: true when the same Activity appears more than once in a list of
// ActivityEstimates sent nested in a parent request (deep create/update)
function hasDuplicateActivity(activityEstimates) {
    const activityIDs = (activityEstimates ?? []).map((estimate) => estimate.activity_ID).filter(Boolean)
    return new Set(activityIDs).size !== activityIDs.length
}

async function beforeCreateUpdateActivityEstimate(req) {

    const interfaceComplexityID = req.params[1] ? req.params[1].ID : null
    const method = req.method
    const activityId = req.data.activity_ID

    if (method === 'POST') {
        // Check if the activity already exist for the interface complexity entity
        const activities = await SELECT.one.from`ActivityEstimate`.where`activity = ${activityId} and interfaceComplexity = ${interfaceComplexityID}`
        if (activities) {
            return req.error(400, 'Activity already exist for InterfaceComplexity')
        }
    }
    else if (method === 'PATCH' || method === 'PUT') {
        const activityEstimationId = req.params[2] ? req.params[2].ID : null
        if (activityId) {
            const existingActivitiesEstimates = await SELECT.one.from`ActivityEstimate`.where`activity = ${activityId} and  interfaceComplexity = ${interfaceComplexityID} and ID != ${activityEstimationId}`
            if (existingActivitiesEstimates) {
                return req.error(400, 'Activity already exist for InterfaceComplexity')
            }
        }

    }



}

async function recalculateEstimatedDays(results, req) {

    //Get interfaceComplexityID to make the calculations
    const interfaceComplexityID = req.params[1] ? req.params[1].ID : null
    if(!interfaceComplexityID){
        return req.error(400, 'Missing InterfaceComplexity ID')
    }
    await updateEstimateDays(interfaceComplexityID)

}

module.exports = { beforeCreateUpdateActivityEstimate, recalculateEstimatedDays, updateEstimateDays, hasDuplicateActivity }