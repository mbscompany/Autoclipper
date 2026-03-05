import { Injectable, NotFoundException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { JobsService } from '../jobs/jobs.service';
import { CreateProjectDto } from './dto/create-project.dto';
import { Tier, ProjectStatus, SourceType } from '@prisma/client';
import { v4 as uuid } from 'uuid';

const TIER_LIMITS = {
  FREE: {
    projects_max: 5,
    video_length_seconds: 600,
    storage_bytes: 2 * 1024 * 1024 * 1024,
    retention_days: 7,
  },
  PRO: {
    projects_max: 50,
    video_length_seconds: 1800,
    storage_bytes: 25 * 1024 * 1024 * 1024,
    retention_days: 30,
  },
  BUSINESS: {
    projects_max: Infinity,
    video_length_seconds: 3600,
    storage_bytes: 100 * 1024 * 1024 * 1024,
    retention_days: 90,
  },
};

@Injectable()
export class ProjectsService {
  constructor(
    private prisma: PrismaService,
    private jobsService: JobsService,
  ) {}

  async findAll(userId: string, options?: { page?: number; limit?: number; status?: ProjectStatus }) {
    const page = options?.page || 1;
    const limit = options?.limit || 20;
    const skip = (page - 1) * limit;

    const where: any = { userId };
    if (options?.status) {
      where.status = options.status;
    }

    const [projects, total] = await Promise.all([
      this.prisma.project.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.project.count({ where }),
    ]);

    return {
      projects: projects.map(this.formatProject),
      pagination: {
        page,
        limit,
        total,
      },
    };
  }

  async findOne(id: string, userId: string) {
    const project = await this.prisma.project.findUnique({
      where: { id },
      include: {
        clips: {
          orderBy: { orderIndex: 'asc' },
        },
      },
    });

    if (!project) {
      throw new NotFoundException('Project not found');
    }

    if (project.userId !== userId) {
      throw new ForbiddenException('Access denied');
    }

    return this.formatProject(project);
  }

  async create(userId: string, dto: CreateProjectDto, userTier: Tier) {
    // Check project limit
    const projectCount = await this.prisma.project.count({ where: { userId } });
    const limits = TIER_LIMITS[userTier];

    if (projectCount >= limits.projects_max) {
      throw new ForbiddenException(`Project limit reached (${limits.projects_max})`);
    }

    // Calculate delete date
    const deleteAt = new Date();
    deleteAt.setDate(deleteAt.getDate() + limits.retention_days);

    const project = await this.prisma.project.create({
      data: {
        userId,
        title: dto.title || 'Untitled Project',
        sourceType: dto.source_type === 'url' ? SourceType.URL : SourceType.UPLOAD,
        sourceUrl: dto.source_url,
        status: dto.source_type === 'url' ? ProjectStatus.DOWNLOADING : ProjectStatus.PENDING,
        deleteAt,
      },
    });

    // If URL, create download job
    let job = null;
    if (dto.source_type === 'url' && dto.source_url) {
      job = await this.jobsService.createDownloadJob({
        userId,
        projectId: project.id,
        sourceUrl: dto.source_url,
        maxDurationSeconds: limits.video_length_seconds,
      });
    }

    return {
      project: this.formatProject(project),
      job: job ? this.jobsService.formatJob(job) : null,
    };
  }

  async getUploadUrl(userId: string, data: { filename: string; content_type: string; file_size: number }) {
    // In production, generate OCI presigned URL here
    // For now, return placeholder
    const projectId = uuid();
    const uploadKey = `users/${userId}/projects/${projectId}/original.mp4`;

    // Create project in pending state
    const deleteAt = new Date();
    deleteAt.setDate(deleteAt.getDate() + 7);

    await this.prisma.project.create({
      data: {
        id: projectId,
        userId,
        title: data.filename.replace(/\.[^/.]+$/, ''),
        sourceType: SourceType.UPLOAD,
        originalKey: uploadKey,
        status: ProjectStatus.PENDING,
        fileSizeBytes: BigInt(data.file_size),
        deleteAt,
      },
    });

    return {
      project_id: projectId,
      upload_url: `https://objectstorage.us-ashburn-1.oraclecloud.com/presigned/${uploadKey}`,
      upload_fields: {},
      expires_at: new Date(Date.now() + 3600000).toISOString(),
    };
  }

  async uploadComplete(projectId: string, userId: string) {
    const project = await this.prisma.project.findUnique({
      where: { id: projectId },
    });

    if (!project || project.userId !== userId) {
      throw new NotFoundException('Project not found');
    }

    // Update status and create proxy job
    const updated = await this.prisma.project.update({
      where: { id: projectId },
      data: { status: ProjectStatus.PROCESSING },
    });

    const job = await this.jobsService.createProxyJob({
      userId,
      projectId,
      inputKey: project.originalKey!,
    });

    return {
      project: this.formatProject(updated),
      job: this.jobsService.formatJob(job),
    };
  }

  async update(id: string, userId: string, data: { title?: string }) {
    const project = await this.prisma.project.findUnique({ where: { id } });

    if (!project || project.userId !== userId) {
      throw new NotFoundException('Project not found');
    }

    const updated = await this.prisma.project.update({
      where: { id },
      data: { title: data.title },
    });

    return this.formatProject(updated);
  }

  async delete(id: string, userId: string) {
    const project = await this.prisma.project.findUnique({ where: { id } });

    if (!project || project.userId !== userId) {
      throw new NotFoundException('Project not found');
    }

    await this.prisma.project.delete({ where: { id } });

    // TODO: Delete files from object storage

    return { deleted: true };
  }

  async autoClip(id: string, userId: string, options?: { maxClips?: number; minScore?: number }) {
    const project = await this.prisma.project.findUnique({ where: { id } });

    if (!project || project.userId !== userId) {
      throw new NotFoundException('Project not found');
    }

    if (project.status !== ProjectStatus.READY) {
      throw new ForbiddenException('Project must be in READY status to auto-clip');
    }

    if (!project.originalKey) {
      throw new ForbiddenException('No video file found for this project');
    }

    // Create auto-clip job
    const job = await this.jobsService.create({
      userId,
      projectId: id,
      type: 'AUTOCLIP' as any,
      inputData: {
        videoPath: `/tmp/autoclip/${project.originalKey}`,
        maxClips: options?.maxClips || 10,
        minScore: options?.minScore || 40,
      },
    });

    return {
      message: 'Auto-clip job started',
      jobId: job.id,
    };
  }

  private formatProject(project: any) {
    return {
      id: project.id,
      title: project.title,
      source_type: project.sourceType.toLowerCase(),
      source_url: project.sourceUrl,
      status: project.status.toLowerCase(),
      duration_seconds: project.durationSeconds,
      width: project.width,
      height: project.height,
      fps: project.fps,
      file_size_bytes: project.fileSizeBytes ? Number(project.fileSizeBytes) : null,
      thumbnail_url: project.thumbnailKey
        ? `https://objectstorage.us-ashburn-1.oraclecloud.com/${project.thumbnailKey}`
        : null,
      proxy_url: project.proxyKey
        ? `https://objectstorage.us-ashburn-1.oraclecloud.com/${project.proxyKey}`
        : null,
      delete_at: project.deleteAt?.toISOString(),
      created_at: project.createdAt.toISOString(),
      updated_at: project.updatedAt.toISOString(),
      clips: project.clips?.map((clip: any) => ({
        id: clip.id,
        title: clip.title,
        start_time: clip.startTime,
        end_time: clip.endTime,
        aspect_ratio: clip.aspectRatio,
      })),
    };
  }
}
