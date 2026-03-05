import { IsArray, ValidateNested, IsNumber, IsString, IsOptional } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

class WordTimestamp {
  @ApiProperty()
  @IsString()
  word: string;

  @ApiProperty()
  @IsNumber()
  start: number;

  @ApiProperty()
  @IsNumber()
  end: number;
}

class CaptionSegment {
  @ApiProperty({ example: 0.0 })
  @IsNumber()
  start_time: number;

  @ApiProperty({ example: 2.5 })
  @IsNumber()
  end_time: number;

  @ApiProperty({ example: 'Hello everyone' })
  @IsString()
  text: string;

  @ApiPropertyOptional({ type: [WordTimestamp] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => WordTimestamp)
  words?: WordTimestamp[];
}

export class UpdateCaptionsDto {
  @ApiProperty({ type: [CaptionSegment] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CaptionSegment)
  captions: CaptionSegment[];
}
