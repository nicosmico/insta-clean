import {
  AngularNodeAppEngine,
  createNodeRequestHandler,
  isMainModule,
  writeResponseToNodeResponse,
} from '@angular/ssr/node';
import express from 'express';
import { join } from 'node:path';

const browserDistFolder = join(import.meta.dirname, '../browser');

const app = express();
const angularApp = new AngularNodeAppEngine();

import { existsSync, readFileSync } from 'node:fs';

const getPath = (relPath: string) => {
  // Probar process.cwd() (si se corre desde la raíz del workspace)
  let p = join(process.cwd(), relPath);
  if (existsSync(p)) return p;
  // Probar process.cwd() + .. (si se corre desde dashboard-app)
  p = join(process.cwd(), '..', relPath);
  if (existsSync(p)) return p;
  // Fallback relativo a import.meta.dirname
  return join(import.meta.dirname, '../../..', relPath);
};

const followersPath = getPath('data/1/insta-followers.json');
const followingPath = getPath('data/1/insta-following.json');
const sigoNoMeSiguenPath = getPath('data/2/sigo-no-me-siguen.json');
const meSiguenNoSigoPath = getPath('data/2/me-siguen-no-sigo.json');
const mutuosPath = getPath('data/2/mutuos.json');
const clasificadoPath = getPath('data/2/sigo-no-me-siguen-clasificado.json');

function serveJSONFile(filePath: string, res: express.Response): void {
  if (!existsSync(filePath)) {
    res.status(404).json({ error: `Archivo no encontrado: ${filePath}` });
    return;
  }
  try {
    const data = readFileSync(filePath, 'utf8');
    res.json(JSON.parse(data));
  } catch (e: any) {
    res.status(500).json({ error: 'Error parseando JSON: ' + e.message });
  }
}

// API Endpoints
app.get('/api/followers', (req, res) => serveJSONFile(followersPath, res));
app.get('/api/following', (req, res) => serveJSONFile(followingPath, res));
app.get('/api/sigo-no-me-siguen', (req, res) => serveJSONFile(sigoNoMeSiguenPath, res));
app.get('/api/me-siguen-no-sigo', (req, res) => serveJSONFile(meSiguenNoSigoPath, res));
app.get('/api/mutuos', (req, res) => serveJSONFile(mutuosPath, res));
app.get('/api/clasificado', (req, res) => serveJSONFile(clasificadoPath, res));

// Proxy para servir imágenes evadiendo CORS e impedimentos de hotlinking
app.get('/api/image-proxy', async (req, res): Promise<void> => {
  const imageUrl = req.query['url'] as string;
  if (!imageUrl) {
    res.status(400).json({ error: 'Falta el parámetro url' });
    return;
  }
  try {
    const response = await fetch(imageUrl, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
      }
    });
    if (!response.ok) {
      res.status(response.status).json({ error: 'Error al obtener la imagen de Instagram' });
      return;
    }
    const contentType = response.headers.get('content-type');
    if (contentType) {
      res.setHeader('Content-Type', contentType);
    }
    const arrayBuffer = await response.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    res.send(buffer);
  } catch (e: any) {
    console.error('Error en el proxy de imágenes:', e.message);
    res.status(500).json({ error: 'Error interno en el proxy de imágenes' });
  }
});

/**
 * Serve static files from /browser
 */
app.use(
  express.static(browserDistFolder, {
    maxAge: '1y',
    index: false,
    redirect: false,
  }),
);

/**
 * Handle all other requests by rendering the Angular application.
 */
app.use((req, res, next) => {
  angularApp
    .handle(req)
    .then((response) =>
      response ? writeResponseToNodeResponse(response, res) : next(),
    )
    .catch(next);
});

/**
 * Start the server if this module is the main entry point, or it is ran via PM2.
 * The server listens on the port defined by the `PORT` environment variable, or defaults to 4000.
 */
if (isMainModule(import.meta.url) || process.env['pm_id']) {
  const port = process.env['PORT'] || 4000;
  app.listen(port, (error) => {
    if (error) {
      throw error;
    }

    console.log(`Node Express server listening on http://localhost:${port}`);
  });
}

/**
 * Request handler used by the Angular CLI (for dev-server and during build) or Firebase Cloud Functions.
 */
export const reqHandler = createNodeRequestHandler(app);
