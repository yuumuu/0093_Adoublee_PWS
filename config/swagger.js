const fs = require('fs');
const path = require('path');
const yaml = require('js-yaml');
const swaggerUi = require('swagger-ui-express');
const env = require('./env');

const openApiPath = path.resolve(__dirname, '../docs/openapi.yaml');
const swaggerDocument = yaml.load(fs.readFileSync(openApiPath, 'utf8'));

// Di Vercel Serverless, serve satu bundle CDN swagger-ui-dist agar aset CSS/JS tidak 404
// sekaligus tidak menduplikasi bundle lokal (mencegah konflik Immutable.js).
const SWAGGER_CDN_BASE = 'https://cdnjs.cloudflare.com/ajax/libs/swagger-ui/5.17.14';

function buildVercelSwaggerHtml() {
  return `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Adoublee API Docs (Swagger)</title>
  <link rel="stylesheet" href="${SWAGGER_CDN_BASE}/swagger-ui.min.css" />
  <style>
    html { box-sizing: border-box; overflow-y: scroll; }
    *, *:before, *:after { box-sizing: inherit; }
    body { margin: 0; background: #fafafa; }
    .swagger-ui .topbar .download-url-wrapper { display: none; }
  </style>
</head>
<body>
  <div id="swagger-ui"></div>
  <script src="${SWAGGER_CDN_BASE}/swagger-ui-bundle.min.js"></script>
  <script src="${SWAGGER_CDN_BASE}/swagger-ui-standalone-preset.min.js"></script>
  <script src="/swagger-init.js"></script>
  <script src="/swagger-auto-auth.js"></script>
</body>
</html>`;
}

// Di lokal, pakai aset bawaan swagger-ui-express (offline-ready, 0 duplikasi bundle).
const localSwaggerOptions = {
  customJs: ['/swagger-auto-auth.js'],
  customSiteTitle: 'Adoublee API Docs (Swagger)',
  swaggerOptions: {
    persistAuthorization: true,
  },
};

function setupSwagger(app) {
  app.get('/api-docs.json', (req, res) => {
    res.setHeader('Content-Type', 'application/json');
    res.status(200).send(swaggerDocument);
  });

  if (env.isVercel) {
    app.get('/swagger-init.js', (req, res) => {
      res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
      res.status(200).send(`window.addEventListener('load', function () {
  window.ui = SwaggerUIBundle({
    url: '/api-docs.json',
    dom_id: '#swagger-ui',
    deepLinking: true,
    persistAuthorization: true,
    presets: [SwaggerUIBundle.presets.apis, SwaggerUIStandalonePreset],
    plugins: [SwaggerUIBundle.plugins.DownloadUrl],
    layout: 'StandaloneLayout'
  });
});`);
    });

    app.get(['/api-docs', '/api-docs/'], (req, res) => {
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.status(200).send(buildVercelSwaggerHtml());
    });
    return;
  }

  app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerDocument, localSwaggerOptions));
}

module.exports = { setupSwagger, swaggerDocument };
