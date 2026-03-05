import {
  Controller,
  Get,
  Post,
  Delete,
  Body,
  Param,
  UseGuards,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { ExportsService } from './exports.service';
import { CreateExportDto } from './dto/create-export.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';

@ApiTags('exports')
@Controller()
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class ExportsController {
  constructor(private exportsService: ExportsService) {}

  @Get('exports')
  @ApiOperation({ summary: 'List all exports' })
  async findAll(@CurrentUser() user: any) {
    return this.exportsService.findAll(user.id);
  }

  @Post('clips/:clipId/export')
  @ApiOperation({ summary: 'Create an export from a clip' })
  async create(
    @CurrentUser() user: any,
    @Param('clipId') clipId: string,
    @Body() dto: CreateExportDto,
  ) {
    return this.exportsService.create(clipId, user.id, user.tier, dto);
  }

  @Get('exports/:id')
  @ApiOperation({ summary: 'Get export details' })
  async findOne(@CurrentUser() user: any, @Param('id') id: string) {
    return this.exportsService.findOne(id, user.id);
  }

  @Get('exports/:id/download')
  @ApiOperation({ summary: 'Get download URL for export' })
  async getDownloadUrl(@CurrentUser() user: any, @Param('id') id: string) {
    return this.exportsService.getDownloadUrl(id, user.id);
  }

  @Delete('exports/:id')
  @ApiOperation({ summary: 'Delete export' })
  async delete(@CurrentUser() user: any, @Param('id') id: string) {
    return this.exportsService.delete(id, user.id);
  }
}
