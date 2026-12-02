import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { env, DEV_FIXTURES } from './config.js';
import { apiRouter } from './routes/index.js';
import { errorHandler, notFound } from './middleware/errors.js';

const app = express();
app.disable('x-powered-by');
if (process.env.TRUST_PROXY) app.set('trust proxy', Number(process.env.TRUST_PROXY) || process.env.TRUST_PROXY); // TRUST_PROXY=1 behind one reverse proxy (e.g. Vercel)
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(cors({ origin: env.FRONTEND_ORIGIN, credentials: true }));
app.use(express.json({ limit: '14mb' }));
app.use('/api', rateLimit({ windowMs: 60_000, limit: DEV_FIXTURES ? 5000 : 300, standardHeaders: 'draft-7', legacyHeaders: false }));
app.get('/health', (_req, res) => res.json({ status: 'ok', service: 'gutech-lms-api' }));

if (DEV_FIXTURES) {
  // Local fixtures only: GoTrue-style auth shim, file downloads and a reset endpoint. Never mounted in production.
  const dev = await import('./dev/index.js');
  app.use('/auth/v1', dev.devAuthRouter());
  app.use(dev.devMiscRouter());
  app.post('/api/dev/reset', async (_req, res) => { res.json({ reset: true, counts: dev.getStore().reset() }); });
  console.warn('*** DEV_FIXTURES: local fixtures database in use. This is NOT connected to Supabase. ***');
}
app.use('/api', apiRouter);
app.use(notFound);
app.use(errorHandler);
export default app;
