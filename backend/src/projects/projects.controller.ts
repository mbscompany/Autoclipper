import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { ProjectsService } from './projects.service';
import { CreateProjectDto } from './dto/create-project.dto';
import { UpdateProjectDto } from './dto/update-project.dto';
import { GetUploadUrlDto } from './dto/get-upload-url.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';

@ApiTags('projects')
@Controller('projects')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class ProjectsController {
  constructor(private projectsService: ProjectsService) {}

  @Get()
  @ApiOperation({ summary: 'List all projects' })
  async findAll(
    @CurrentUser() user: any,
    @Query('page') page?: number,
    @Query('limit') limit?: number,
    @Query('status') status?: string,
  ) {
    return this.projectsService.findAll(user.id, {
      page,
      limit,
      status: status?.toUpperCase() as any,
    });
  }

  @Post()
  @ApiOperation({ summary: 'Create a new project from URL' })
  async create(@CurrentUser() user: any, @Body() dto: CreateProjectDto) {
    return this.projectsService.create(user.id, dto, user.tier);
  }

  @Post('upload')
  @ApiOperation({ summary: 'Get presigned URL for direct upload' })
  async getUploadUrl(@CurrentUser() user: any, @Body() dto: GetUploadUrlDto) {
    return this.projectsService.getUploadUrl(user.id, dto);
  }

  @Post(':id/upload-complete')
  @ApiOperation({ summary: 'Notify that upload is complete' })
  async uploadComplete(@CurrentUser() user: any, @Param('id') id: string) {
    return this.projectsService.uploadComplete(id, user.id);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get project details' })
  async findOne(@CurrentUser() user: any, @Param('id') id: string) {
    return this.projectsService.findOne(id, user.id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update project' })
  async update(
    @CurrentUser() user: any,
    @Param('id') id: string,
    @Body() dto: UpdateProjectDto,
  ) {
    return this.projectsService.update(id, user.id, dto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete project' })
  async delete(@CurrentUser() user: any, @Param('id') id: string) {
    return this.projectsService.delete(id, user.id);
  }

  @Post(':id/auto-clip')
  @ApiOperation({ summary: 'Automatically generate clips using AI' })
  async autoClip(
    @CurrentUser() user: any,
    @Param('id') id: string,
    @Body() options?: { maxClips?: number; minScore?: number },
  ) {
    return this.projectsService.autoClip(id, user.id, options);
  }
}
