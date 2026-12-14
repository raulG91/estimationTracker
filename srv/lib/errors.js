// BE-FR-11, BE-FR-15: requests of one save ($batch change set) run in parallel, so the
// handler checks cannot see each other and the DB unique constraint is the last
// guard. SQLite reports it as SQLITE_CONSTRAINT_UNIQUE, which CAP does not map to
// 400, so turn it into the same readable 400 that the handlers return.
// The node:sqlite driver only reports the generic code ERR_SQLITE_ERROR, so the
// violation is recognised from the message ("UNIQUE constraint failed: ...").
// When deploying to HANA, add its unique-violation code here as well.
const UNIQUE_CODES = ['SQLITE_CONSTRAINT_UNIQUE', 'UNIQUE_CONSTRAINT_VIOLATION'];
const isUniqueViolation = (err) => UNIQUE_CODES.includes(err.code) || /UNIQUE constraint failed/.test(err.message ?? '');

const MESSAGES_BY_TABLE = {
    InterfaceComplexity: 'An InterfaceComplexity with the same complexity level already exists',
    ActivityEstimate: 'Activity already exist for InterfaceComplexity',
    // BE-FR-33 (the trailing dot in the match keeps "_Activity." apart from "_ActivityEstimate.")
    System: 'System with this name already exists',
    Activity: 'Activity with this name already exists'
};

function mapUniqueConstraintError(err) {

    if (!isUniqueViolation(err)) {
        return;
    }
    err.status = 400;
    err.code = 'UNIQUE_CONSTRAINT_VIOLATION';
    // The SQLite message names the table, e.g. "UNIQUE constraint failed: my_estimationTracker_InterfaceComplexity.complexity"
    const table = Object.keys(MESSAGES_BY_TABLE).find((name) => err.message?.includes(`_${name}.`));
    err.message = table ? MESSAGES_BY_TABLE[table] : 'An entry with the same values already exists';
}

module.exports = { mapUniqueConstraintError };
