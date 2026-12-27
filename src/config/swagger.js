const fs = require('fs');
const path = require('path');
const yaml = require('js-yaml');
const swaggerUi = require('swagger-ui-express');

const openApiPath = path.resolve(__dirname, '../../docs/openapi.yaml');
const swaggerDocument = yaml.load(fs.readFileSync(openApiPath, 'utf8'));

// Gunakan CDN agar aset CSS/JS Swagger UI selalu tampil sempurna di Vercel Serverless.
const SWAGGER_CDN_VERSION = '5.17.14';
const swaggerOptions = {
  customCssUrl: `https://cdnjs.cloudflare.com/ajax/libs/swagger-ui/${SWAGGER_CDN_VERSION}/swagger-ui.min.css`,
  customJs: [
    `https://cdnjs.cloudflare.com/ajax/libs/swagger-ui/${SWAGGER_CDN_VERSION}/swagger-ui-bundle.min.js`,
    `https://cdnjs.cloudflare.com/ajax/libs/swagger-ui/${SWAGGER_CDN_VERSION}/swagger-ui-standalone-preset.min.js`,
  ],
  customSiteTitle: 'Adoublee API Docs (Swagger)',
  swaggerOptions: {
    persistAuthorization: true,
  },
};

function setupSwagger(app) {
  // Spesifikasi mentah OpenAPI JSON (mudah diimport ke Postman / tools lain).
  app.get('/api-docs.json', (req, res) => {
    res.setHeader('Content-Type', 'application/json');
    res.status(200).send(swaggerDocument);
  });

  app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerDocument, swaggerOptions));
}

module.exports = { setupSwagger, swaggerDocument };
