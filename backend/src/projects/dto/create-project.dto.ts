import { IsString, IsOptional, IsIn, IsUrl } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateProjectDto {
  @ApiPropertyOptional({ example: 'My TikTok Clips' })
  @IsOptional()
  @IsString()
  title?: string;

  @ApiProperty({ enum: ['upload', 'url'] })
  @IsIn(['upload', 'url'])
  source_type: 'upload' | 'url';

  @ApiPropertyOptional({ example: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ' })
  @IsOptional()
  @IsUrl()
  source_url?: string;
}
