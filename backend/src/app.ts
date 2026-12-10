import express, { type Express } from 'express';
import { loadConfig, type AppConfig } from './config/env';
import { AuthController } from './controllers/authController';
import { EventController } from './controllers/eventController';
import { prisma } from './db/prisma';
import { authenticate } from './middleware/authenticate';
import { errorHandler, notFoundHandler } from './middleware/errorHandler';
import { PrismaEventRepository } from './repositories/eventRepository';
import { PrismaUserRepository } from './repositories/userRepository';
import { authRoutes } from './routes/authRoutes';
import { eventRoutes } from './routes/eventRoutes';
import { AuthService } from './services/authService';
import { EventService } from './services/eventService';
import { BcryptPasswordHasher } from './services/passwordHasher';
import { TokenService } from './services/tokenService';

/**
 * Builds the Express application without starting a server, so tests can
 * drive it in-process with Supertest and `server.ts` can call `listen()`.
 *
 * This is also the composition root: every dependency is constructed here
 * and passed down explicitly (routes → controllers → services → repositories).
 */
export function createApp(config: AppConfig = loadConfig()): Express {
  const tokens = new TokenService(config.jwtSecret, config.jwtExpiresIn);
  const authService = new AuthService(
    new PrismaUserRepository(prisma),
    new BcryptPasswordHasher(config.bcryptRounds),
    tokens,
  );
  const eventService = new EventService(new PrismaEventRepository(prisma));
  const requireAuth = authenticate(tokens);

  const app = express();
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });
  app.use('/api/auth', authRoutes(new AuthController(authService)));
  app.use('/api/events', eventRoutes(new EventController(eventService), requireAuth));

  app.use('/api', notFoundHandler);
  app.use(errorHandler);

  return app;
}
