import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { JobType, JobStatus } from '@prisma/client';

@Injectable()
export class JobsService {
  constructor(private prisma: PrismaService) {}

  async findOne(id: string, userId: string) {
    const job = await this.prisma.job.findUnique({
      where: { id },
    });

    if (!job || job.userId !== userId) {
      throw new NotFoundException('Job not found');
    }

    return this.formatJob(job);
  }

  async findAll(userId: string, options?: { limit?: number }) {
    const jobs = await this.prisma.job.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: options?.limit || 20,
    });

    return jobs.map(this.formatJob);
  }

  async createDownloadJob(data: {
    userId: string;
    projectId: string;
    sourceUrl: string;
    maxDurationSeconds: number;
  }) {
    const job = await this.prisma.job.create({
      data: {
        userId: data.userId,
        projectId: data.projectId,
        type: JobType.DOWNLOAD,
        priority: 0,
        inputData: {
          source_url: data.sourceUrl,
          max_duration_seconds: data.maxDurationSeconds,
          output_bucket: 'autoclip-originals',
          output_key: `users/${data.userId}/projects/${data.projectId}/original.mp4`,
        },
      },
    });

    // TODO: Push to OCI Queue

    return job;
  }

  async createProxyJob(data: {
    userId: string;
    projectId: string;
    inputKey: string;
  }) {
    const job = await this.prisma.job.create({
      data: {
        userId: data.userId,
        projectId: data.projectId,
        type: JobType.PROXY,
        priority: 0,
        inputData: {
          input_bucket: 'autoclip-originals',
          input_key: data.inputKey,
          output_bucket: 'autoclip-proxies',
          output_key: `users/${data.userId}/projects/${data.projectId}/proxy.mp4`,
          thumbnail_key: `users/${data.userId}/projects/${data.projectId}/thumb.jpg`,
        },
      },
    });

    // TODO: Push to OCI Queue

    return job;
  }

  async createTranscribeJob(data: {
    userId: string;
    projectId: string;
    clipId: string;
    inputKey: string;
    startTime: number;
    endTime: number;
    language?: string;
    priority: number;
  }) {
    const job = await this.prisma.job.create({
      data: {
        userId: data.userId,
        projectId: data.projectId,
        clipId: data.clipId,
        type: JobType.TRANSCRIBE,
        priority: data.priority,
        inputData: {
          input_bucket: 'autoclip-originals',
          input_key: data.inputKey,
          start_time: data.startTime,
          end_time: data.endTime,
          language: data.language || 'auto',
          word_timestamps: true,
        },
      },
    });

    // TODO: Push to OCI Queue

    return job;
  }

  async createExportJob(data: {
    userId: string;
    projectId: string;
    clipId: string;
    exportId: string;
    inputKey: string;
    trim: { start_time: number; end_time: number };
    aspectRatio: string;
    resolution: { width: number; height: number };
    crop: { x: number; y: number; zoom: number };
    captions?: any;
    watermarkEnabled: boolean;
    priority: number;
  }) {
    const job = await this.prisma.job.create({
      data: {
        userId: data.userId,
        projectId: data.projectId,
        clipId: data.clipId,
        type: JobType.EXPORT,
        priority: data.priority,
        inputData: {
          export_id: data.exportId,
          input_bucket: 'autoclip-originals',
          input_key: data.inputKey,
          output_bucket: 'autoclip-exports',
          output_key: `users/${data.userId}/exports/${data.exportId}/final.mp4`,
          trim: data.trim,
          aspect_ratio: data.aspectRatio,
          resolution: data.resolution,
          crop: data.crop,
          captions: data.captions,
          watermark: {
            enabled: data.watermarkEnabled,
          },
        },
      },
    });

    // Link job to export
    await this.prisma.export.update({
      where: { id: data.exportId },
      data: { jobId: job.id },
    });

    // TODO: Push to OCI Queue

    return job;
  }

  async updateJobStatus(id: string, data: {
    status?: JobStatus;
    progress?: number;
    workerId?: string;
    outputData?: any;
    errorMessage?: string;
  }) {
    const updateData: any = { ...data };

    if (data.status === JobStatus.PROCESSING && !updateData.startedAt) {
      updateData.startedAt = new Date();
    }

    if (data.status === JobStatus.COMPLETED || data.status === JobStatus.FAILED) {
      updateData.completedAt = new Date();
    }

    return this.prisma.job.update({
      where: { id },
      data: updateData,
    });
  }

  formatJob(job: any) {
    return {
      id: job.id,
      type: job.type.toLowerCase(),
      status: job.status.toLowerCase(),
      progress: job.progress,
      created_at: job.createdAt.toISOString(),
      started_at: job.startedAt?.toISOString(),
      completed_at: job.completedAt?.toISOString(),
    };
  }
}
