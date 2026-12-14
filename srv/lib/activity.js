async function beforeDeleteActivity(req){

    const activityID = req.params[0]?req.params[0].ID : null;
    if(activityID){
        //Check if there is any ActivityEstimate that is using the activityID as source, target or middleware
        const activityEstimates = await SELECT.from `ActivityEstimate`.where `activity_ID = ${activityID}`;
        if(activityEstimates.length > 0){
            return req.error(400, 'Activity is being used in an ActivityEstimate and cannot be deleted');
        }
    }
    else{
        return req.error(400, 'Activity ID is required for deletion');
    }

}

module.exports = { beforeDeleteActivity };