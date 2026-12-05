import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import type { LoadedData } from '../dataLoader.ts';
import { ResponseCache } from '../services/cache.ts';
import { analyzeTranscript, type AnalyzeOptions } from '../services/gemini.ts';
import { validateCheckInput } from '../services/validation.ts';

export interface CheckRouterOptions {
  readonly data: LoadedData;
  readonly cache?: ResponseCache;
  readonly analyzeOptions?: AnalyzeOptions;
  readonly rateLimitMax?: number;
}

/**
 * Mounts /api/health, /api/rules, and /api/check with rate limiting,
 * input validation, 5-minute response caching, and zero transcript persistence.
 */
export function createCheckRouter(options: CheckRouterOptions): Router {
  const router = Router();
  const cache = options.cache ?? new ResponseCache();

  const checkRateLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: options.rateLimitMax ?? 20,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: {
      error: 'Too many checks in one minute. Please wait a few seconds and try again.',
    },
  });

  router.get('/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  router.get('/rules', (_req, res) => {
    res.json({
      rules: options.data.rules,
      playbook: options.data.playbook,
    });
  });

  router.post('/check', checkRateLimiter, async (req, res) => {
    const validation = validateCheckInput(req.body);
    if (!validation.ok) {
      res.status(400).json({ error: validation.error });
      return;
    }

    const cached = cache.get(validation.text);
    if (cached) {
      res.json(cached);
      return;
    }

    const result = await analyzeTranscript(validation.text, options.data, options.analyzeOptions);
    cache.set(validation.text, result);
    res.json(result);
  });

  return router;
}
