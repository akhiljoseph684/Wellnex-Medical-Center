import app from './app.js';
import { connectDB } from './config/db.js';
import { ENV } from './config/env.js';
import { ensureBaseSettings, seedAdminFromEnv } from './services/seed.service.js';

const startServer = async (): Promise<void> => {
  try {
    // 1. Connect Database
    await connectDB();

    // 2. Ensure minimal base settings exist & bootstrap admin only if env vars are supplied
    await ensureBaseSettings();
    if (ENV.ADMIN_EMAIL && ENV.ADMIN_PASSWORD) {
      await seedAdminFromEnv();
    }

    // 3. Start Express server
    const server = app.listen(ENV.PORT, () => {
      console.log(`=======================================================`);
      console.log(`Wellnex Medical Center API Server running on port ${ENV.PORT}`);
      console.log(`Environment: ${ENV.NODE_ENV}`);
      console.log(`Timezone: ${ENV.TIMEZONE}`);
      console.log(`Public Domain: ${ENV.PUBLIC_DOMAIN}`);
      console.log(`Admin Domain: ${ENV.ADMIN_DOMAIN}`);
      console.log(`API Domain: ${ENV.API_DOMAIN}`);
      console.log(`=======================================================`);
    });

    const handleShutdown = (signal: string) => {
      console.log(`[${signal}] Received. Shutting down gracefully...`);
      server.close(() => {
        console.log('[Server]: Closed all connections.');
        process.exit(0);
      });
    };

    process.on('SIGTERM', () => handleShutdown('SIGTERM'));
    process.on('SIGINT', () => handleShutdown('SIGINT'));
  } catch (error) {
    console.error('[Server Startup Error]:', error);
    process.exit(1);
  }
};

startServer();
