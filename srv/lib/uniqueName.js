// BE-FR-1, BE-FR-3, BE-FR-33: names of Systems and Activities are unique, ignoring case and
// leading/trailing spaces. The name is stored trimmed. A name of only spaces is
// rejected earlier by CAP (@mandatory), and a PATCH without a name skips the check.
function rejectDuplicateName(entityName, label) {

    return async function (req) {
        if (typeof req.data.name !== 'string') {
            return;
        }
        req.data.name = req.data.name.trim();
        const name = req.data.name;
        const ownID = req.params[0]?.ID;
        const query = SELECT.one.from(entityName).where`tolower(name) = tolower(${name})`;
        if (ownID) {
            query.where`ID != ${ownID}`;
        }
        if (await query) {
            return req.error(400, `${label} with this name already exists`);
        }
    }
}

module.exports = { rejectDuplicateName };
