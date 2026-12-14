const cds = require('@sap/cds');
const { onDeleteSystem } = require('./lib/system');
const { beforeDeleteActivity } = require('./lib/activity');
const { rejectDuplicateName } = require('./lib/uniqueName');
const { onCreateUpdateInterfaceComplexity, afterCreateUpdateInterface } = require('./lib/interface');
const { beforeCreateUpdateInterfaceComplexity, afterCreateUpdateInterfaceComplexity } = require('./lib/InterfaceComplexity');
const { beforeCreateUpdateActivityEstimate, recalculateEstimatedDays } = require('./lib/activityEstimate')
const { mapUniqueConstraintError } = require('./lib/errors')
module.exports = class CatalogService extends cds.ApplicationService {
    init() {
        //Implement handlers here 

        this.before('DELETE', 'Systems', onDeleteSystem);
        this.before('DELETE', 'Activities', beforeDeleteActivity);
        //BE-FR-1, BE-FR-3, BE-FR-33: unique names (ignoring case and surrounding spaces)
        this.before(['CREATE', 'UPDATE'], 'Systems', rejectDuplicateName('System', 'System'));
        this.before(['CREATE', 'UPDATE'], 'Activities', rejectDuplicateName('Activity', 'Activity'));
        this.before('CREATE', 'Interfaces', onCreateUpdateInterfaceComplexity);
        this.before('UPDATE', 'Interfaces', onCreateUpdateInterfaceComplexity);
        this.before('CREATE', 'InterfaceComplexity', beforeCreateUpdateInterfaceComplexity);
        this.before('UPDATE', 'InterfaceComplexity', beforeCreateUpdateInterfaceComplexity);
        this.before('CREATE', 'ActivityEstimate', beforeCreateUpdateActivityEstimate)
        this.before('UPDATE', 'ActivityEstimate', beforeCreateUpdateActivityEstimate)
        this.after('CREATE','ActivityEstimate', recalculateEstimatedDays)
        this.after('UPDATE','ActivityEstimate', recalculateEstimatedDays )
        this.after('DELETE', 'ActivityEstimate', recalculateEstimatedDays )
        //BE-FR-17: deep create/update (estimates nested in the parent request)
        this.after('CREATE', 'Interfaces', afterCreateUpdateInterface)
        this.after('UPDATE', 'Interfaces', afterCreateUpdateInterface)
        this.after('CREATE', 'InterfaceComplexity', afterCreateUpdateInterfaceComplexity)
        this.after('UPDATE', 'InterfaceComplexity', afterCreateUpdateInterfaceComplexity)
        //BE-FR-11, BE-FR-15: DB unique-constraint violations become a readable 400
        this.on('error', mapUniqueConstraintError)
        return super.init();
    }

    }