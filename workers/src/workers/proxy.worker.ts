import { Worker, Job } from 'bullmq';
import path from 'node:path';
import fs from 'node:fs/promises';
import { config } from '../lib/config';
import { logger } from '../lib/logger';
import { prisma } from '../lib/prisma';
import { createProxy, getVideoMetadata } from '../lib/ffmpeg';
import { localStorage } from '../lib/storage';
import { JobStatus, ProjectStatus } from '@prisma/client';

interface ProxyJobData {
  jobId: string;
  projectId: string;
  originalPath?: string;
  originalKey?: string;
}

async function processProxy(job: Job<ProxyJobData>) {
  const { jobId, projectId, originalPath, originalKey } = job.data;

  logger.info('Starting proxy job', { jobId, projectId });

  try {
    // Update job status
    await prisma.job.update({
      where: { id: jobId },
      data: { status: JobStatus.PROCESSING, startedAt: new Date() },
    });

    // Create temp directory
    const tempDir = path.join(config.worker.tempDir, jobId);
    await fs.mkdir(tempDir, { recursive: true });

    // Get or download the original file
    let inputPath = originalPath;
    if (!inputPath && originalKey) {
      // Download from storage
      inputPath = path.join(tempDir, 'original.mp4');
      await localStorage.download(
        config.oci.buckets.originals,
        originalKey,
        inputPath
      );
    }

    if (!inputPath) {
      throw new Error('No input file available');
    }

    // Create proxy video
    const proxyPath = path.join(tempDir, 'proxy.mp4');
    await createProxy(inputPath, proxyPath, {
      maxWidth: 1280,
      maxHeight: 720,
      crf: 28,
      preset: 'fast',
    });

    // Get proxy metadata
    const metadata = await getVideoMetadata(proxyPath);

    // Upload proxy to storage
    const objectName = `${projectId}/proxy.mp4`;
    const proxyUrl = await localStorage.upload(
      config.oci.buckets.proxies,
      objectName,
      proxyPath
    );

    // Update project with proxy key
    await prisma.project.update({
      where: { id: projectId },
      data: {
        proxyKey: objectName,
        status: ProjectStatus.READY,
      },
    });

    // Mark job as complete
    await prisma.job.update({
      where: { id: jobId },
      data: {
        status: JobStatus.COMPLETED,
        completedAt: new Date(),
        outputData: { proxyKey: objectName },
      },
    });

    // Cleanup temp files
    await fs.rm(tempDir, { recursive: true, force: true });

    logger.info('Proxy job completed', { jobId });

    return { success: true, proxyKey: objectName };
  } catch (error: any) {
    logger.error('Proxy job failed', { jobId, error: error.message });

    await prisma.job.update({
      where: { id: jobId },
      data: {
        status: JobStatus.FAILED,
        completedAt: new Date(),
        errorMessage: error.message,
      },
    });

    throw error;
  }
}

// Create and start the worker
const worker = new Worker<ProxyJobData>('proxy', processProxy, {
  connection: config.redis,
  concurrency: config.worker.concurrency,
});

worker.on('completed', (job) => {
  logger.info('Proxy job completed', { jobId: job.id });
});

worker.on('failed', (job, err) => {
  logger.error('Proxy job failed', { jobId: job?.id, error: err.message });
});

logger.info('Proxy worker started');

export { worker as proxyWorker };
