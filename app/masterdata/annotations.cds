using CatalogService as service from '../../srv/catalog-service';
using from '../common';

// Master Data app (FE-FR-1): UI annotations for Systems and Activities
// - multi-view List Report variants (T039)
// - Systems columns, header and field group (T040)
// - Activities columns, sort and Object Page (T041)

// ---------------------------------------------------------------------------
// T039: one tab per entity set in the List Report (FE-FR-1, FE-FR-33, FE-FR-34)
// manifest.json "views.paths" points each tab to the qualified variant below.
// - Text: the tab title.
// - SelectionVariant: empty, so each tab shows every record (no filters).
// - PresentationVariant: the table to show (@UI.LineItem) and its sort order.
// The filter bar is shared by both tabs, so there are no @UI.SelectionFields:
// only the search field is shown (plan Phase 6).
// ---------------------------------------------------------------------------

annotate service.Systems with @UI: {
    SelectionPresentationVariant #Systems: {
        Text               : '{i18n>systems}',
        SelectionVariant   : { SelectOptions: [] },
        PresentationVariant: { Visualizations: [ '@UI.LineItem' ] }
    }
};

// FE-FR-34: sorted by phase. The phase codes sort in phase order (BE-FR-35).
// The order within a phase is not specified (FE-FR-34), so there is no second sort key.
annotate service.Activities with @UI: {
    SelectionPresentationVariant #Activities: {
        Text               : '{i18n>activities}',
        SelectionVariant   : { SelectOptions: [] },
        PresentationVariant: {
            SortOrder     : [ { Property: phase, Descending: false } ],
            Visualizations: [ '@UI.LineItem' ]
        }
    }
};

// ---------------------------------------------------------------------------
// T040: Systems tab and Object Page (FE-FR-33)
// ---------------------------------------------------------------------------

annotate service.Systems with @UI: {
    HeaderInfo: {
        TypeName      : '{i18n>system}',
        TypeNamePlural: '{i18n>systems}',
        Title         : { Value: name }
    },
    LineItem: [
        { Value: name }
    ],
    // The header is not editable (manifest: editableHeaderContent false),
    // so name is entered and changed in this field group.
    FieldGroup #General: {
        Data: [
            { Value: name }
        ]
    },
    Facets: [
        {
            $Type : 'UI.ReferenceFacet',
            ID    : 'General',
            Label : '{i18n>general}',
            Target: '@UI.FieldGroup#General'
        }
    ]
};

// ---------------------------------------------------------------------------
// T041: Activities tab and Object Page (FE-FR-34, FE-FR-42)
// The phase shows as its label ("01 - Prepare" …) and is edited with a
// fixed-values dropdown: @Common.Text and @Common.ValueListWithFixedValues on
// Activities.phase (common.cds, T014).
// ---------------------------------------------------------------------------

annotate service.Activities with @UI: {
    HeaderInfo: {
        TypeName      : '{i18n>activity}',
        TypeNamePlural: '{i18n>activities}',
        Title         : { Value: name }
    },
    LineItem: [
        { Value: name },
        { Value: description },
        { Value: phase }
    ],
    FieldGroup #General: {
        Data: [
            { Value: name },
            { Value: description },
            { Value: phase }
        ]
    },
    Facets: [
        {
            $Type : 'UI.ReferenceFacet',
            ID    : 'General',
            Label : '{i18n>general}',
            Target: '@UI.FieldGroup#General'
        }
    ]
};
