import { Worker, Job } from 'bullmq';
import path from 'node:path';
import fs from 'node:fs/promises';
import { config } from '../lib/config';
import { logger } from '../lib/logger';
import { prisma } from '../lib/prisma';
import { exportClip, getVideoMetadata } from '../lib/ffmpeg';
import { generateASS } from '../lib/whisper';
import { localStorage } from '../lib/storage';
import { JobStatus } from '@prisma/client';

interface ExportJobData {
  jobId: string;
  exportId: string;
  projectId: string;
  clipId: string;
  settings: {
    aspectRatio: '9:16' | '16:9' | '1:1' | '4:5';
    quality: '1080p' | '720p' | '480p';
    includeCaptions: boolean;
    watermark?: string;
  };
}

async function processExport(job: Job<ExportJobData>) {
  const { jobId, exportId, projectId, clipId, settings } = job.data;

  logger.info('Starting export job', { jobId, exportId, projectId, clipId });

  try {
    // Update job status
    await prisma.job.update({
      where: { id: jobId },
      data: { status: JobStatus.PROCESSING, startedAt: new Date() },
    });

    // Get clip and project details
    const clip = await prisma.clip.findUnique({
      where: { id: clipId },
      include: {
        project: true,
        captions: { orderBy: { orderIndex: 'asc' } },
      },
    });

    if (!clip) {
      throw new Error('Clip not found');
    }

    // Create temp directory
    const tempDir = path.join(config.worker.tempDir, jobId);
    await fs.mkdir(tempDir, { recursive: true });

    // Get original video
    let inputPath = path.join(tempDir, 'original.mp4');
    const originalKey = clip.project.originalKey || clip.project.proxyKey;

    if (!originalKey) {
      throw new Error('No video source available');
    }

    // Download the source file if needed
    await localStorage.download(
      config.oci.buckets.originals,
      originalKey,
      inputPath
    );

    // Prepare captions file if needed
    let captionsPath: string | undefined;
    if (settings.includeCaptions && clip.captions.length > 0) {
      const segments = clip.captions.map((cap) => ({
        text: cap.text,
        start: cap.startTime - clip.startTime, // Adjust times relative to clip
        end: cap.endTime - clip.startTime,
        words: (cap.wordTimestamps as any[]) || [],
      }));

      const assContent = generateASS(segments);
      captionsPath = path.join(tempDir, 'captions.ass');
      await fs.writeFile(captionsPath, assContent);
    }

    // Export the clip
    const outputPath = path.join(tempDir, 'export.mp4');
    await exportClip(inputPath, outputPath, {
      startTime: clip.startTime,
      endTime: clip.endTime,
      aspectRatio: settings.aspectRatio,
      quality: settings.quality,
      withCaptions: settings.includeCaptions,
      captionsPath,
      watermark: settings.watermark,
    });

    // Get export metadata
    const metadata = await getVideoMetadata(outputPath);

    // Upload to storage
    const exportFileName = `${projectId}/${exportId}/export.mp4`;
    const exportUrl = await localStorage.upload(
      config.oci.buckets.exports,
      exportFileName,
      outputPath
    );

    // Get file size
    const stats = await fs.stat(outputPath);

    // Update export record
    await prisma.export.update({
      where: { id: exportId },
      data: {
        exportKey: exportFileName,
        fileSizeBytes: BigInt(stats.size),
        durationSeconds: clip.endTime - clip.startTime,
      },
    });

    // Update user storage usage
    const exportRecord = await prisma.export.findUnique({
      where: { id: exportId },
      select: { userId: true },
    });

    if (exportRecord?.userId) {
      await prisma.user.update({
        where: { id: exportRecord.userId },
        data: { storageUsedBytes: { increment: BigInt(stats.size) } },
      });
    }

    // Mark job as complete
    await prisma.job.update({
      where: { id: jobId },
      data: {
        status: JobStatus.COMPLETED,
        completedAt: new Date(),
        outputData: {
          exportUrl,
          fileSize: stats.size,
          duration: clip.endTime - clip.startTime,
        },
      },
    });

    // Cleanup temp files
    await fs.rm(tempDir, { recursive: true, force: true });

    logger.info('Export job completed', { jobId, exportId });

    return { success: true, exportUrl, fileSize: stats.size };
  } catch (error: any) {
    logger.error('Export job failed', { jobId, error: error.message });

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
const worker = new Worker<ExportJobData>('export', processExport, {
  connection: config.redis,
  concurrency: config.worker.concurrency,
});

worker.on('completed', (job) => {
  logger.info('Export job completed', { jobId: job.id });
});

worker.on('failed', (job, err) => {
  logger.error('Export job failed', { jobId: job?.id, error: err.message });
});

logger.info('Export worker started');

export { worker as exportWorker };
