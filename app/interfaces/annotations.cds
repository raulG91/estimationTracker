using CatalogService as service from '../../srv/catalog-service';
using from '../common';

// Interface Catalog app (FE-FR-1): UI annotations for Interfaces, their levels and estimates
// - List Report columns and header (T016), selection fields (T028)
// - Object Page field group and facets (T017), levels table (T018)
// - level sub-object page (T019), estimates sort (T035)

// ---------------------------------------------------------------------------
// T016: Interface List Report columns and Object Page header (FE-FR-4, FE-FR-5)
// No column for integration pattern or description (FE-FR-5, FE-EC-20).
// Source, destination, middleware and status show as texts (common.cds, T013/T014).
// ---------------------------------------------------------------------------

annotate service.Interfaces with @UI: {
    HeaderInfo: {
        TypeName      : '{i18n>interface}',
        TypeNamePlural: '{i18n>interfaces}',
        Title         : { Value: name },
        Description   : { Value: description }
    },
    LineItem: [
        { Value: name },
        { Value: source_ID },
        { Value: destination_ID },
        { Value: middleware_ID },
        { Value: status }
    ]
};

// ---------------------------------------------------------------------------
// T017: Interface Object Page, "General" section (FE-FR-10, FE-FR-14, FE-EC-20)
// An empty middleware or pattern shows as an empty field.
// `name` is in the field group too: the header is not editable
// (manifest: editableHeaderContent false), so this is where name is entered and changed.
// ---------------------------------------------------------------------------

annotate service.Interfaces with @UI: {
    FieldGroup #General: {
        Data: [
            { Value: name },
            { Value: integrationPattern },
            { Value: status },
            { Value: source_ID },
            { Value: destination_ID },
            { Value: middleware_ID },
            { Value: description }
        ]
    },
    Facets: [
        {
            $Type : 'UI.ReferenceFacet',
            ID    : 'General',
            Label : '{i18n>general}',
            Target: '@UI.FieldGroup#General'
        },
        // T018: levels table, sorted Simple → Medium → Complex by the PresentationVariant below
        {
            $Type : 'UI.ReferenceFacet',
            ID    : 'ComplexityLevels',
            Label : '{i18n>complexityLevels}',
            Target: 'complexities/@UI.PresentationVariant'
        }
    ]
};

// ---------------------------------------------------------------------------
// T018: levels table on the Interface Object Page (FE-FR-11, FE-FR-25, FE-EC-1)
// totalEstimateDays is @readonly in the schema, so it is never editable (FE-FR-25).
// complexityOrder is calculated by the backend (BE-FR-31) and only used for sorting.
// ---------------------------------------------------------------------------

annotate service.InterfaceComplexity with @UI: {
    LineItem: [
        { Value: complexity, ![@UI.Importance]: #High },
        { Value: assumptions },
        { Value: totalEstimateDays, ![@UI.Importance]: #High }
    ],
    PresentationVariant: {
        SortOrder     : [ { Property: complexityOrder, Descending: false } ],
        Visualizations: [ '@UI.LineItem' ]
    }
};

// ---------------------------------------------------------------------------
// T019: level sub-object page (FE-FR-12, FE-FR-25)
// Route Interfaces/complexities in webapp/manifest.json.
// The title is the level text (Simple / Medium / Complex), via @Common.Text on complexity.
// ---------------------------------------------------------------------------

annotate service.InterfaceComplexity with @UI: {
    HeaderInfo: {
        TypeName      : '{i18n>complexityLevel}',
        TypeNamePlural: '{i18n>complexityLevels}',
        Title         : { Value: complexity }
    },
    FieldGroup #General: {
        Data: [
            { Value: complexity },
            { Value: assumptions },
            { Value: totalEstimateDays }
        ]
    },
    Facets: [
        {
            $Type : 'UI.ReferenceFacet',
            ID    : 'General',
            Label : '{i18n>general}',
            Target: '@UI.FieldGroup#General'
        },
        // T035: estimates table, sorted by the PresentationVariant below
        {
            $Type : 'UI.ReferenceFacet',
            ID    : 'ActivityEstimates',
            Label : '{i18n>activityEstimates}',
            Target: 'activityEstimates/@UI.PresentationVariant'
        }
    ]
};

// ---------------------------------------------------------------------------
// T019, T035: estimates table on the level page (FE-FR-12, FE-FR-13)
// Columns: activity (name), its phase, man-days. The phase shows as its label
// ("01 - Prepare" …) through @Common.Text on Activities.phase (common.cds, T014).
// Sorted by phase, then Activity name (BE-FR-35): the phase codes sort in phase order.
// The sort works on saved and on draft rows (scratchpad probe, 2026-11-13).
// ---------------------------------------------------------------------------
annotate service.ActivityEstimate with @UI: {
    LineItem: [
        { Value: activity_ID, ![@UI.Importance]: #High },
        { Value: activity.phase, Label: '{i18n>phase}' },
        { Value: estimateDays, ![@UI.Importance]: #High }
    ],
    PresentationVariant: {
        SortOrder     : [
            { Property: activity.phase, Descending: false },
            { Property: activity.name,  Descending: false }
        ],
        Visualizations: [ '@UI.LineItem' ]
    }
};
