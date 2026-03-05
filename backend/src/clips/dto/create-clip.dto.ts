import { IsString, IsNumber, IsOptional, Min } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateClipDto {
  @ApiPropertyOptional({ example: 'Intro Clip' })
  @IsOptional()
  @IsString()
  title?: string;

  @ApiProperty({ example: 10.5 })
  @IsNumber()
  @Min(0)
  start_time: number;

  @ApiProperty({ example: 45.2 })
  @IsNumber()
  @Min(0)
  end_time: number;

  @ApiPropertyOptional({ enum: ['9:16', '1:1', '16:9'], default: '9:16' })
  @IsOptional()
  @IsString()
  aspect_ratio?: string;

  @ApiPropertyOptional({ example: 0.5, minimum: 0, maximum: 1 })
  @IsOptional()
  @IsNumber()
  crop_x?: number;

  @ApiPropertyOptional({ example: 0.5, minimum: 0, maximum: 1 })
  @IsOptional()
  @IsNumber()
  crop_y?: number;

  @ApiPropertyOptional({ example: 1.0, minimum: 0.5, maximum: 3 })
  @IsOptional()
  @IsNumber()
  zoom?: number;
}
