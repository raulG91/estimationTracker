// T043: start-up module of the launchpad sandbox (launchpage.html, data-sap-ui-on-init).
// UI5 runs it after the sandbox boot task has initialised sap/ushell/Container.
// createRenderer is deprecated since UI5 1.120 without a public successor for sandboxes;
// it still works in 1.154 (deprecation warning in the console).
sap.ui.define(["sap/ushell/Container"], (Container) => {
    "use strict";

    Container.createRenderer("fiori2", true).then((renderer) => {
        renderer.placeAt("content");
    });
});
