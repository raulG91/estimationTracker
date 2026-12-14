using CatalogService from '../srv/catalog-service';

// Annotations shared by both apps (plan Phase 2). All UI texts are i18n keys,
// with the English texts in _i18n/i18n.properties (FE-NFR-2, FE-NFR-3).

// ---------------------------------------------------------------------------
// T012: labels for every element of every exposed entity (FE-NFR-2, FE-NFR-3, FE-NFR-5)
// Required fields (@mandatory) and length limits (String(n)) already reach the UI
// through the metadata (FE-FR-38, FE-EC-26), so they need no annotation here.
// ---------------------------------------------------------------------------

annotate CatalogService.Systems with {
    ID   @title: '{i18n>ID}';
    name @title: '{i18n>systemName}';
};

annotate CatalogService.Activities with {
    ID          @title: '{i18n>ID}';
    name        @title: '{i18n>activityName}';
    description @title: '{i18n>description}';
    phase       @title: '{i18n>phase}';
    phaseInfo   @title: '{i18n>phase}';
};

annotate CatalogService.Interfaces with {
    ID                 @title: '{i18n>ID}';
    name               @title: '{i18n>interfaceName}';
    description        @title: '{i18n>description}';
    integrationPattern @title: '{i18n>integrationPattern}';
    status             @title: '{i18n>status}';
    source             @title: '{i18n>sourceSystem}';
    destination        @title: '{i18n>destinationSystem}';
    middleware         @title: '{i18n>middlewareSystem}';
    complexities       @title: '{i18n>complexityLevels}';
    statusInfo         @title: '{i18n>status}';
    patternInfo        @title: '{i18n>integrationPattern}';
};

annotate CatalogService.InterfaceComplexity with {
    ID                @title: '{i18n>ID}';
    interface         @title: '{i18n>interface}';
    complexity        @title: '{i18n>complexityLevel}';
    assumptions       @title: '{i18n>assumptions}';
    totalEstimateDays @title: '{i18n>totalEstimateDays}';
    complexityOrder   @title: '{i18n>complexityOrder}';
    activityEstimates @title: '{i18n>activityEstimates}';
    complexityInfo    @title: '{i18n>complexityLevel}';
};

annotate CatalogService.ActivityEstimate with {
    ID                  @title: '{i18n>ID}';
    interfaceComplexity @title: '{i18n>complexityLevel}';
    activity            @title: '{i18n>activity}';
    estimateDays        @title: '{i18n>estimateDays}';
};

// Code lists: name and descr inherit their labels from sap.common.CodeList
annotate CatalogService.InterfaceStatuses   with { code @title: '{i18n>status}' };
annotate CatalogService.IntegrationPatterns with { code @title: '{i18n>integrationPattern}' };
annotate CatalogService.ComplexityLevels    with { code @title: '{i18n>complexityLevel}' };
annotate CatalogService.Phases              with { code @title: '{i18n>phase}' };

// ---------------------------------------------------------------------------
// T013: System references (FE-FR-14, FE-FR-20, FE-EC-27)
// Value help on Systems, so only existing Systems are offered (no create from here: FE-FR-36).
// The field shows the System name only. An empty or dangling reference shows as empty.
// ---------------------------------------------------------------------------

// The System key is a technical UUID: hide it and show the name instead (also in the value help)
annotate CatalogService.Systems with {
    ID @UI.Hidden @Common: { Text: name, TextArrangement: #TextOnly };
};

annotate CatalogService.Interfaces with {
    source @Common: {
        Text           : source.name,
        TextArrangement: #TextOnly,
        ValueList      : {
            Label         : '{i18n>systems}',
            CollectionPath: 'Systems',
            Parameters    : [
                { $Type: 'Common.ValueListParameterInOut', LocalDataProperty: source_ID, ValueListProperty: 'ID' },
                { $Type: 'Common.ValueListParameterDisplayOnly', ValueListProperty: 'name' }
            ]
        }
    };
    destination @Common: {
        Text           : destination.name,
        TextArrangement: #TextOnly,
        ValueList      : {
            Label         : '{i18n>systems}',
            CollectionPath: 'Systems',
            Parameters    : [
                { $Type: 'Common.ValueListParameterInOut', LocalDataProperty: destination_ID, ValueListProperty: 'ID' },
                { $Type: 'Common.ValueListParameterDisplayOnly', ValueListProperty: 'name' }
            ]
        }
    };
    middleware @Common: {
        Text           : middleware.name,
        TextArrangement: #TextOnly,
        ValueList      : {
            Label         : '{i18n>systems}',
            CollectionPath: 'Systems',
            Parameters    : [
                { $Type: 'Common.ValueListParameterInOut', LocalDataProperty: middleware_ID, ValueListProperty: 'ID' },
                { $Type: 'Common.ValueListParameterDisplayOnly', ValueListProperty: 'name' }
            ]
        }
    };
};

// ---------------------------------------------------------------------------
// T014: enum fields shown as code-list labels, edited with fixed-value dropdowns
// (FE-FR-8, FE-FR-22, FE-FR-30, FE-FR-41, FE-FR-42; BE-FR-38)
// ---------------------------------------------------------------------------

// In each code list, show the label instead of the code (used by the dropdowns)
annotate CatalogService.InterfaceStatuses   with { code @Common: { Text: name, TextArrangement: #TextOnly } };
annotate CatalogService.IntegrationPatterns with { code @Common: { Text: name, TextArrangement: #TextOnly } };
annotate CatalogService.ComplexityLevels    with { code @Common: { Text: name, TextArrangement: #TextOnly } };
annotate CatalogService.Phases              with { code @Common: { Text: name, TextArrangement: #TextOnly } };

annotate CatalogService.Interfaces with {
    status @Common: {
        Text                    : statusInfo.name,
        TextArrangement         : #TextOnly,
        ValueListWithFixedValues: true,
        ValueList               : {
            Label         : '{i18n>status}',
            CollectionPath: 'InterfaceStatuses',
            Parameters    : [
                { $Type: 'Common.ValueListParameterInOut', LocalDataProperty: status, ValueListProperty: 'code' }
            ]
        }
    };
    // Optional field: the dropdown can be left empty (FE-FR-41, FE-EC-20)
    integrationPattern @Common: {
        Text                    : patternInfo.name,
        TextArrangement         : #TextOnly,
        ValueListWithFixedValues: true,
        ValueList               : {
            Label         : '{i18n>integrationPattern}',
            CollectionPath: 'IntegrationPatterns',
            Parameters    : [
                { $Type: 'Common.ValueListParameterInOut', LocalDataProperty: integrationPattern, ValueListProperty: 'code' }
            ]
        }
    };
};

annotate CatalogService.InterfaceComplexity with {
    // Editable on new rows only: @Core.Immutable in db/schema.cds (FE-FR-21, FE-FR-22)
    complexity @Common: {
        Text                    : complexityInfo.name,
        TextArrangement         : #TextOnly,
        ValueListWithFixedValues: true,
        ValueList               : {
            Label         : '{i18n>complexityLevel}',
            CollectionPath: 'ComplexityLevels',
            Parameters    : [
                { $Type: 'Common.ValueListParameterInOut', LocalDataProperty: complexity, ValueListProperty: 'code' }
            ]
        }
    };
};

annotate CatalogService.Activities with {
    phase @Common: {
        Text                    : phaseInfo.name,
        TextArrangement         : #TextOnly,
        ValueListWithFixedValues: true,
        ValueList               : {
            Label         : '{i18n>phase}',
            CollectionPath: 'Phases',
            Parameters    : [
                { $Type: 'Common.ValueListParameterInOut', LocalDataProperty: phase, ValueListProperty: 'code' }
            ]
        }
    };
};

// ---------------------------------------------------------------------------
// T015: Activity reference on estimates (FE-FR-23)
// Value help on Activities (columns: name, phase); the field shows the Activity name only.
// ---------------------------------------------------------------------------

// The Activity key is a technical UUID: hide it and show the name instead (also in the value help)
annotate CatalogService.Activities with {
    ID @UI.Hidden @Common: { Text: name, TextArrangement: #TextOnly };
};

annotate CatalogService.ActivityEstimate with {
    activity @Common: {
        Text           : activity.name,
        TextArrangement: #TextOnly,
        ValueList      : {
            Label         : '{i18n>activities}',
            CollectionPath: 'Activities',
            Parameters    : [
                { $Type: 'Common.ValueListParameterInOut', LocalDataProperty: activity_ID, ValueListProperty: 'ID' },
                { $Type: 'Common.ValueListParameterDisplayOnly', ValueListProperty: 'name' },
                { $Type: 'Common.ValueListParameterDisplayOnly', ValueListProperty: 'phase' }
            ]
        }
    };
};
