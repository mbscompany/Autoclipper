import { Injectable, NotFoundException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { JobsService } from '../jobs/jobs.service';
import { UsersService } from '../users/users.service';
import { CreateExportDto } from './dto/create-export.dto';
import { Tier } from '@prisma/client';

const TIER_LIMITS = {
  FREE: { exports_per_day: 3, max_resolution: 720, watermark: true },
  PRO: { exports_per_day: 25, max_resolution: 1080, watermark: false },
  BUSINESS: { exports_per_day: Infinity, max_resolution: 2160, watermark: false },
};

const TIER_PRIORITIES: Record<string, number> = {
  FREE: 0,
  PRO: 1,
  BUSINESS: 2,
};

const RESOLUTIONS: Record<string, { width: number; height: number }> = {
  '1080x1920': { width: 1080, height: 1920 },
  '1080x1080': { width: 1080, height: 1080 },
  '1920x1080': { width: 1920, height: 1080 },
  '720x1280': { width: 720, height: 1280 },
};

@Injectable()
export class ExportsService {
  constructor(
    private prisma: PrismaService,
    private jobsService: JobsService,
    private usersService: UsersService,
  ) {}

  async findAll(userId: string) {
    const exports = await this.prisma.export.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      include: {
        clip: {
          include: { project: true },
        },
      },
    });

    return {
      exports: exports.map(this.formatExport),
    };
  }

  async findOne(id: string, userId: string) {
    const exportRecord = await this.prisma.export.findUnique({
      where: { id },
      include: {
        clip: {
          include: { project: true },
        },
      },
    });

    if (!exportRecord || exportRecord.userId !== userId) {
      throw new NotFoundException('Export not found');
    }

    return this.formatExport(exportRecord);
  }

  async create(clipId: string, userId: string, userTier: Tier, dto: CreateExportDto) {
    // Check rate limit
    const user = await this.usersService.findById(userId);
    if (!user) throw new NotFoundException('User not found');

    const limits = TIER_LIMITS[userTier];
    
    // Reset exports count if new day
    const now = new Date();
    if (user.exportsResetAt && user.exportsResetAt < now) {
      await this.usersService.update(userId, {
        exportsToday: 0,
        exportsResetAt: new Date(now.setHours(24, 0, 0, 0)),
      });
    } else if (user.exportsToday >= limits.exports_per_day) {
      throw new ForbiddenException({
        code: 'RATE_LIMIT_EXCEEDED',
        message: 'Daily export limit reached',
        limit: limits.exports_per_day,
        reset_at: user.exportsResetAt,
      });
    }

    // Get clip with project
    const clip = await this.prisma.clip.findUnique({
      where: { id: clipId },
      include: {
        project: true,
        captions: { orderBy: { orderIndex: 'asc' } },
      },
    });

    if (!clip || clip.userId !== userId) {
      throw new NotFoundException('Clip not found');
    }

    if (!clip.project.originalKey) {
      throw new NotFoundException('Original video not found');
    }

    // Parse resolution
    const resolution = RESOLUTIONS[dto.resolution || '1080x1920'] || RESOLUTIONS['1080x1920'];

    // Create export record
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + (userTier === 'BUSINESS' ? 30 : userTier === 'PRO' ? 14 : 3));

    const exportRecord = await this.prisma.export.create({
      data: {
        userId,
        clipId,
        resolution: dto.resolution || '1080x1920',
        watermarkEnabled: limits.watermark && (dto.watermark_enabled ?? true),
        captionsBurned: dto.captions_burned ?? true,
        expiresAt,
      },
    });

    // Format captions for export
    const captions = dto.captions_burned && clip.captions.length > 0
      ? {
          enabled: true,
          burn_in: true,
          segments: clip.captions.map((c) => ({
            start: c.startTime,
            end: c.endTime,
            text: c.text,
            words: c.wordTimestamps,
          })),
          style: {}, // TODO: Get style from caption_style_id
        }
      : undefined;

    // Create export job
    const job = await this.jobsService.createExportJob({
      userId,
      projectId: clip.projectId,
      clipId,
      exportId: exportRecord.id,
      inputKey: clip.project.originalKey,
      trim: {
        start_time: clip.startTime,
        end_time: clip.endTime,
      },
      aspectRatio: clip.aspectRatio,
      resolution,
      crop: {
        x: clip.cropX,
        y: clip.cropY,
        zoom: clip.zoom,
      },
      captions,
      watermarkEnabled: exportRecord.watermarkEnabled,
      priority: TIER_PRIORITIES[userTier],
    });

    // Increment user's export count
    await this.usersService.incrementExportsToday(userId);

    return {
      export: this.formatExport(exportRecord),
      job: this.jobsService.formatJob(job),
    };
  }

  async getDownloadUrl(id: string, userId: string) {
    const exportRecord = await this.prisma.export.findUnique({
      where: { id },
    });

    if (!exportRecord || exportRecord.userId !== userId) {
      throw new NotFoundException('Export not found');
    }

    if (!exportRecord.exportKey) {
      throw new NotFoundException('Export not ready');
    }

    // Increment download count
    await this.prisma.export.update({
      where: { id },
      data: { downloadCount: { increment: 1 } },
    });

    // In production, generate OCI presigned URL
    const downloadUrl = `https://objectstorage.us-ashburn-1.oraclecloud.com/${exportRecord.exportKey}`;

    return {
      download_url: downloadUrl,
      expires_at: new Date(Date.now() + 3600000).toISOString(),
    };
  }

  async delete(id: string, userId: string) {
    const exportRecord = await this.prisma.export.findUnique({ where: { id } });

    if (!exportRecord || exportRecord.userId !== userId) {
      throw new NotFoundException('Export not found');
    }

    await this.prisma.export.delete({ where: { id } });

    // TODO: Delete file from object storage

    return { deleted: true };
  }

  private formatExport(exportRecord: any) {
    return {
      id: exportRecord.id,
      clip_id: exportRecord.clipId,
      project_title: exportRecord.clip?.project?.title,
      clip_title: exportRecord.clip?.title,
      status: exportRecord.exportKey ? 'completed' : 'processing',
      resolution: exportRecord.resolution,
      watermark_enabled: exportRecord.watermarkEnabled,
      captions_burned: exportRecord.captionsBurned,
      download_url: exportRecord.exportKey
        ? `https://objectstorage.us-ashburn-1.oraclecloud.com/${exportRecord.exportKey}`
        : null,
      file_size_bytes: exportRecord.fileSizeBytes ? Number(exportRecord.fileSizeBytes) : null,
      duration_seconds: exportRecord.durationSeconds,
      download_count: exportRecord.downloadCount,
      expires_at: exportRecord.expiresAt?.toISOString(),
      created_at: exportRecord.createdAt.toISOString(),
    };
  }
}
