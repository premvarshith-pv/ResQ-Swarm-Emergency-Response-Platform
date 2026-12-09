import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { env } from '../config/env';
import { authenticate, AuthRequest } from '../middleware/auth';
import { logActivity } from '../utils/logger';

const router = Router();

const registerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
  name: z.string().min(2).max(80),
  role: z.enum(['ADMIN', 'COORDINATOR', 'OPERATOR']).optional().default('OPERATOR'),
  badgeId: z.string().optional(),
  phone: z.string().optional(),
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

router.post('/register', async (req, res, next) => {
  try {
    const data = registerSchema.parse(req.body);
    const existing = await prisma.user.findUnique({ where: { email: data.email } });
    if (existing) {
      return res.status(409).json({ error: 'Email already registered' });
    }

    const passwordHash = await bcrypt.hash(data.password, 10);
    const user = await prisma.user.create({
      data: {
        email: data.email,
        passwordHash,
        name: data.name,
        role: data.role,
        badgeId: data.badgeId || `USR-${Math.floor(100 + Math.random() * 900)}`,
        phone: data.phone,
      },
      select: { id: true, email: true, name: true, role: true, badgeId: true, phone: true, createdAt: true },
    });

    const token = jwt.sign(
      { id: user.id, email: user.email, name: user.name, role: user.role },
      env.jwtSecret,
      { expiresIn: '24h' }
    );

    await logActivity({
      userId: user.id,
      actorType: 'USER',
      actorName: user.name,
      action: 'USER_REGISTERED',
      entityType: 'User',
      entityId: user.id,
      details: { role: user.role },
    });

    return res.status(201).json({ user, token });
  } catch (err) {
    return next(err);
  }
});

router.post('/login', async (req, res, next) => {
  try {
    const { email, password } = loginSchema.parse(req.body);
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const token = jwt.sign(
      { id: user.id, email: user.email, name: user.name, role: user.role },
      env.jwtSecret,
      { expiresIn: '24h' }
    );

    await logActivity({
      userId: user.id,
      actorType: 'USER',
      actorName: user.name,
      action: 'USER_LOGIN',
      entityType: 'User',
      entityId: user.id,
      details: { role: user.role },
    });

    return res.json({
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        badgeId: user.badgeId,
        phone: user.phone,
        createdAt: user.createdAt,
      },
      token,
    });
  } catch (err) {
    return next(err);
  }
});

router.get('/me', authenticate, async (req: AuthRequest, res, next) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user!.id },
      select: { id: true, email: true, name: true, role: true, badgeId: true, phone: true, createdAt: true },
    });
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }
    return res.json({ user });
  } catch (err) {
    return next(err);
  }
});

export default router;
