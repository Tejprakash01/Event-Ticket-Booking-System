import { Router, type RequestHandler } from 'express';
import type { BookingController } from '../controllers/bookingController';

/** Booking endpoints; all require a logged-in user. Mounted at /api. */
export function bookingRoutes(controller: BookingController, authenticate: RequestHandler): Router {
  const router = Router();

  router.post('/events/:id/book', authenticate, controller.book);
  router.get('/bookings/me', authenticate, controller.mine);
  router.post('/bookings/:id/cancel', authenticate, controller.cancel);

  return router;
}
