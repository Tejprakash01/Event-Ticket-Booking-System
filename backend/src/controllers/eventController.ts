import type { Request, Response } from 'express';
import type { EventService } from '../services/eventService';
import { createEventSchema } from '../validation/eventSchemas';
import { parseInput } from '../validation/parseInput';

/** Translates HTTP requests into EventService calls and results into responses. */
export class EventController {
  constructor(private readonly events: EventService) {}

  create = async (req: Request, res: Response): Promise<void> => {
    const input = parseInput(createEventSchema, req.body);
    const event = await this.events.create(input);
    res.status(201).json({ event });
  };
}
