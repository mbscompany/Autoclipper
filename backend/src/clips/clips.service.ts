import { Injectable, NotFoundException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateClipDto } from './dto/create-clip.dto';
import { UpdateClipDto } from './dto/update-clip.dto';

@Injectable()
export class ClipsService {
  constructor(private prisma: PrismaService) {}

  async findByProject(projectId: string, userId: string) {
    const project = await this.prisma.project.findUnique({
      where: { id: projectId },
    });

    if (!project || project.userId !== userId) {
      throw new NotFoundException('Project not found');
    }

    const clips = await this.prisma.clip.findMany({
      where: { projectId },
      orderBy: { orderIndex: 'asc' },
      include: {
        captions: {
          orderBy: { orderIndex: 'asc' },
        },
      },
    });

    return clips.map(this.formatClip);
  }

  async findOne(id: string, userId: string) {
    const clip = await this.prisma.clip.findUnique({
      where: { id },
      include: {
        captions: {
          orderBy: { orderIndex: 'asc' },
        },
      },
    });

    if (!clip || clip.userId !== userId) {
      throw new NotFoundException('Clip not found');
    }

    return this.formatClip(clip);
  }

  async create(projectId: string, userId: string, dto: CreateClipDto) {
    const project = await this.prisma.project.findUnique({
      where: { id: projectId },
    });

    if (!project || project.userId !== userId) {
      throw new NotFoundException('Project not found');
    }

    // Get next order index
    const lastClip = await this.prisma.clip.findFirst({
      where: { projectId },
      orderBy: { orderIndex: 'desc' },
    });
    const orderIndex = (lastClip?.orderIndex ?? -1) + 1;

    const clip = await this.prisma.clip.create({
      data: {
        projectId,
        userId,
        title: dto.title,
        startTime: dto.start_time,
        endTime: dto.end_time,
        aspectRatio: dto.aspect_ratio || '9:16',
        cropX: dto.crop_x ?? 0.5,
        cropY: dto.crop_y ?? 0.5,
        zoom: dto.zoom ?? 1.0,
        orderIndex,
      },
    });

    return { clip: this.formatClip(clip) };
  }

  async update(id: string, userId: string, dto: UpdateClipDto) {
    const clip = await this.prisma.clip.findUnique({ where: { id } });

    if (!clip || clip.userId !== userId) {
      throw new NotFoundException('Clip not found');
    }

    const updated = await this.prisma.clip.update({
      where: { id },
      data: {
        title: dto.title,
        startTime: dto.start_time,
        endTime: dto.end_time,
        aspectRatio: dto.aspect_ratio,
        cropX: dto.crop_x,
        cropY: dto.crop_y,
        zoom: dto.zoom,
      },
    });

    return this.formatClip(updated);
  }

  async delete(id: string, userId: string) {
    const clip = await this.prisma.clip.findUnique({ where: { id } });

    if (!clip || clip.userId !== userId) {
      throw new NotFoundException('Clip not found');
    }

    await this.prisma.clip.delete({ where: { id } });

    return { deleted: true };
  }

  private formatClip(clip: any) {
    return {
      id: clip.id,
      project_id: clip.projectId,
      title: clip.title,
      start_time: clip.startTime,
      end_time: clip.endTime,
      aspect_ratio: clip.aspectRatio,
      crop_x: clip.cropX,
      crop_y: clip.cropY,
      zoom: clip.zoom,
      order_index: clip.orderIndex,
      created_at: clip.createdAt.toISOString(),
      updated_at: clip.updatedAt.toISOString(),
      captions: clip.captions?.map((c: any) => ({
        id: c.id,
        start_time: c.startTime,
        end_time: c.endTime,
        text: c.text,
        words: c.wordTimestamps,
      })),
    };
  }
}
