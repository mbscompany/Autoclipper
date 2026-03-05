import { IsString, IsOptional } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class GenerateCaptionsDto {
  @ApiPropertyOptional({ example: 'en', description: 'Language code or "auto"' })
  @IsOptional()
  @IsString()
  language?: string;
}
