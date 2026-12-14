const cds = require('@sap/cds');

const { GET, POST, PATCH, DELETE, defaults, expect } = cds.test('serve', 'all', '--in-memory');
// BE-FR-28: Interfaces, Systems and Activities are draft-enabled, so a plain POST creates a draft.
// These tests create saved (active) entries directly instead (CAP bypass_draft); drafts are tested in draft.test.js
const createActive = (entitySet, data) => POST(entitySet, { ...data, IsActiveEntity: true });

// Mocked users defined in package.json (BE-FR-26)
const maintainer = { username: 'maintainer', password: '' };
const viewer = { username: 'viewer', password: '' };

// Runs a request and returns the HTTP status, whether it succeeded or failed
async function statusOf(request) {
    try {
        const { status } = await request();
        return status;
    } catch (err) {
        if (!err.response) throw err;
        return err.response.status;
    }
}

// Expected labels per code list, in code order (BE-FR-38)
const codeLists = {
    InterfaceStatuses: ['Active', 'Inactive'],
    IntegrationPatterns: ['Core Hybrid', 'Side-by-Side'],
    ComplexityLevels: ['Complex', 'Medium', 'Simple'], // codes COMPLEX, MEDIUM, SIMPLE
    Phases: ['01 - Prepare', '02 - Explore', '03 - Realize', '04 - Deploy']
};

async function labelsOf(entitySet) {
    const { data } = await GET(`${entitySet}?$orderby=code`);
    return data.value.map(entry => entry.name);
}

describe('Code lists (BE-FR-38)', () => {
    beforeAll(() => { defaults.path = '/odata/v4/catalog/'; });
    afterEach(() => { defaults.auth = maintainer; });

    it('viewer reads the labels of every code list', async () => {
        defaults.auth = viewer;
        for (const [entitySet, labels] of Object.entries(codeLists)) {
            expect(await statusOf(() => GET(entitySet))).to.equal(200);
            expect(await labelsOf(entitySet)).to.deep.equal(labels);
        }
    });

    // @readonly is checked before @restrict, so a Maintainer also gets 405 (not 403)
    for (const [userName, user] of Object.entries({ viewer, maintainer })) {
        it(`rejects create, update and delete with 405 for ${userName}`, async () => {
            defaults.auth = user;
            for (const entitySet of Object.keys(codeLists)) {
                const { data } = await GET(`${entitySet}?$orderby=code&$top=1`);
                const firstCode = data.value[0].code;
                expect(await statusOf(() => POST(entitySet, { code: 'X', name: 'X' }))).to.equal(405);
                expect(await statusOf(() => PATCH(`${entitySet}('${firstCode}')`, { name: 'Renamed' }))).to.equal(405);
                expect(await statusOf(() => DELETE(`${entitySet}('${firstCode}')`))).to.equal(405);
            }
        });
    }

    it('leaves the code lists unchanged after the rejected writes', async () => {
        for (const [entitySet, labels] of Object.entries(codeLists)) {
            expect(await labelsOf(entitySet)).to.deep.equal(labels);
        }
    });

    // Each code list and the enum field it labels: the codes must be exactly the enum values (BE-FR-38, BE-FR-29)
    const enumFields = {
        InterfaceStatuses: ['my.estimationTracker.Interface', 'status'],
        IntegrationPatterns: ['my.estimationTracker.Interface', 'integrationPattern'],
        ComplexityLevels: ['my.estimationTracker.InterfaceComplexity', 'complexity'],
        Phases: ['my.estimationTracker.Activity', 'phase']
    };

    it('has exactly the enum values as codes in every code list', async () => {
        for (const [entitySet, [entityName, fieldName]] of Object.entries(enumFields)) {
            const enumDef = cds.model.definitions[entityName].elements[fieldName].enum;
            // An enum entry without an explicit value uses its name as the value
            const enumValues = Object.entries(enumDef).map(([name, entry]) => entry.val ?? name).sort();
            const { data } = await GET(`${entitySet}?$orderby=code`);
            const codes = data.value.map(entry => entry.code);
            expect(codes, entitySet).to.deep.equal(enumValues);
        }
    });

    describe('status validation still uses the enum (BE-FR-29)', () => {
        let sourceID, destinationID, interfaceID;

        beforeAll(async () => {
            defaults.auth = maintainer;
            const { data: source } = await createActive('Systems', { "name": "Code list test source" });
            const { data: destination } = await createActive('Systems', { "name": "Code list test destination" });
            sourceID = source.ID;
            destinationID = destination.ID;
            const { data: newInterface } = await createActive('Interfaces', {
                "name": "Code list test interface",
                "integrationPattern": "CORE_HYBRID",
                "source_ID": sourceID,
                "destination_ID": destinationID
            });
            interfaceID = newInterface.ID;
        });

        it('rejects a status that is not in the enum on create', async () => {
            expect(await statusOf(() => createActive('Interfaces', {
                "name": "Code list invalid status",
                "status": "ARCHIVED",
                "source_ID": sourceID,
                "destination_ID": destinationID
            }))).to.equal(400);
        });

        it('rejects a status that is not in the enum on update', async () => {
            expect(await statusOf(() => PATCH(`Interfaces(${interfaceID})`, { "status": "ARCHIVED" }))).to.equal(400);
            const { data } = await GET(`Interfaces(${interfaceID})`);
            expect(data.status).to.equal('ACTIVE');
        });

        it('still accepts every code of the status code list', async () => {
            const { data } = await GET('InterfaceStatuses');
            for (const { code } of data.value) {
                expect(await statusOf(() => PATCH(`Interfaces(${interfaceID})`, { "status": code }))).to.equal(200);
            }
        });
    });
});
