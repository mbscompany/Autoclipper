import { Worker, Job } from 'bullmq';
import path from 'node:path';
import fs from 'node:fs/promises';
import { config } from '../lib/config';
import { logger } from '../lib/logger';
import { prisma } from '../lib/prisma';
import { extractAudio } from '../lib/ffmpeg';
import { transcribe, generateSRT, generateVTT, generateASS } from '../lib/whisper';
import { localStorage } from '../lib/storage';
import { JobStatus } from '@prisma/client';

interface TranscribeJobData {
  jobId: string;
  projectId: string;
  clipId: string;
  originalPath?: string;
  originalKey?: string;
}

async function processTranscribe(job: Job<TranscribeJobData>) {
  const { jobId, projectId, clipId, originalPath, originalKey } = job.data;

  logger.info('Starting transcribe job', { jobId, projectId, clipId });

  try {
    // Update job status
    await prisma.job.update({
      where: { id: jobId },
      data: { status: JobStatus.PROCESSING, startedAt: new Date() },
    });

    // Create temp directory
    const tempDir = path.join(config.worker.tempDir, jobId);
    await fs.mkdir(tempDir, { recursive: true });

    // Get or download the video file
    let inputPath = originalPath;
    if (!inputPath && originalKey) {
      inputPath = path.join(tempDir, 'video.mp4');
      await localStorage.download(
        config.oci.buckets.originals,
        originalKey,
        inputPath
      );
    }

    if (!inputPath) {
      throw new Error('No input file available');
    }

    // Extract audio
    const audioPath = path.join(tempDir, 'audio.wav');
    await extractAudio(inputPath, audioPath);

    logger.info('Audio extracted, starting transcription');

    // Transcribe
    const result = await transcribe(audioPath);

    logger.info('Transcription complete', {
      segments: result.segments.length,
      language: result.language,
    });

    // Delete existing captions for this clip
    await prisma.caption.deleteMany({
      where: {
        clipId,
      },
    });

    // Create new captions - use a loop since Prisma createMany can't handle all fields
    for (let index = 0; index < result.segments.length; index++) {
      const seg = result.segments[index];
      await prisma.caption.create({
        data: {
          clipId,
          text: seg.text,
          startTime: seg.start,
          endTime: seg.end,
          wordTimestamps: seg.words || [],
          orderIndex: index,
        },
      });
    }

    // Generate subtitle files
    const srtContent = generateSRT(result.segments);
    const vttContent = generateVTT(result.segments);
    const assContent = generateASS(result.segments);

    // Save subtitle files
    const srtPath = path.join(tempDir, 'captions.srt');
    const vttPath = path.join(tempDir, 'captions.vtt');
    const assPath = path.join(tempDir, 'captions.ass');

    await Promise.all([
      fs.writeFile(srtPath, srtContent),
      fs.writeFile(vttPath, vttContent),
      fs.writeFile(assPath, assContent),
    ]);

    // Upload subtitle files
    const baseName = `${projectId}/${clipId}/captions`;
    
    await Promise.all([
      localStorage.upload(config.oci.buckets.exports, `${baseName}.srt`, srtPath),
      localStorage.upload(config.oci.buckets.exports, `${baseName}.vtt`, vttPath),
      localStorage.upload(config.oci.buckets.exports, `${baseName}.ass`, assPath),
    ]);

    // Mark job as complete
    await prisma.job.update({
      where: { id: jobId },
      data: {
        status: JobStatus.COMPLETED,
        completedAt: new Date(),
        outputData: {
          segmentCount: result.segments.length,
          language: result.language,
          fullText: result.text,
        },
      },
    });

    // Cleanup temp files
    await fs.rm(tempDir, { recursive: true, force: true });

    logger.info('Transcribe job completed', { jobId });

    return { success: true, segmentCount: result.segments.length };
  } catch (error: any) {
    logger.error('Transcribe job failed', { jobId, error: error.message });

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
const worker = new Worker<TranscribeJobData>('transcribe', processTranscribe, {
  connection: config.redis,
  concurrency: 1, // Transcription is CPU/GPU intensive, limit concurrency
});

worker.on('completed', (job) => {
  logger.info('Transcribe job completed', { jobId: job.id });
});

worker.on('failed', (job, err) => {
  logger.error('Transcribe job failed', { jobId: job?.id, error: err.message });
});

logger.info('Transcribe worker started');

export { worker as transcribeWorker };
