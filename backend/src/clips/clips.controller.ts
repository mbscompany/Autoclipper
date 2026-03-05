import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  UseGuards,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { ClipsService } from './clips.service';
import { CreateClipDto } from './dto/create-clip.dto';
import { UpdateClipDto } from './dto/update-clip.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';

@ApiTags('clips')
@Controller()
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class ClipsController {
  constructor(private clipsService: ClipsService) {}

  @Get('projects/:projectId/clips')
  @ApiOperation({ summary: 'List clips in a project' })
  async findByProject(
    @CurrentUser() user: any,
    @Param('projectId') projectId: string,
  ) {
    return this.clipsService.findByProject(projectId, user.id);
  }

  @Post('projects/:projectId/clips')
  @ApiOperation({ summary: 'Create a new clip' })
  async create(
    @CurrentUser() user: any,
    @Param('projectId') projectId: string,
    @Body() dto: CreateClipDto,
  ) {
    return this.clipsService.create(projectId, user.id, dto);
  }

  @Get('clips/:id')
  @ApiOperation({ summary: 'Get clip details' })
  async findOne(@CurrentUser() user: any, @Param('id') id: string) {
    return this.clipsService.findOne(id, user.id);
  }

  @Patch('clips/:id')
  @ApiOperation({ summary: 'Update clip' })
  async update(
    @CurrentUser() user: any,
    @Param('id') id: string,
    @Body() dto: UpdateClipDto,
  ) {
    return this.clipsService.update(id, user.id, dto);
  }

  @Delete('clips/:id')
  @ApiOperation({ summary: 'Delete clip' })
  async delete(@CurrentUser() user: any, @Param('id') id: string) {
    return this.clipsService.delete(id, user.id);
  }
}
