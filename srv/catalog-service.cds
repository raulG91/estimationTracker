using { my.estimationTracker as db } from '../db/schema';

// BE-FR-21, BE-FR-25: every request needs the Viewer or Maintainer role
// (no role → 403, not authenticated → 401)
service CatalogService @(requires: ['Viewer', 'Maintainer']) {
    @odata.draft.enabled
    entity Systems as projection on db.System;
    @odata.draft.enabled
    entity Activities as projection on db.Activity;
    @odata.draft.enabled
    entity Interfaces as projection on db.Interface;
    @readonly
    entity InterfaceStatuses as projection on db.InterfaceStatuses;
    @readonly
    entity IntegrationPatterns as projection on db.IntegrationPatterns;
    @readonly
    entity ComplexityLevels as projection on db.ComplexityLevels;
    @readonly
    entity Phases as projection on db.Phases;

}

// BE-FR-22, BE-FR-23, BE-FR-24: Viewer reads only, Maintainer can do everything.
// The auto-exposed composition children are annotated explicitly so that
// writes through navigation paths (Interfaces(ID)/complexities/...) are covered.
annotate CatalogService.Systems with @(restrict: [
    { grant: 'READ', to: 'Viewer' },
    { grant: '*',    to: 'Maintainer' }
]);
annotate CatalogService.Activities with @(restrict: [
    { grant: 'READ', to: 'Viewer' },
    { grant: '*',    to: 'Maintainer' }
]);
annotate CatalogService.Interfaces with @(restrict: [
    { grant: 'READ', to: 'Viewer' },
    { grant: '*',    to: 'Maintainer' }
]);
// BE-FR-36: $search matches any part of the name, ignoring case (CAP built-in)
annotate CatalogService.Interfaces with @cds.search: { name };
annotate CatalogService.InterfaceComplexity with @(restrict: [
    { grant: 'READ', to: 'Viewer' },
    { grant: '*',    to: 'Maintainer' }
]);
annotate CatalogService.ActivityEstimate with @(restrict: [
    { grant: 'READ', to: 'Viewer' },
    { grant: '*',    to: 'Maintainer' }
]);
