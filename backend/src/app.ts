import express, { type Express } from 'express';
import { errorHandler, notFoundHandler } from './middleware/errorHandler';

/**
 * Builds the Express application without starting a server, so tests can
 * drive it in-process with Supertest and `server.ts` can call `listen()`.
 */
export function createApp(): Express {
  const app = express();
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  app.use('/api', notFoundHandler);
  app.use(errorHandler);

  return app;
}
