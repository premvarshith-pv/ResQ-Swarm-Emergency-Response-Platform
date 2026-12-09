import { app } from './app';
import { env } from './config/env';
import { prisma } from './lib/prisma';
import { seedDatabase } from '../prisma/seed';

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
