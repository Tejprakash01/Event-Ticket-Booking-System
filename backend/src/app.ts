import express, { type Express } from 'express';
import { loadConfig, type AppConfig } from './config/env';
import { errorHandler, notFoundHandler } from './middleware/errorHandler';
import { authRoutes } from './routes/authRoutes';

/**
 * Builds the Express application without starting a server, so tests can
 * drive it in-process with Supertest and `server.ts` can call `listen()`.
 */
export function createApp(config: AppConfig = loadConfig()): Express {
  const app = express();
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });
  app.use('/api/auth', authRoutes(config));

  app.use('/api', notFoundHandler);
  app.use(errorHandler);

  return app;
}
