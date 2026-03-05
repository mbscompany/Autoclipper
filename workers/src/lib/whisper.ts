import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import OpenAI from 'openai';
import { config } from './config';
import { logger } from './logger';

export interface TranscriptionWord {
  word: string;
  start: number;
  end: number;
  confidence?: number;
}

export interface TranscriptionSegment {
  text: string;
  start: number;
  end: number;
  words: TranscriptionWord[];
}

export interface TranscriptionResult {
  text: string;
  segments: TranscriptionSegment[];
  language: string;
}

/**
 * Transcribe audio using local Whisper
 */
export async function transcribeLocal(audioPath: string): Promise<TranscriptionResult> {
  const outputPath = audioPath.replace(/\.[^/.]+$/, '');
  
  return new Promise((resolve, reject) => {
    const args = [
      audioPath,
      '--model', config.whisper.model,
      '--output_format', 'json',
      '--output_dir', path.dirname(audioPath),
      '--word_timestamps', 'True',
    ];

    logger.info('Starting local transcription', { audioPath, model: config.whisper.model });

    const proc = spawn('whisper', args);
    let stderr = '';

    proc.stderr.on('data', (data) => {
      stderr += data.toString();
      logger.debug('Whisper output', { data: data.toString() });
    });

    proc.on('close', async (code) => {
      if (code !== 0) {
        logger.error('Transcription failed', { stderr });
        reject(new Error(`Whisper exited with code ${code}`));
        return;
      }

      try {
        // Read the JSON output
        const jsonPath = `${outputPath}.json`;
        const jsonContent = await fs.readFile(jsonPath, 'utf-8');
        const result = JSON.parse(jsonContent);

        const segments: TranscriptionSegment[] = result.segments.map((seg: any) => ({
          text: seg.text.trim(),
          start: seg.start,
          end: seg.end,
          words: (seg.words || []).map((w: any) => ({
            word: w.word.trim(),
            start: w.start,
            end: w.end,
            confidence: w.probability,
          })),
        }));

        resolve({
          text: result.text,
          segments,
          language: result.language || 'en',
        });
      } catch (err) {
        reject(new Error('Failed to parse transcription result'));
      }
    });
  });
}

/**
 * Transcribe audio using OpenAI Whisper API
 */
export async function transcribeApi(audioPath: string): Promise<TranscriptionResult> {
  const openai = new OpenAI({ apiKey: config.openai.apiKey });

  logger.info('Starting API transcription', { audioPath });

  const audioFile = await fs.readFile(audioPath);
  const audioBlob = new Blob([audioFile], { type: 'audio/wav' });
  const file = new File([audioBlob], 'audio.wav', { type: 'audio/wav' });

  // Get transcription with word-level timestamps
  const response = await openai.audio.transcriptions.create({
    file,
    model: 'whisper-1',
    response_format: 'verbose_json',
    timestamp_granularities: ['word', 'segment'],
  });

  const segments: TranscriptionSegment[] = (response as any).segments?.map((seg: any) => ({
    text: seg.text.trim(),
    start: seg.start,
    end: seg.end,
    words: (seg.words || []).map((w: any) => ({
      word: w.word.trim(),
      start: w.start,
      end: w.end,
    })),
  })) || [];

  return {
    text: response.text,
    segments,
    language: (response as any).language || 'en',
  };
}

/**
 * Transcribe audio using the configured method
 */
export async function transcribe(audioPath: string): Promise<TranscriptionResult> {
  if (config.whisper.useApi) {
    return transcribeApi(audioPath);
  }
  return transcribeLocal(audioPath);
}

/**
 * Generate SRT subtitle file from transcription
 */
export function generateSRT(segments: TranscriptionSegment[]): string {
  return segments
    .map((seg, idx) => {
      const startTime = formatSRTTime(seg.start);
      const endTime = formatSRTTime(seg.end);
      return `${idx + 1}\n${startTime} --> ${endTime}\n${seg.text}\n`;
    })
    .join('\n');
}

/**
 * Generate VTT subtitle file from transcription
 */
export function generateVTT(segments: TranscriptionSegment[]): string {
  const header = 'WEBVTT\n\n';
  const cues = segments
    .map((seg) => {
      const startTime = formatVTTTime(seg.start);
      const endTime = formatVTTTime(seg.end);
      return `${startTime} --> ${endTime}\n${seg.text}\n`;
    })
    .join('\n');
  
  return header + cues;
}

/**
 * Generate ASS subtitle file with word-level highlighting
 */
export function generateASS(
  segments: TranscriptionSegment[],
  style: {
    fontName?: string;
    fontSize?: number;
    primaryColor?: string;
    highlightColor?: string;
    position?: 'bottom' | 'center' | 'top';
  } = {}
): string {
  const {
    fontName = 'Arial',
    fontSize = 48,
    primaryColor = '&HFFFFFF',
    highlightColor = '&H00FFFF',
    position = 'bottom',
  } = style;

  const alignment = position === 'top' ? 8 : position === 'center' ? 5 : 2;

  const header = `[Script Info]
Title: AutoClip Captions
ScriptType: v4.00+
PlayResX: 1080
PlayResY: 1920
WrapStyle: 0

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Default,${fontName},${fontSize},${primaryColor},&H000000FF,&H00000000,&H80000000,-1,0,0,0,100,100,0,0,1,3,0,${alignment},10,10,50,1
Style: Highlight,${fontName},${fontSize},${highlightColor},&H000000FF,&H00000000,&H80000000,-1,0,0,0,100,100,0,0,1,3,0,${alignment},10,10,50,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
`;

  const events = segments
    .map((seg) => {
      const start = formatASSTime(seg.start);
      const end = formatASSTime(seg.end);
      
      // For word-level highlighting, we'd generate multiple events per word
      // For now, just use the segment text
      return `Dialogue: 0,${start},${end},Default,,0,0,0,,${seg.text}`;
    })
    .join('\n');

  return header + events;
}

function formatSRTTime(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  const ms = Math.floor((seconds % 1) * 1000);
  return `${pad(h, 2)}:${pad(m, 2)}:${pad(s, 2)},${pad(ms, 3)}`;
}

function formatVTTTime(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  const ms = Math.floor((seconds % 1) * 1000);
  return `${pad(h, 2)}:${pad(m, 2)}:${pad(s, 2)}.${pad(ms, 3)}`;
}

function formatASSTime(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  const cs = Math.floor((seconds % 1) * 100);
  return `${h}:${pad(m, 2)}:${pad(s, 2)}.${pad(cs, 2)}`;
}

function pad(num: number, size: number): string {
  let s = String(num);
  while (s.length < size) s = '0' + s;
  return s;
}
