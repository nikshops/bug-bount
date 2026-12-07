const env = require('./config/env');
const logger = require('./config/logger');
const { connectDatabase, disconnectDatabase } = require('./config/database');
const cacheManager = require('./config/redis');
const app = require('./app');

async function startServer() {
  try {
    await connectDatabase();
    await cacheManager.init();

    const server = app.listen(env.port, env.host, () => {
      logger.info(`NovaCart API server listening on http://${env.host}:${env.port}`);
      logger.info(`Cache mode: ${cacheManager.getMode()}`);
    });

    const gracefulShutdown = async (signal) => {
      logger.info(`Received ${signal}; shutting down gracefully...`);
      server.close(async () => {
        await cacheManager.shutdown();
        await disconnectDatabase();
        process.exit(0);
      });
    };

    process.on('SIGINT', () => gracefulShutdown('SIGINT'));
    process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
  } catch (err) {
    logger.error('Failed to start NovaCart API server', { error: err.message, stack: err.stack });
    process.exit(1);
  }
}

startServer();
