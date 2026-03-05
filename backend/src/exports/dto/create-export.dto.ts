import { IsString, IsBoolean, IsOptional } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class CreateExportDto {
  @ApiPropertyOptional({ example: '1080x1920', enum: ['1080x1920', '1080x1080', '1920x1080', '720x1280'] })
  @IsOptional()
  @IsString()
  resolution?: string;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  captions_burned?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  caption_style_id?: string;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  watermark_enabled?: boolean;
}
