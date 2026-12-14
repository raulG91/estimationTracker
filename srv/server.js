const cds = require('@sap/cds')

// Work Zone needs a relative OData URI in the apps' manifest.json ("odata/v4/catalog/").
// Locally the apps are served under /<app>/webapp/, so the browser calls
// /<app>/webapp/odata/v4/catalog/... -> map it to /odata/v4/catalog/...
// Not active in production: there the Work Zone route in xs-app.json does this job.
if (process.env.NODE_ENV !== 'production') {
    cds.on('bootstrap', (app) => app.use((req, _res, next) => {
        req.url = req.url.replace(/^\/[^/]+\/webapp\/odata\//, '/odata/')
        next()
    }))
}

module.exports = cds.server
