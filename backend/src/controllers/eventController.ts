import type { Request, Response } from 'express';
import type { EventService } from '../services/eventService';
import {
  addSeatsSchema,
  createEventSchema,
  searchEventsSchema,
  updateEventSchema,
} from '../validation/eventSchemas';
import { parseInput } from '../validation/parseInput';

/** Translates HTTP requests into EventService calls and results into responses. */
export class EventController {
  constructor(private readonly events: EventService) {}

  list = async (_req: Request, res: Response): Promise<void> => {
    const events = await this.events.listUpcoming();
    res.json({ events });
  };

  search = async (req: Request, res: Response): Promise<void> => {
    const query = parseInput(searchEventsSchema, req.query);
    const events = await this.events.search(query);
    res.json({ events });
  };

  create = async (req: Request, res: Response): Promise<void> => {
    const input = parseInput(createEventSchema, req.body);
    const event = await this.events.create(input);
    res.status(201).json({ event });
  };

  update = async (req: Request<{ id: string }>, res: Response): Promise<void> => {
    const changes = parseInput(updateEventSchema, req.body);
    const event = await this.events.update(req.params.id, changes);
    res.json({ event });
  };

  addSeats = async (req: Request<{ id: string }>, res: Response): Promise<void> => {
    const { seats } = parseInput(addSeatsSchema, req.body);
    const event = await this.events.addSeats(req.params.id, seats);
    res.json({ event });
  };

  remove = async (req: Request<{ id: string }>, res: Response): Promise<void> => {
    await this.events.delete(req.params.id);
    res.status(204).end();
  };
}
