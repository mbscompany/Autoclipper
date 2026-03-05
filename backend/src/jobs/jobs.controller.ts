import { Controller, Get, Param, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { JobsService } from './jobs.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';

@ApiTags('jobs')
@Controller('jobs')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class JobsController {
  constructor(private jobsService: JobsService) {}

  @Get()
  @ApiOperation({ summary: 'List recent jobs' })
  async findAll(@CurrentUser() user: any, @Query('limit') limit?: number) {
    return this.jobsService.findAll(user.id, { limit });
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get job status' })
  async findOne(@CurrentUser() user: any, @Param('id') id: string) {
    return { job: await this.jobsService.findOne(id, user.id) };
  }
}
