import express from 'express';
import path from 'path';
import fs from 'fs';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { env } from './config/env';
import { errorHandler } from './middleware/errorHandler';
import { prisma } from './lib/prisma';
import { seedDatabase } from '../prisma/seed';
import authRoutes from './routes/auth';
import emergencyRoutes from './routes/emergencies';
import warehouseRoutes from './routes/warehouses';
import vehicleRoutes from './routes/vehicles';
import roadRoutes from './routes/roads';
import agentRoutes from './routes/agents';
import deliveryRoutes from './routes/deliveries';
import simulationRoutes from './routes/simulation';
import analyticsRoutes from './routes/analytics';

const app = express();

app.use(helmet({ crossOriginResourcePolicy: false }));
app.use(cors({ origin: env.clientOrigin, credentials: true }));
app.use(express.json({ limit: '1mb' }));

const apiLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 300,
  standardHeaders: true,
  legacyHeaders: false,
});
app.use('/api', apiLimiter);

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'ResQ Swarm API', timestamp: new Date().toISOString() });
});

app.use('/api/auth', authRoutes);
app.use('/api/emergencies', emergencyRoutes);
app.use('/api/warehouses', warehouseRoutes);
app.use('/api/vehicles', vehicleRoutes);
app.use('/api/roads', roadRoutes);
app.use('/api/agents', agentRoutes);
app.use('/api/deliveries', deliveryRoutes);
app.use('/api/simulation', simulationRoutes);
app.use('/api/analytics', analyticsRoutes);

// Serve built frontend in production / single-service deployments
const candidateDistPaths = [
  path.resolve(__dirname, '../../client/dist'),
  path.resolve(__dirname, '../../../client/dist'),
  path.resolve(process.cwd(), '../client/dist'),
  path.resolve(process.cwd(), 'client/dist'),
];
const clientDistPath = candidateDistPaths.find((p) => fs.existsSync(path.join(p, 'index.html')));
if (clientDistPath) {
  app.use(express.static(clientDistPath));
  app.get(/^(?!\/api).*/, (_req, res) => {
    res.sendFile(path.join(clientDistPath, 'index.html'));
  });
}

app.use(errorHandler);

async function bootstrap() {
  try {
    const existingScenario = await prisma.emergencyScenario.findFirst();
    if (!existingScenario) {
      console.log('No scenario found in database; auto-seeding Operation Flood Shield...');
      await seedDatabase(prisma);
    }
  } catch (err) {
    console.warn('Auto-seed check skipped:', err instanceof Error ? err.message : err);
  }

  app.listen(env.port, () => {
    console.log(`ResQ Swarm API server listening on http://localhost:${env.port}`);
  });
}

bootstrap();
