import express, { type Express, type NextFunction, type Request, type Response } from 'express';
import helmet from 'helmet';
import { loadFraudData, type LoadedData } from './dataLoader.ts';
import { createCheckRouter } from './routes/check.ts';
import { ResponseCache } from './services/cache.ts';
import type { AnalyzeOptions } from './services/gemini.ts';

export interface CreateAppOptions {
  readonly data?: LoadedData;
  readonly cache?: ResponseCache;
  readonly analyzeOptions?: AnalyzeOptions;
  readonly rateLimitMax?: number;
}

/**
 * Enforces strict same-origin CORS policy on /api routes without allowing wildcard origins.
 */
function sameOriginCorsMiddleware(req: Request, res: Response, next: NextFunction): void {
  const origin = req.headers.origin;
  if (!origin) {
    next();
    return;
  }

  try {
    const parsedOrigin = new URL(origin);
    const forwardedHost = req.headers['x-forwarded-host'];
    const rawHost = Array.isArray(forwardedHost)
      ? forwardedHost[0]
      : forwardedHost ?? req.headers.host;

    const allowedHosts = new Set<string>();
    if (rawHost) {
      allowedHosts.add(rawHost.toLowerCase());
    }
    if (process.env.APP_URL) {
      try {
        allowedHosts.add(new URL(process.env.APP_URL).host.toLowerCase());
      } catch {
        // Ignore malformed APP_URL env values.
      }
    }

    if (allowedHosts.has(parsedOrigin.host.toLowerCase())) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
      if (req.method === 'OPTIONS') {
        res.status(204).end();
        return;
      }
      next();
      return;
    }

    res.status(403).json({ error: 'Cross-origin requests are not allowed.' });
  } catch {
    res.status(403).json({ error: 'Invalid Origin header.' });
  }
}

export function createApp(options: CreateAppOptions = {}): Express {
  const app = express();
  const data = options.data ?? loadFraudData();

  // Trust Cloud Run / reverse-proxy headers so per-IP rate limiting works accurately.
  app.set('trust proxy', 1);

  // Security headers via helmet. frameguard and CSP are tuned so the app works
  // cleanly inside hosted preview frames while keeping nosniff, referrer-policy, etc.
  app.use(
    helmet({
      frameguard: false,
      contentSecurityPolicy: false,
      crossOriginEmbedderPolicy: false,
    }),
  );

  // Bound request body size strictly to prevent large-payload DoS.
  app.use(express.json({ limit: '16kb' }));

  app.use('/api', sameOriginCorsMiddleware);
  app.use(
    '/api',
    createCheckRouter({
      data,
      cache: options.cache,
      analyzeOptions: options.analyzeOptions,
      rateLimitMax: options.rateLimitMax,
    }),
  );

  // Handle malformed JSON bodies cleanly without leaking stack traces.
  app.use((err: unknown, _req: Request, res: Response, next: NextFunction) => {
    if (err && typeof err === 'object' && 'type' in err && (err as { type?: string }).type === 'entity.parse.failed') {
      res.status(400).json({ error: 'Invalid JSON request body.' });
      return;
    }
    if (err && typeof err === 'object' && 'type' in err && (err as { type?: string }).type === 'entity.too.large') {
      res.status(413).json({ error: 'Request payload is too large.' });
      return;
    }
    next(err);
  });

  return app;
}
