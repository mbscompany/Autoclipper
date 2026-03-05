import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { JobsService } from '../jobs/jobs.service';
import { Tier } from '@prisma/client';

const TIER_PRIORITIES: Record<string, number> = {
  FREE: 0,
  PRO: 1,
  BUSINESS: 2,
};

@Injectable()
export class CaptionsService {
  constructor(
    private prisma: PrismaService,
    private jobsService: JobsService,
  ) {}

  async findByClip(clipId: string, userId: string) {
    const clip = await this.prisma.clip.findUnique({
      where: { id: clipId },
      include: { captions: { orderBy: { orderIndex: 'asc' } } },
    });

    if (!clip || clip.userId !== userId) {
      throw new NotFoundException('Clip not found');
    }

    return {
      captions: clip.captions.map(this.formatCaption),
    };
  }

  async generate(clipId: string, userId: string, userTier: Tier, language?: string) {
    const clip = await this.prisma.clip.findUnique({
      where: { id: clipId },
      include: { project: true },
    });

    if (!clip || clip.userId !== userId) {
      throw new NotFoundException('Clip not found');
    }

    if (!clip.project.originalKey) {
      throw new NotFoundException('Original video not found');
    }

    // Create transcription job
    const job = await this.jobsService.createTranscribeJob({
      userId,
      projectId: clip.projectId,
      clipId,
      inputKey: clip.project.originalKey,
      startTime: clip.startTime,
      endTime: clip.endTime,
      language,
      priority: TIER_PRIORITIES[userTier],
    });

    return {
      job: this.jobsService.formatJob(job),
    };
  }

  async updateCaptions(
    clipId: string,
    userId: string,
    captions: Array<{
      start_time: number;
      end_time: number;
      text: string;
      words?: Array<{ word: string; start: number; end: number }>;
    }>,
  ) {
    const clip = await this.prisma.clip.findUnique({ where: { id: clipId } });

    if (!clip || clip.userId !== userId) {
      throw new NotFoundException('Clip not found');
    }

    // Delete existing captions
    await this.prisma.caption.deleteMany({ where: { clipId } });

    // Create new captions
    const created = await Promise.all(
      captions.map((caption, index) =>
        this.prisma.caption.create({
          data: {
            clipId,
            startTime: caption.start_time,
            endTime: caption.end_time,
            text: caption.text,
            wordTimestamps: caption.words || undefined,
            orderIndex: index,
          },
        }),
      ),
    );

    return {
      captions: created.map(this.formatCaption),
    };
  }

  private formatCaption(caption: any) {
    return {
      id: caption.id,
      start_time: caption.startTime,
      end_time: caption.endTime,
      text: caption.text,
      words: caption.wordTimestamps,
      style: caption.style,
    };
  }
}
