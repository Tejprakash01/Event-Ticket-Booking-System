import bcrypt from 'bcryptjs';
import { Router } from 'express';
import jwt, { type SignOptions } from 'jsonwebtoken';
import type { AppConfig } from '../config/env';
import { prisma } from '../db/prisma';

export function authRoutes(config: AppConfig): Router {
  const router = Router();

  router.post('/register', async (req, res) => {
    const { name, email, password } = req.body;
    const passwordHash = await bcrypt.hash(password, config.bcryptRounds);
    const user = await prisma.user.create({ data: { name, email, passwordHash } });

    const token = jwt.sign({ role: user.role }, config.jwtSecret, {
      subject: user.id,
      expiresIn: config.jwtExpiresIn as SignOptions['expiresIn'],
    });

    res.status(201).json({
      user: { id: user.id, name: user.name, email: user.email, role: user.role },
      token,
    });
  });

  return router;
}
