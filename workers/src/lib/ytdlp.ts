import { spawn } from 'node:child_process';
import path from 'node:path';
import fs from 'node:fs/promises';
import { config } from './config';
import { logger } from './logger';

interface DownloadResult {
  filePath: string;
  title: string;
  duration: number;
  thumbnail?: string;
}

interface VideoInfo {
  title: string;
  duration: number;
  thumbnail?: string;
  formats: any[];
}

/**
 * Get video information without downloading
 */
export async function getVideoInfo(url: string): Promise<VideoInfo> {
  return new Promise((resolve, reject) => {
    const args = [
      '--dump-json',
      '--no-download',
      url,
    ];

    if (config.ytdlp.cookiesFile) {
      args.unshift('--cookies', config.ytdlp.cookiesFile);
    }

    const proc = spawn(config.ytdlp.path, args);
    let stdout = '';
    let stderr = '';

    proc.stdout.on('data', (data) => {
      stdout += data.toString();
    });

    proc.stderr.on('data', (data) => {
      stderr += data.toString();
    });

    proc.on('close', (code) => {
      if (code !== 0) {
        logger.error('yt-dlp info failed', { stderr });
        reject(new Error(`yt-dlp exited with code ${code}: ${stderr}`));
        return;
      }

      try {
        const info = JSON.parse(stdout);
        resolve({
          title: info.title || 'Untitled',
          duration: info.duration || 0,
          thumbnail: info.thumbnail,
          formats: info.formats || [],
        });
      } catch (err) {
        reject(new Error('Failed to parse video info'));
      }
    });
  });
}

/**
 * Download video from URL
 */
export async function downloadVideo(
  url: string,
  outputDir: string,
  jobId: string
): Promise<DownloadResult> {
  // Get video info first
  const info = await getVideoInfo(url);
  
  const outputPath = path.join(outputDir, `${jobId}.%(ext)s`);
  
  return new Promise((resolve, reject) => {
    const args = [
      '-f', 'bestvideo[ext=mp4]+bestaudio[ext=m4a]/best[ext=mp4]/best',
      '-o', outputPath,
      '--merge-output-format', 'mp4',
      '--no-playlist',
      '--no-part',
      url,
    ];

    if (config.ytdlp.cookiesFile) {
      args.unshift('--cookies', config.ytdlp.cookiesFile);
    }

    logger.info('Starting download', { url, outputPath });

    const proc = spawn(config.ytdlp.path, args);
    let stderr = '';

    proc.stderr.on('data', (data) => {
      stderr += data.toString();
      // Log progress
      const progressMatch = data.toString().match(/(\d+\.?\d*)%/);
      if (progressMatch) {
        logger.debug('Download progress', { progress: progressMatch[1] });
      }
    });

    proc.on('close', async (code) => {
      if (code !== 0) {
        logger.error('Download failed', { stderr });
        reject(new Error(`yt-dlp exited with code ${code}: ${stderr}`));
        return;
      }

      // Find the downloaded file
      const files = await fs.readdir(outputDir);
      const downloadedFile = files.find((f) => f.startsWith(jobId) && f.endsWith('.mp4'));
      
      if (!downloadedFile) {
        reject(new Error('Downloaded file not found'));
        return;
      }

      const filePath = path.join(outputDir, downloadedFile);
      logger.info('Download complete', { filePath });

      resolve({
        filePath,
        title: info.title,
        duration: info.duration,
        thumbnail: info.thumbnail,
      });
    });
  });
}
