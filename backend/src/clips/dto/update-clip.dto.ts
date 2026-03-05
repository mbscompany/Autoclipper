import { IsString, IsNumber, IsOptional, Min } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class UpdateClipDto {
  @ApiPropertyOptional({ example: 'Updated Title' })
  @IsOptional()
  @IsString()
  title?: string;

  @ApiPropertyOptional({ example: 10.5 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  start_time?: number;

  @ApiPropertyOptional({ example: 45.2 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  end_time?: number;

  @ApiPropertyOptional({ enum: ['9:16', '1:1', '16:9'] })
  @IsOptional()
  @IsString()
  aspect_ratio?: string;

  @ApiPropertyOptional({ example: 0.5 })
  @IsOptional()
  @IsNumber()
  crop_x?: number;

  @ApiPropertyOptional({ example: 0.5 })
  @IsOptional()
  @IsNumber()
  crop_y?: number;

  @ApiPropertyOptional({ example: 1.0 })
  @IsOptional()
  @IsNumber()
  zoom?: number;
}
