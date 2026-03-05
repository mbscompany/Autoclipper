import os from 'node:os';
import path from 'node:path';

// Worker configuration
export const config = {
  // Redis connection
  redis: {
    host: process.env.REDIS_HOST || 'localhost',
    port: parseInt(process.env.REDIS_PORT || '6379', 10),
    password: process.env.REDIS_PASSWORD,
  },

  // Database
  databaseUrl: process.env.DATABASE_URL || 'postgresql://postgres:password@localhost:5432/autoclip',

  // OCI Configuration
  oci: {
    tenancyId: process.env.OCI_TENANCY_ID || '',
    userId: process.env.OCI_USER_ID || '',
    fingerprint: process.env.OCI_FINGERPRINT || '',
    privateKey: process.env.OCI_PRIVATE_KEY || '',
    region: process.env.OCI_REGION || 'us-ashburn-1',
    namespace: process.env.OCI_NAMESPACE || '',
    compartmentId: process.env.OCI_COMPARTMENT_ID || '',
    buckets: {
      originals: process.env.OCI_BUCKET_ORIGINALS || 'autoclip-originals',
      proxies: process.env.OCI_BUCKET_PROXIES || 'autoclip-proxies',
      exports: process.env.OCI_BUCKET_EXPORTS || 'autoclip-exports',
    },
    queueId: process.env.OCI_QUEUE_ID || '',
  },

  // OpenAI (for Whisper API fallback)
  openai: {
    apiKey: process.env.OPENAI_API_KEY || '',
  },

  // Worker settings
  worker: {
    concurrency: parseInt(process.env.WORKER_CONCURRENCY || '2', 10),
    tempDir: process.env.TEMP_DIR || path.join(os.tmpdir(), 'autoclip'),
  },

  // FFmpeg settings
  ffmpeg: {
    path: process.env.FFMPEG_PATH,
    ffprobePath: process.env.FFPROBE_PATH,
  },

  // yt-dlp settings
  ytdlp: {
    path: process.env.YTDLP_PATH || 'yt-dlp',
    cookiesFile: process.env.YTDLP_COOKIES_FILE,
  },

  // Whisper settings
  whisper: {
    model: process.env.WHISPER_MODEL || 'base',
    useApi: process.env.WHISPER_USE_API === 'true',
  },
};
