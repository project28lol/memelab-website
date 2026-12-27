import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { Readable } from 'node:stream';
import express, { type Request as ExpressRequest, type Response as ExpressResponse } from 'express';
import { createLocalD1Database, createLocalDiskR2Bucket } from './server/local-adapter';
import { handleApiRequest } from './worker/index';
import type { WorkerEnv } from './worker/types';

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

async function toWebRequest(req: ExpressRequest): Promise<Request> {
  const protocol = (req.headers['x-forwarded-proto'] as string)?.split(',')[0]?.trim() || req.protocol || 'http';
  const host = (req.headers['x-forwarded-host'] as string)?.split(',')[0]?.trim() || req.headers.host || `localhost:${PORT}`;
  const fullUrl = `${protocol}://${host}${req.originalUrl}`;

  const headers = new Headers();
  for (const [key, value] of Object.entries(req.headers)) {
    if (value === undefined) continue;
    if (Array.isArray(value)) {
      for (const v of value) headers.append(key, v);
    } else {
      headers.set(key, value);
    }
  }

  const hasBody = req.method !== 'GET' && req.method !== 'HEAD';
  let body: BodyInit | undefined;
  if (hasBody) {
    const chunks: Buffer[] = [];
    for await (const chunk of req) {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    }
    const merged = Buffer.concat(chunks);
    body = merged;
    headers.set('content-length', String(merged.byteLength));
  }

  return new Request(fullUrl, {
    method: req.method,
    headers,
    body,
  });
}

async function sendWebResponse(webRes: Response, res: ExpressResponse): Promise<void> {
  res.status(webRes.status);
  webRes.headers.forEach((value, key) => {
    if (key.toLowerCase() === 'transfer-encoding') return;
    res.setHeader(key, value);
  });

  if (!webRes.body) {
    res.end();
    return;
  }

  const nodeStream = Readable.fromWeb(webRes.body as unknown as import('node:stream/web').ReadableStream);
  nodeStream.pipe(res);
}

async function startServer(): Promise<void> {
  const app = express();
  app.set('trust proxy', true);
  app.disable('x-powered-by');

  const localDataDir = path.resolve(process.cwd(), '.local-data');
  const dbPath = path.join(localDataDir, 'memelab.sqlite');
  const r2Path = path.join(localDataDir, 'r2');
  const schemaPath = path.resolve(process.cwd(), 'migrations/0001_initial.sql');

  const { db } = await createLocalD1Database(dbPath, schemaPath);
  const bucket = createLocalDiskR2Bucket(r2Path);

  const appletConfigPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
  let appletProjectId = '';
  if (fs.existsSync(appletConfigPath)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(appletConfigPath, 'utf8')) as {
        projectId?: string;
      };
      appletProjectId = parsed.projectId?.trim() || '';
    } catch {
      appletProjectId = '';
    }
  }

  const workerEnv: WorkerEnv = {
    DB: db,
    APK_BUCKET: bucket,
    OWNER_EMAIL: process.env.OWNER_EMAIL,
    FIREBASE_PROJECT_ID:
      process.env.FIREBASE_PROJECT_ID || process.env.VITE_FIREBASE_PROJECT_ID || appletProjectId,
    ALLOWED_ORIGINS: process.env.ALLOWED_ORIGINS,
    MAX_APK_SIZE_BYTES: process.env.MAX_APK_SIZE_BYTES,
    ENVIRONMENT: isProduction ? 'production' : 'development',
  };

  // Baseline security headers on all served responses
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=()');
    next();
  });

  // Mount the exact same Web Standard API router used in Cloudflare Pages Functions
  app.all('/api/*', async (req, res) => {
    try {
      const webReq = await toWebRequest(req);
      const webRes = await handleApiRequest(webReq, workerEnv);
      await sendWebResponse(webRes, res);
    } catch {
      res.status(500).json({ error: 'Internal server error.', code: 'INTERNAL_ERROR' });
    }
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== 'true',
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir, { index: false }));
    app.get('*', (_req, res) => {
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`MemeLab server running at http://0.0.0.0:${PORT} (${isProduction ? 'production' : 'development'})`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start MemeLab server:', err instanceof Error ? err.message : err);
  process.exit(1);
});
