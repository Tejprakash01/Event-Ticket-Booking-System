import { Router, type RequestHandler } from 'express';
import type { EventController } from '../controllers/eventController';
import { requireRole } from '../middleware/requireRole';

/** Every event endpoint requires a logged-in user; changes require an admin. */
export function eventRoutes(controller: EventController, authenticate: RequestHandler): Router {
  const router = Router();
  router.use(authenticate);

  router.get('/', controller.list);
  router.get('/search', controller.search);
  router.post('/', requireRole('ADMIN'), controller.create);
  router.put('/:id', requireRole('ADMIN'), controller.update);
  router.delete('/:id', requireRole('ADMIN'), controller.remove);
  router.post('/:id/add-seats', requireRole('ADMIN'), controller.addSeats);

  return router;
}
