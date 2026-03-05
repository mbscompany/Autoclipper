import {
  Controller,
  Get,
  Post,
  Put,
  Body,
  Param,
  UseGuards,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { CaptionsService } from './captions.service';
import { GenerateCaptionsDto } from './dto/generate-captions.dto';
import { UpdateCaptionsDto } from './dto/update-captions.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';

@ApiTags('captions')
@Controller('clips/:clipId/captions')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class CaptionsController {
  constructor(private captionsService: CaptionsService) {}

  @Get()
  @ApiOperation({ summary: 'Get captions for a clip' })
  async findByClip(@CurrentUser() user: any, @Param('clipId') clipId: string) {
    return this.captionsService.findByClip(clipId, user.id);
  }

  @Post('generate')
  @ApiOperation({ summary: 'Generate auto-captions using AI' })
  async generate(
    @CurrentUser() user: any,
    @Param('clipId') clipId: string,
    @Body() dto: GenerateCaptionsDto,
  ) {
    return this.captionsService.generate(clipId, user.id, user.tier, dto.language);
  }

  @Put()
  @ApiOperation({ summary: 'Update all captions for a clip' })
  async update(
    @CurrentUser() user: any,
    @Param('clipId') clipId: string,
    @Body() dto: UpdateCaptionsDto,
  ) {
    return this.captionsService.updateCaptions(clipId, user.id, dto.captions);
  }
}
