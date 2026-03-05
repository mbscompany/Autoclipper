import { IsString, IsNumber, IsPositive } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class GetUploadUrlDto {
  @ApiProperty({ example: 'video.mp4' })
  @IsString()
  filename: string;

  @ApiProperty({ example: 'video/mp4' })
  @IsString()
  content_type: string;

  @ApiProperty({ example: 104857600 })
  @IsNumber()
  @IsPositive()
  file_size: number;
}
