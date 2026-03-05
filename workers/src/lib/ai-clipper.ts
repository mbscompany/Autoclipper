import { execSync, exec } from 'child_process';
import { promisify } from 'util';
import * as fs from 'fs';
import * as path from 'path';
import { config } from './config';
import { logger } from './logger';
import OpenAI from 'openai';

const execAsync = promisify(exec);

// Initialize OpenAI client for Whisper API
const openai = config.openai.apiKey ? new OpenAI({ apiKey: config.openai.apiKey }) : null;

export interface TranscriptSegment {
  start: number;
  end: number;
  text: string;
}

export interface ClipSegment {
  start: number;
  end: number;
  title: string;
  score: number; // Engagement score 0-100
  reason: string;
}

export interface EngagementSignal {
  timestamp: number;
  type: 'audio_peak' | 'silence' | 'scene_change' | 'topic_shift';
  strength: number; // 0-1
}

export interface AutoClipResult {
  clips: ClipSegment[];
  totalDuration: number;
  transcript: TranscriptSegment[];
}

const MAX_CLIP_DURATION = 180; // 3 minutes in seconds
const MIN_CLIP_DURATION = 15; // Minimum 15 seconds

/**
 * AI Auto-Clipper: Analyzes video and automatically generates clips
 * Uses: Transcript analysis, engagement signals, scene detection
 */
export class AIClipper {
  private videoPath: string;
  private outputDir: string;

  constructor(videoPath: string, outputDir: string) {
    this.videoPath = videoPath;
    this.outputDir = outputDir;
  }

  /**
   * Main entry point: Analyze video and generate clip segments
   */
  async analyze(): Promise<AutoClipResult> {
    logger.info('Starting AI video analysis', { videoPath: this.videoPath });

    // Get video duration
    const totalDuration = await this.getVideoDuration();
    logger.info('Video duration', { totalDuration });

    // Step 1: Transcribe the video
    const transcript = await this.transcribeVideo();
    logger.info('Transcription complete', { segments: transcript.length });

    // Step 2: Detect engagement signals (audio peaks, scene changes)
    const engagementSignals = await this.detectEngagementSignals();
    logger.info('Engagement signals detected', { count: engagementSignals.length });

    // Step 3: Analyze transcript to find topic segments
    const topicSegments = await this.analyzeTopics(transcript);
    logger.info('Topic segments identified', { count: topicSegments.length });

    // Step 4: Combine signals and generate optimal clips
    const clips = this.generateClips(transcript, topicSegments, engagementSignals, totalDuration);
    logger.info('Clips generated', { count: clips.length });

    return {
      clips,
      totalDuration,
      transcript,
    };
  }

  /**
   * Get video duration using FFprobe
   */
  private async getVideoDuration(): Promise<number> {
    const cmd = `ffprobe -v error -show_entries format=duration -of default=noprint_wrappers=1:nokey=1 "${this.videoPath}"`;
    const { stdout } = await execAsync(cmd);
    return parseFloat(stdout.trim());
  }

  /**
   * Transcribe video using Whisper (API or local)
   */
  private async transcribeVideo(): Promise<TranscriptSegment[]> {
    const audioPath = path.join(this.outputDir, 'audio.mp3');
    
    // Extract audio as MP3 (smaller for API upload)
    await execAsync(
      `ffmpeg -i "${this.videoPath}" -vn -acodec libmp3lame -ar 16000 -ac 1 -b:a 64k "${audioPath}" -y`
    );

    // Use OpenAI Whisper API if configured
    if (config.whisper.useApi && openai) {
      logger.info('Using OpenAI Whisper API for transcription');
      return this.transcribeWithAPI(audioPath);
    }

    // Fallback to local Whisper
    logger.info('Using local Whisper for transcription');
    await execAsync(
      `whisper "${audioPath}" --model ${config.whisper.model} --output_format json --output_dir "${this.outputDir}" --fp16 False`
    );

    // Parse Whisper output
    const transcriptPath = audioPath.replace('.mp3', '.json');
    if (!fs.existsSync(transcriptPath)) {
      // Try alternate path
      const altPath = path.join(this.outputDir, 'audio.json');
      if (fs.existsSync(altPath)) {
        return this.parseWhisperOutput(altPath);
      }
      throw new Error('Transcript file not found');
    }

    return this.parseWhisperOutput(transcriptPath);
  }

  /**
   * Parse Whisper JSON output
   */
  private parseWhisperOutput(jsonPath: string): TranscriptSegment[] {
    const data = JSON.parse(fs.readFileSync(jsonPath, 'utf-8'));
    return (data.segments || []).map((seg: any) => ({
      start: seg.start,
      end: seg.end,
      text: seg.text.trim(),
    }));
  }

  /**
   * Transcribe using OpenAI Whisper API
   */
  private async transcribeWithAPI(audioPath: string): Promise<TranscriptSegment[]> {
    if (!openai) {
      throw new Error('OpenAI API key not configured');
    }

    // Check file size - API has 25MB limit
    const stats = fs.statSync(audioPath);
    const fileSizeMB = stats.size / (1024 * 1024);
    
    if (fileSizeMB > 25) {
      // Split audio into chunks for large files
      return this.transcribeLargeFile(audioPath);
    }

    const audioFile = fs.createReadStream(audioPath);
    
    const response = await openai.audio.transcriptions.create({
      file: audioFile,
      model: 'whisper-1',
      response_format: 'verbose_json',
      timestamp_granularities: ['segment'],
    });

    // Parse response into our format
    return (response.segments || []).map((seg: any) => ({
      start: seg.start,
      end: seg.end,
      text: seg.text.trim(),
    }));
  }

  /**
   * Handle large files by splitting into chunks
   */
  private async transcribeLargeFile(audioPath: string): Promise<TranscriptSegment[]> {
    const segments: TranscriptSegment[] = [];
    const chunkDuration = 600; // 10 minutes per chunk
    
    // Get audio duration
    const { stdout } = await execAsync(
      `ffprobe -v error -show_entries format=duration -of default=noprint_wrappers=1:nokey=1 "${audioPath}"`
    );
    const totalDuration = parseFloat(stdout.trim());
    const numChunks = Math.ceil(totalDuration / chunkDuration);

    for (let i = 0; i < numChunks; i++) {
      const startTime = i * chunkDuration;
      const chunkPath = path.join(this.outputDir, `chunk_${i}.mp3`);
      
      // Extract chunk
      await execAsync(
        `ffmpeg -i "${audioPath}" -ss ${startTime} -t ${chunkDuration} -c copy "${chunkPath}" -y`
      );

      // Transcribe chunk
      const chunkFile = fs.createReadStream(chunkPath);
      const response = await openai!.audio.transcriptions.create({
        file: chunkFile,
        model: 'whisper-1',
        response_format: 'verbose_json',
        timestamp_granularities: ['segment'],
      });

      // Add offset to timestamps and append
      const chunkSegments = (response.segments || []).map((seg: any) => ({
        start: seg.start + startTime,
        end: seg.end + startTime,
        text: seg.text.trim(),
      }));
      segments.push(...chunkSegments);

      // Clean up chunk
      fs.unlinkSync(chunkPath);
    }

    return segments;
  }

  /**
   * Detect engagement signals using FFmpeg audio analysis
   */
  private async detectEngagementSignals(): Promise<EngagementSignal[]> {
    const signals: EngagementSignal[] = [];

    // Detect audio peaks (loud moments)
    const audioPeaks = await this.detectAudioPeaks();
    signals.push(...audioPeaks);

    // Detect silence (potential segment boundaries)
    const silences = await this.detectSilences();
    signals.push(...silences);

    // Detect scene changes
    const sceneChanges = await this.detectSceneChanges();
    signals.push(...sceneChanges);

    return signals.sort((a, b) => a.timestamp - b.timestamp);
  }

  /**
   * Detect loud audio moments (engagement peaks)
   */
  private async detectAudioPeaks(): Promise<EngagementSignal[]> {
    try {
      const cmd = `ffmpeg -i "${this.videoPath}" -af "astats=metadata=1:reset=1,ametadata=print:key=lavfi.astats.Overall.RMS_level:file=-" -f null - 2>&1`;
      const { stdout } = await execAsync(cmd);
      
      const signals: EngagementSignal[] = [];
      const lines = stdout.split('\n');
      let currentTime = 0;
      const rmsValues: { time: number; rms: number }[] = [];

      for (const line of lines) {
        const timeMatch = line.match(/pts_time:(\d+\.?\d*)/);
        if (timeMatch) {
          currentTime = parseFloat(timeMatch[1]);
        }
        const rmsMatch = line.match(/RMS_level=(-?\d+\.?\d*)/);
        if (rmsMatch && !isNaN(currentTime)) {
          rmsValues.push({ time: currentTime, rms: parseFloat(rmsMatch[1]) });
        }
      }

      // Find peaks above average
      if (rmsValues.length > 0) {
        const avgRms = rmsValues.reduce((sum, v) => sum + v.rms, 0) / rmsValues.length;
        const threshold = avgRms + 6; // 6dB above average

        for (const val of rmsValues) {
          if (val.rms > threshold) {
            signals.push({
              timestamp: val.time,
              type: 'audio_peak',
              strength: Math.min(1, (val.rms - avgRms) / 12),
            });
          }
        }
      }

      return signals;
    } catch (error) {
      logger.warn('Failed to detect audio peaks', { error });
      return [];
    }
  }

  /**
   * Detect silence periods (natural segment boundaries)
   */
  private async detectSilences(): Promise<EngagementSignal[]> {
    try {
      const cmd = `ffmpeg -i "${this.videoPath}" -af "silencedetect=noise=-30dB:d=0.5" -f null - 2>&1`;
      const { stdout, stderr } = await execAsync(cmd);
      const output = stdout + stderr;

      const signals: EngagementSignal[] = [];
      const regex = /silence_end: (\d+\.?\d*)/g;
      let match;

      while ((match = regex.exec(output)) !== null) {
        signals.push({
          timestamp: parseFloat(match[1]),
          type: 'silence',
          strength: 0.8,
        });
      }

      return signals;
    } catch (error) {
      logger.warn('Failed to detect silences', { error });
      return [];
    }
  }

  /**
   * Detect scene changes using FFmpeg
   */
  private async detectSceneChanges(): Promise<EngagementSignal[]> {
    try {
      const cmd = `ffmpeg -i "${this.videoPath}" -filter:v "select='gt(scene,0.3)',showinfo" -f null - 2>&1`;
      const { stdout, stderr } = await execAsync(cmd);
      const output = stdout + stderr;

      const signals: EngagementSignal[] = [];
      const regex = /pts_time:(\d+\.?\d*)/g;
      let match;

      while ((match = regex.exec(output)) !== null) {
        signals.push({
          timestamp: parseFloat(match[1]),
          type: 'scene_change',
          strength: 0.7,
        });
      }

      return signals;
    } catch (error) {
      logger.warn('Failed to detect scene changes', { error });
      return [];
    }
  }

  /**
   * Analyze transcript to find topic segments using simple heuristics
   * (Can be enhanced with LLM API later)
   */
  private async analyzeTopics(transcript: TranscriptSegment[]): Promise<ClipSegment[]> {
    if (transcript.length === 0) {
      return [];
    }

    const segments: ClipSegment[] = [];
    let currentSegment: { start: number; end: number; texts: string[] } | null = null;

    // Group transcript into topic segments based on pauses and content
    for (let i = 0; i < transcript.length; i++) {
      const seg = transcript[i];
      const prevSeg = i > 0 ? transcript[i - 1] : null;

      // Start new segment if:
      // 1. First segment
      // 2. Long pause (> 2 seconds)
      // 3. Current segment is getting too long
      const longPause = prevSeg && (seg.start - prevSeg.end) > 2;
      const segmentTooLong = currentSegment && (seg.end - currentSegment.start) > MAX_CLIP_DURATION;

      if (!currentSegment || longPause || segmentTooLong) {
        // Save previous segment
        if (currentSegment && currentSegment.texts.length > 0) {
          const duration = currentSegment.end - currentSegment.start;
          if (duration >= MIN_CLIP_DURATION) {
            segments.push({
              start: currentSegment.start,
              end: currentSegment.end,
              title: this.generateTitle(currentSegment.texts.join(' ')),
              score: this.calculateEngagementScore(currentSegment.texts.join(' ')),
              reason: 'Topic segment detected from transcript',
            });
          }
        }

        // Start new segment
        currentSegment = {
          start: seg.start,
          end: seg.end,
          texts: [seg.text],
        };
      } else {
        // Continue current segment
        currentSegment.end = seg.end;
        currentSegment.texts.push(seg.text);
      }
    }

    // Don't forget the last segment
    if (currentSegment && currentSegment.texts.length > 0) {
      const duration = currentSegment.end - currentSegment.start;
      if (duration >= MIN_CLIP_DURATION) {
        segments.push({
          start: currentSegment.start,
          end: currentSegment.end,
          title: this.generateTitle(currentSegment.texts.join(' ')),
          score: this.calculateEngagementScore(currentSegment.texts.join(' ')),
          reason: 'Topic segment detected from transcript',
        });
      }
    }

    return segments;
  }

  /**
   * Generate a title from transcript text
   */
  private generateTitle(text: string): string {
    // Take first meaningful sentence or phrase
    const sentences = text.split(/[.!?]+/);
    const firstSentence = sentences[0]?.trim() || 'Untitled Clip';
    
    // Truncate to reasonable length
    if (firstSentence.length > 50) {
      return firstSentence.substring(0, 47) + '...';
    }
    return firstSentence;
  }

  /**
   * Calculate engagement score based on text content
   */
  private calculateEngagementScore(text: string): number {
    let score = 50; // Base score

    const lowerText = text.toLowerCase();

    // Positive engagement signals
    const engagementKeywords = [
      'amazing', 'incredible', 'wow', 'unbelievable', 'important', 
      'secret', 'tip', 'trick', 'hack', 'must', 'need', 'should',
      'best', 'worst', 'biggest', 'mistake', 'learn', 'discover',
      'shocking', 'surprising', 'revealed', 'truth', 'real',
      'how to', 'why', 'what if', 'imagine', 'finally',
    ];

    for (const keyword of engagementKeywords) {
      if (lowerText.includes(keyword)) {
        score += 5;
      }
    }

    // Questions increase engagement
    const questionCount = (text.match(/\?/g) || []).length;
    score += questionCount * 3;

    // Exclamations increase engagement
    const exclamationCount = (text.match(/!/g) || []).length;
    score += exclamationCount * 2;

    // Longer content with more substance
    const wordCount = text.split(/\s+/).length;
    if (wordCount > 30) score += 10;
    if (wordCount > 100) score += 10;

    return Math.min(100, Math.max(0, score));
  }

  /**
   * Combine all signals to generate final clips
   */
  private generateClips(
    transcript: TranscriptSegment[],
    topicSegments: ClipSegment[],
    engagementSignals: EngagementSignal[],
    totalDuration: number
  ): ClipSegment[] {
    // If we have topic segments, use them as base and refine
    if (topicSegments.length > 0) {
      return this.refineClipsWithEngagement(topicSegments, engagementSignals);
    }

    // Fallback: Create clips based on engagement signals alone
    return this.createClipsFromSignals(engagementSignals, totalDuration);
  }

  /**
   * Refine topic segments using engagement signals
   */
  private refineClipsWithEngagement(
    clips: ClipSegment[],
    signals: EngagementSignal[]
  ): ClipSegment[] {
    return clips.map(clip => {
      // Find engagement signals within this clip
      const clipSignals = signals.filter(
        s => s.timestamp >= clip.start && s.timestamp <= clip.end
      );

      // Boost score based on engagement signals
      const audioPeaks = clipSignals.filter(s => s.type === 'audio_peak').length;
      const sceneChanges = clipSignals.filter(s => s.type === 'scene_change').length;

      let boostedScore = clip.score;
      boostedScore += audioPeaks * 3;
      boostedScore += sceneChanges * 2;

      return {
        ...clip,
        score: Math.min(100, boostedScore),
      };
    }).sort((a, b) => b.score - a.score);
  }

  /**
   * Create clips from engagement signals when no transcript available
   */
  private createClipsFromSignals(
    signals: EngagementSignal[],
    totalDuration: number
  ): ClipSegment[] {
    const clips: ClipSegment[] = [];
    
    // Fallback: Split video into even segments
    const numClips = Math.ceil(totalDuration / MAX_CLIP_DURATION);
    const clipDuration = totalDuration / numClips;

    for (let i = 0; i < numClips; i++) {
      const start = i * clipDuration;
      const end = Math.min((i + 1) * clipDuration, totalDuration);

      // Find signals in this segment
      const segmentSignals = signals.filter(
        s => s.timestamp >= start && s.timestamp <= end
      );

      const score = 50 + segmentSignals.length * 5;

      clips.push({
        start,
        end,
        title: `Segment ${i + 1}`,
        score: Math.min(100, score),
        reason: 'Auto-generated segment',
      });
    }

    return clips;
  }

  /**
   * Extract a clip from the video
   */
  async extractClip(clip: ClipSegment, outputPath: string): Promise<void> {
    const duration = clip.end - clip.start;
    const cmd = `ffmpeg -i "${this.videoPath}" -ss ${clip.start} -t ${duration} -c copy "${outputPath}" -y`;
    await execAsync(cmd);
  }
}

/**
 * Analyze video and generate auto-clips
 */
export async function analyzeAndClip(
  videoPath: string,
  outputDir: string
): Promise<AutoClipResult> {
  const clipper = new AIClipper(videoPath, outputDir);
  return clipper.analyze();
}
