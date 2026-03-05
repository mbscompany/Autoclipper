import ffmpeg from 'fluent-ffmpeg';
import path from 'node:path';
import { config } from './config';
import { logger } from './logger';
import ffmpegInstaller from '@ffmpeg-installer/ffmpeg';
import ffprobeInstaller from '@ffprobe-installer/ffprobe';

// Configure FFmpeg paths
ffmpeg.setFfmpegPath(config.ffmpeg.path || ffmpegInstaller.path || 'ffmpeg');
ffmpeg.setFfprobePath(config.ffmpeg.ffprobePath || ffprobeInstaller.path || 'ffprobe');

export interface VideoMetadata {
  duration: number;
  width: number;
  height: number;
  fps: number;
  codec: string;
  bitrate: number;
}

export interface ProxyOptions {
  maxWidth?: number;
  maxHeight?: number;
  crf?: number;
  preset?: string;
}

export interface ClipOptions {
  startTime: number;
  endTime: number;
  aspectRatio?: '9:16' | '16:9' | '1:1' | '4:5';
  quality?: '1080p' | '720p' | '480p';
  withCaptions?: boolean;
  captionsPath?: string;
  watermark?: string;
}

/**
 * Get video metadata using ffprobe
 */
export function getVideoMetadata(inputPath: string): Promise<VideoMetadata> {
  return new Promise((resolve, reject) => {
    ffmpeg.ffprobe(inputPath, (err, metadata) => {
      if (err) {
        reject(err);
        return;
      }

      const videoStream = metadata.streams.find((s) => s.codec_type === 'video');
      if (!videoStream) {
        reject(new Error('No video stream found'));
        return;
      }

      const fps = videoStream.r_frame_rate
        ? eval(videoStream.r_frame_rate)
        : 30;

      resolve({
        duration: metadata.format.duration || 0,
        width: videoStream.width || 1920,
        height: videoStream.height || 1080,
        fps,
        codec: videoStream.codec_name || 'unknown',
        bitrate: metadata.format.bit_rate ? parseInt(String(metadata.format.bit_rate), 10) : 0,
      });
    });
  });
}

/**
 * Create a lower-resolution proxy for editing
 */
export function createProxy(
  inputPath: string,
  outputPath: string,
  options: ProxyOptions = {}
): Promise<void> {
  const { maxWidth = 1280, maxHeight = 720, crf = 28, preset = 'fast' } = options;

  return new Promise((resolve, reject) => {
    logger.info('Creating proxy', { inputPath, outputPath });

    ffmpeg(inputPath)
      .videoCodec('libx264')
      .audioCodec('aac')
      .outputOptions([
        `-vf scale='min(${maxWidth},iw)':'-2'`,
        `-crf ${crf}`,
        `-preset ${preset}`,
        '-movflags +faststart',
      ])
      .on('start', (cmd) => {
        logger.debug('FFmpeg command', { cmd });
      })
      .on('progress', (progress) => {
        logger.debug('Proxy progress', { percent: progress.percent });
      })
      .on('end', () => {
        logger.info('Proxy created', { outputPath });
        resolve();
      })
      .on('error', (err) => {
        logger.error('Proxy creation failed', { error: err.message });
        reject(err);
      })
      .save(outputPath);
  });
}

/**
 * Export a clip with optional captions and watermark
 */
export function exportClip(
  inputPath: string,
  outputPath: string,
  options: ClipOptions
): Promise<void> {
  const {
    startTime,
    endTime,
    aspectRatio = '9:16',
    quality = '1080p',
    withCaptions = false,
    captionsPath,
    watermark,
  } = options;

  // Calculate dimensions based on aspect ratio and quality
  const dimensions = getExportDimensions(aspectRatio, quality);
  const duration = endTime - startTime;

  return new Promise((resolve, reject) => {
    logger.info('Exporting clip', { inputPath, outputPath, options });

    let command = ffmpeg(inputPath)
      .setStartTime(startTime)
      .setDuration(duration)
      .videoCodec('libx264')
      .audioCodec('aac')
      .audioBitrate('192k');

    // Build filter complex
    const filters: string[] = [];

    // Scale and pad/crop to target aspect ratio
    filters.push(buildAspectRatioFilter(dimensions.width, dimensions.height));

    // Add captions if requested
    if (withCaptions && captionsPath) {
      filters.push(`subtitles='${captionsPath.replace(/'/g, "'\\''")}'`);
    }

    // Add watermark if requested
    if (watermark) {
      // Watermark in bottom-left corner
      filters.push(`drawtext=text='${watermark}':fontsize=24:fontcolor=white@0.5:x=10:y=h-th-10`);
    }

    command = command.outputOptions([
      `-vf ${filters.join(',')}`,
      '-crf 18',
      '-preset medium',
      '-movflags +faststart',
    ]);

    command
      .on('start', (cmd) => {
        logger.debug('FFmpeg export command', { cmd });
      })
      .on('progress', (progress) => {
        logger.debug('Export progress', { percent: progress.percent });
      })
      .on('end', () => {
        logger.info('Clip exported', { outputPath });
        resolve();
      })
      .on('error', (err) => {
        logger.error('Export failed', { error: err.message });
        reject(err);
      })
      .save(outputPath);
  });
}

/**
 * Extract audio for transcription
 */
export function extractAudio(inputPath: string, outputPath: string): Promise<void> {
  return new Promise((resolve, reject) => {
    logger.info('Extracting audio', { inputPath, outputPath });

    ffmpeg(inputPath)
      .noVideo()
      .audioCodec('pcm_s16le')
      .audioFrequency(16000)
      .audioChannels(1)
      .on('end', () => {
        logger.info('Audio extracted', { outputPath });
        resolve();
      })
      .on('error', (err) => {
        logger.error('Audio extraction failed', { error: err.message });
        reject(err);
      })
      .save(outputPath);
  });
}

function getExportDimensions(
  aspectRatio: string,
  quality: string
): { width: number; height: number } {
  const qualityMap: Record<string, number> = {
    '1080p': 1080,
    '720p': 720,
    '480p': 480,
  };

  const baseHeight = qualityMap[quality] || 1080;

  switch (aspectRatio) {
    case '9:16':
      return { width: Math.round(baseHeight * (9 / 16)), height: baseHeight };
    case '1:1':
      return { width: baseHeight, height: baseHeight };
    case '4:5':
      return { width: Math.round(baseHeight * (4 / 5)), height: baseHeight };
    case '16:9':
    default:
      return { width: Math.round(baseHeight * (16 / 9)), height: baseHeight };
  }
}

function buildAspectRatioFilter(targetWidth: number, targetHeight: number): string {
  // Scale to fit while maintaining aspect ratio, then pad to exact dimensions
  return `scale=${targetWidth}:${targetHeight}:force_original_aspect_ratio=decrease,pad=${targetWidth}:${targetHeight}:(ow-iw)/2:(oh-ih)/2:black`;
}
