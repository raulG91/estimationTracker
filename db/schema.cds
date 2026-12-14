using { cuid, managed, sap.common.CodeList } from '@sap/cds/common';

namespace my.estimationTracker;


entity System: cuid {
    name:  String(100) @mandatory;
}

entity  Activity: cuid {
    name:  String(100) @mandatory;
    description: String(500);
    // BE-FR-3, BE-FR-35: SAP Activate phase. The code prefix gives the sort order (L1)
    @mandatory @assert.range
    phase: String enum { PREPARE = '01_PREPARE'; EXPLORE = '02_EXPLORE'; REALIZE = '03_REALIZE'; DEPLOY = '04_DEPLOY' };
    phaseInfo: Association to Phases on phaseInfo.code = phase;
}
entity Interface:  cuid {
    name: String(200) @mandatory;
    description: String(1000);
    // BE-FR-29: @assert.range makes CAP reject values outside the enum (400)
    @assert.range
    integrationPattern: String enum {CORE_HYBRID; SIDE_BY_SIDE};
    // BE-FR-30: status can be omitted on create (defaults to ACTIVE) but never set to empty
    // (`not null` instead of @mandatory, because @mandatory rejects a POST without status before the default applies)
    @assert.range
    status: String enum {ACTIVE; INACTIVE} not null default 'ACTIVE';
    source: Association to System @mandatory @assert.target;
    destination: Association to System @mandatory @assert.target;
    middleware: Association to System @assert.target; 
    complexities: Composition of many InterfaceComplexity on complexities.interface = $self;
    //add unmanaged association to InterfaceStatuses CodeList
    statusInfo: Association to InterfaceStatuses on statusInfo.code = status;
    patternInfo: Association to IntegrationPatterns on patternInfo.code = integrationPattern;
    

}

entity InterfaceComplexity: cuid {
    interface: Association to Interface @mandatory ;
    // BE-FR-29 valid values; BE-FR-32 set on create only (CAP ignores changes on update)
    @mandatory @assert.range @Core.Immutable
    complexity: String enum {SIMPLE; MEDIUM; COMPLEX};
    assumptions: String(1000);
    // BE-FR-17 (M2): wide enough for any realistic sum of Decimal(5,2) estimates
    totalEstimateDays: Decimal(9,2) default 0 @readonly;
    // BE-FR-31: calculated on read (not stored, not writable) so levels can be sorted Simple, Medium, Complex
    complexityOrder: Integer = case complexity
        when 'SIMPLE'  then 1
        when 'MEDIUM'  then 2
        when 'COMPLEX' then 3
    end;
    activityEstimates: Composition of many ActivityEstimate on activityEstimates.interfaceComplexity = $self;
    complexityInfo: Association to ComplexityLevels on complexityInfo.code = complexity;

}
entity ActivityEstimate : cuid {
  interfaceComplexity : Association to InterfaceComplexity;
  activity             : Association to Activity @mandatory @assert.target;
  estimateDays          : Decimal(5,2) @mandatory
                            @assert.range: [0.01, 999.99];
}

entity InterfaceStatuses: CodeList {
    key code: String(20);

}

entity IntegrationPatterns: CodeList {
    key code: String(20);
}
entity ComplexityLevels: CodeList {
    key code: String(20);
}

entity Phases: CodeList {
    key code: String(20);
}

// BE-FR-11, BE-FR-15: DB safety net for duplicates in one save (parallel requests) and concurrent saves
annotate ActivityEstimate with @assert.unique.activity: [interfaceComplexity,activity];
annotate InterfaceComplexity with @assert.unique.complexity: [interface, complexity];
// BE-FR-1, BE-FR-3, BE-FR-33: DB safety net for names (exact match only; the handler also ignores case and spaces)
annotate System with @assert.unique.name: [name];
annotate Activity with @assert.unique.name: [name];