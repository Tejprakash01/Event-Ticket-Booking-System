import type { Request, Response } from 'express';
import type { AuthService } from '../services/authService';
import { registerSchema } from '../validation/authSchemas';
import { parseInput } from '../validation/parseInput';

/** Translates HTTP requests into AuthService calls and results into responses. */
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  register = async (req: Request, res: Response): Promise<void> => {
    const input = parseInput(registerSchema, req.body);
    const result = await this.auth.register(input);
    res.status(201).json(result);
  };
}
