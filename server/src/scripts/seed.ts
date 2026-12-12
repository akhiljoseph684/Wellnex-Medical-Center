import mongoose from 'mongoose';
import { connectDB } from '../config/db.js';
import { ENV } from '../config/env.js';
import {
  seedAdminFromEnv,
  seedSettings,
  seedServices,
  seedDoctorsAndAvailability,
  seedLabPackages,
  seedInstagramReels,
  seedAllDevelopmentData
} from '../services/seed.service.js';

async function runSeed() {
  const scope = process.argv[2] || 'all';
  const forceDemo = process.argv.includes('--force-demo');

  if (
    ENV.NODE_ENV === 'production' &&
    ['all', 'doctors', 'packages', 'reels'].includes(scope) &&
    !forceDemo
  ) {
    console.error(
      '[Seed Refused]: Development/demonstration data cannot be seeded in NODE_ENV=production unless --force-demo is explicitly supplied. Use `npm run seed:admin` or `npm run seed:settings` instead.'
    );
    process.exit(1);
  }

  console.log(`[Seed]: Connecting to MongoDB (scope: ${scope})...`);
  await connectDB();

  switch (scope) {
    case 'admin':
      await seedAdminFromEnv(true);
      break;
    case 'settings':
      await seedSettings();
      break;
    case 'services':
      await seedServices();
      break;
    case 'doctors':
      await seedDoctorsAndAvailability();
      break;
    case 'packages':
      await seedLabPackages();
      break;
    case 'reels':
      await seedInstagramReels();
      break;
    case 'all':
    default:
      await seedAllDevelopmentData();
      break;
  }

  console.log('[Seed]: Execution finished cleanly.');
  await mongoose.disconnect();
  process.exit(0);
}

runSeed().catch((err) => {
  console.error('[Seed Error]:', err);
  process.exit(1);
});
