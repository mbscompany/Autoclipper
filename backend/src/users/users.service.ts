import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

interface CreateUserData {
  email: string;
  passwordHash: string;
  displayName?: string;
}

@Injectable()
export class UsersService {
  constructor(private prisma: PrismaService) {}

  async findById(id: string) {
    return this.prisma.user.findUnique({
      where: { id },
    });
  }

  async findByEmail(email: string) {
    return this.prisma.user.findUnique({
      where: { email },
    });
  }

  async create(data: CreateUserData) {
    return this.prisma.user.create({
      data: {
        email: data.email,
        passwordHash: data.passwordHash,
        displayName: data.displayName,
        exportsResetAt: new Date(),
      },
    });
  }

  async update(id: string, data: Partial<{
    displayName: string;
    avatarUrl: string;
    tier: 'FREE' | 'PRO' | 'BUSINESS';
    exportsToday: number;
    exportsResetAt: Date;
    storageUsedBytes: bigint;
  }>) {
    return this.prisma.user.update({
      where: { id },
      data,
    });
  }

  async incrementExportsToday(id: string) {
    const user = await this.prisma.user.findUnique({ where: { id } });
    if (!user) return null;

    // Reset if new day
    const now = new Date();
    if (user.exportsResetAt && user.exportsResetAt < now) {
      return this.prisma.user.update({
        where: { id },
        data: {
          exportsToday: 1,
          exportsResetAt: new Date(now.setHours(24, 0, 0, 0)),
        },
      });
    }

    return this.prisma.user.update({
      where: { id },
      data: {
        exportsToday: { increment: 1 },
      },
    });
  }

  async updateStorageUsed(id: string, bytesChange: bigint) {
    return this.prisma.user.update({
      where: { id },
      data: {
        storageUsedBytes: { increment: bytesChange },
      },
    });
  }
}
