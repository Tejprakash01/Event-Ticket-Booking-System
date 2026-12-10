import type { Request, Response } from 'express';
import type { AuthService } from '../services/authService';

/** Translates HTTP requests into AuthService calls and results into responses. */
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  register = async (req: Request, res: Response): Promise<void> => {
    const { name, email, password } = req.body;
    const result = await this.auth.register({ name, email, password });
    res.status(201).json(result);
  };
}
