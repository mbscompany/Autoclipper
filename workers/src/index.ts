import 'dotenv/config';
import { logger } from './lib/logger';

async function main() {
  const workerType = process.env.WORKER_TYPE || 'all';

  logger.info('Starting AutoClip workers', { workerType });

  if (workerType === 'all' || workerType === 'download') {
    await import('./workers/download.worker');
    logger.info('Download worker loaded');
  }

  if (workerType === 'all' || workerType === 'proxy') {
    await import('./workers/proxy.worker');
    logger.info('Proxy worker loaded');
  }

  if (workerType === 'all' || workerType === 'transcribe') {
    await import('./workers/transcribe.worker');
    logger.info('Transcribe worker loaded');
  }

  if (workerType === 'all' || workerType === 'export') {
    await import('./workers/export.worker');
    logger.info('Export worker loaded');
  }

  if (workerType === 'all' || workerType === 'autoclip') {
    await import('./workers/autoclip.worker');
    logger.info('Auto-clip worker loaded');
  }

  logger.info('All workers started successfully');

  // Keep the process running
  process.on('SIGTERM', () => {
    logger.info('Received SIGTERM, shutting down...');
    process.exit(0);
  });

  process.on('SIGINT', () => {
    logger.info('Received SIGINT, shutting down...');
    process.exit(0);
  });
}

main().catch((err) => {
  logger.error('Failed to start workers', { error: err.message });
  process.exit(1);
});
