import express, { type Express } from 'express';
import helmet from 'helmet';
import { loadConfig, type AppConfig } from './config/env';
import { AuthController } from './controllers/authController';
import { BookingController } from './controllers/bookingController';
import { EventController } from './controllers/eventController';
import { prisma } from './db/prisma';
import { authenticate } from './middleware/authenticate';
import { corsFor } from './middleware/cors';
import { errorHandler, notFoundHandler } from './middleware/errorHandler';
import { authRateLimiter } from './middleware/rateLimit';
import { PrismaBookingRepository } from './repositories/bookingRepository';
import { PrismaEventRepository } from './repositories/eventRepository';
import { PrismaUserRepository } from './repositories/userRepository';
import { authRoutes } from './routes/authRoutes';
import { bookingRoutes } from './routes/bookingRoutes';
import { eventRoutes } from './routes/eventRoutes';
import { AuthService } from './services/authService';
import { BookingService } from './services/bookingService';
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
  const bookingService = new BookingService(new PrismaBookingRepository(prisma));
  const requireAuth = authenticate(tokens);

  const app = express();
  if (config.nodeEnv === 'production') {
    // Behind the hosting platform's proxy: trust its X-Forwarded-For so
    // req.ip (and so rate limiting) sees the real client address.
    app.set('trust proxy', 1);
  }
  // First, so preflight requests are answered before auth or rate limiting.
  app.use(corsFor(config.corsOrigins));
  // helmet sets security headers (CSP, nosniff, frame options...) and removes X-Powered-By.
  app.use(helmet());
  // No legitimate request body comes close to 10 kB; refuse anything larger early.
  app.use(express.json({ limit: '10kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });
  app.use(
    '/api/auth',
    authRoutes(new AuthController(authService), authRateLimiter(config.authRateLimitMax)),
  );
  app.use('/api/events', eventRoutes(new EventController(eventService), requireAuth));
  app.use('/api', bookingRoutes(new BookingController(bookingService), requireAuth));

  app.use('/api', notFoundHandler);
  app.use(errorHandler);

  return app;
}
