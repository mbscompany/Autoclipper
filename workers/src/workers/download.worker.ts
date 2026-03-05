import { Worker, Job } from 'bullmq';
import path from 'node:path';
import fs from 'node:fs/promises';
import { config } from '../lib/config';
import { logger } from '../lib/logger';
import { prisma } from '../lib/prisma';
import { downloadVideo, getVideoInfo } from '../lib/ytdlp';
import { getVideoMetadata } from '../lib/ffmpeg';
import { localStorage } from '../lib/storage';
import { JobStatus, ProjectStatus, JobType } from '@prisma/client';

interface DownloadJobData {
  jobId: string;
  projectId: string;
  sourceUrl: string;
}

async function processDownload(job: Job<DownloadJobData>) {
  const { jobId, projectId, sourceUrl } = job.data;

  logger.info('Starting download job', { jobId, projectId, sourceUrl });

  try {
    // Update job status
    await prisma.job.update({
      where: { id: jobId },
      data: { status: JobStatus.PROCESSING, startedAt: new Date() },
    });

    // Create temp directory
    const tempDir = path.join(config.worker.tempDir, jobId);
    await fs.mkdir(tempDir, { recursive: true });

    // Download the video
    const result = await downloadVideo(sourceUrl, tempDir, jobId);
    
    logger.info('Download complete', { filePath: result.filePath });

    // Get video metadata
    const metadata = await getVideoMetadata(result.filePath);
    logger.info('Video metadata', metadata);

    // Upload to storage
    const objectName = `${projectId}/${jobId}/original.mp4`;
    const storageUrl = await localStorage.upload(
      config.oci.buckets.originals,
      objectName,
      result.filePath
    );

    // Update project with video info
    await prisma.project.update({
      where: { id: projectId },
      data: {
        title: result.title || 'Untitled Video',
        durationSeconds: metadata.duration,
        originalKey: objectName,
        status: ProjectStatus.READY,
        width: metadata.width,
        height: metadata.height,
        fps: metadata.fps,
      },
    });

    // Get the project to find the userId
    const project = await prisma.project.findUnique({
      where: { id: projectId },
      select: { userId: true },
    });

    // Mark job as complete
    await prisma.job.update({
      where: { id: jobId },
      data: {
        status: JobStatus.COMPLETED,
        completedAt: new Date(),
        outputData: { storageUrl, duration: metadata.duration },
      },
    });

    // Create proxy job if we have userId
    if (project?.userId) {
      await prisma.job.create({
        data: {
          userId: project.userId,
          projectId,
          type: JobType.PROXY,
          status: JobStatus.QUEUED,
          inputData: {
            projectId,
            originalKey: objectName,
            originalPath: result.filePath,
          },
        },
      });
    }

    // Cleanup temp files (keep for proxy job)
    // We'll clean up after proxy is done

    logger.info('Download job completed', { jobId });

    return { success: true, storageUrl };
  } catch (error: any) {
    logger.error('Download job failed', { jobId, error: error.message });

    await prisma.job.update({
      where: { id: jobId },
      data: {
        status: JobStatus.FAILED,
        completedAt: new Date(),
        errorMessage: error.message,
      },
    });

    await prisma.project.update({
      where: { id: projectId },
      data: { status: ProjectStatus.ERROR },
    });

    throw error;
  }
}

// Create and start the worker
const worker = new Worker<DownloadJobData>('download', processDownload, {
  connection: config.redis,
  concurrency: config.worker.concurrency,
});

worker.on('completed', (job) => {
  logger.info('Download job completed', { jobId: job.id });
});

worker.on('failed', (job, err) => {
  logger.error('Download job failed', { jobId: job?.id, error: err.message });
});

logger.info('Download worker started');

export { worker as downloadWorker };
