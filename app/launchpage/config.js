// T043: launchpad sandbox configuration (FE-FR-1). Loaded before sandbox.js, which reads it.
// Each entry under "applications" becomes a tile. The key is the intent
// (#SemanticObject-action) the tile navigates to; "url" is relative to launchpage.html.
// Title and description repeat the apps' i18n texts (appTitle, appDescription):
// the sandbox takes plain strings here.
window["sap-ushell-config"] = {
    defaultRenderer: "fiori2",
    applications: {
        "Interfaces-manage": {
            title: "Interface Catalog",
            description: "Browse and maintain integration interfaces and their estimates",
            additionalInformation: "SAPUI5.Component=estimationtracker.interfaces",
            applicationType: "URL",
            url: "./interfaces/webapp",
            navigationMode: "embedded"
        },
        "MasterData-manage": {
            title: "Master Data",
            description: "Maintain the Systems and Activities used in interface estimates",
            additionalInformation: "SAPUI5.Component=estimationtracker.masterdata",
            applicationType: "URL",
            url: "./masterdata/webapp",
            navigationMode: "embedded"
        }
    }
};
