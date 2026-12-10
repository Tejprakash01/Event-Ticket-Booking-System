import { Router, type RequestHandler } from 'express';
import type { AuthController } from '../controllers/authController';

/** Public credential endpoints, sharing one rate-limit budget per client. */
export function authRoutes(controller: AuthController, rateLimiter: RequestHandler): Router {
  const router = Router();
  router.use(rateLimiter);

  router.post('/register', controller.register);
  router.post('/login', controller.login);

  return router;
}
