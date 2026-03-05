# Speech-to-Text Integration Plan

## Overview
Auto-generate captions using OpenAI Whisper for accurate speech-to-text with word-level timestamps.

---

## Technology Choice: Whisper

### Why Whisper?
- Best-in-class accuracy for diverse accents
- Word-level timestamps (crucial for karaoke-style highlighting)
- Multi-language support (100+ languages)
- Open source (no per-minute API costs)
- Can run self-hosted on OCI

### Whisper Models

| Model | Parameters | VRAM | Speed | Accuracy | Recommendation |
|-------|-----------|------|-------|----------|----------------|
| tiny | 39M | ~1GB | 32x | Good | Dev/Testing |
| base | 74M | ~1GB | 16x | Better | - |
| small | 244M | ~2GB | 6x | Great | Free tier |
| medium | 769M | ~5GB | 2x | Excellent | Pro tier |
| large-v3 | 1.5B | ~10GB | 1x | Best | Business tier |

**Strategy:** Use `small` for free tier, `large-v3` for paid tiers.

---

## Architecture

### Option A: Self-Hosted Workers (Recommended)
Run Whisper in OCI Container Instances alongside FFmpeg workers.

```
[Transcribe Job] → [OCI Queue] → [Whisper Worker Container]
                                        ↓
                               [Download Audio]
                                        ↓
                               [Run Whisper]
                                        ↓
                               [Save to Database]
```

**Pros:**
- No per-minute costs
- Full control over models
- Can optimize for batch processing

**Cons:**
- Need GPU instances for speed (or accept slower CPU processing)
- More infrastructure to manage

### Option B: Managed API
Use a hosted Whisper API (Replicate, AssemblyAI, Deepgram).

**Pros:**
- No infrastructure management
- Instant scaling

**Cons:**
- Per-minute costs ($0.006-0.02/min)
- Vendor dependency

### Recommendation
Start with **self-hosted Whisper (CPU)** for MVP.
Upgrade to **GPU instances** or **hybrid (API for overflow)** at scale.

---

## Implementation

### Worker Container Setup

**Dockerfile:**
```dockerfile
FROM python:3.11-slim

# Install FFmpeg
RUN apt-get update && apt-get install -y ffmpeg && rm -rf /var/lib/apt/lists/*

# Install dependencies
RUN pip install --no-cache-dir \
    openai-whisper \
    torch \
    oci \
    pydub

# Download Whisper model at build time
RUN python -c "import whisper; whisper.load_model('small')"

COPY worker.py /app/worker.py
WORKDIR /app

CMD ["python", "worker.py"]
```

### Transcription Worker Code
```python
import whisper
import json
from pathlib import Path
import subprocess

class TranscriptionWorker:
    def __init__(self, model_name='small'):
        self.model = whisper.load_model(model_name)
    
    def extract_audio(self, video_path: str, audio_path: str, 
                      start_time: float = None, end_time: float = None):
        """Extract audio segment from video."""
        cmd = ['ffmpeg', '-y', '-i', video_path]
        
        if start_time is not None:
            cmd.extend(['-ss', str(start_time)])
        if end_time is not None:
            duration = end_time - start_time if start_time else end_time
            cmd.extend(['-t', str(duration)])
        
        cmd.extend([
            '-vn',
            '-acodec', 'pcm_s16le',
            '-ar', '16000',
            '-ac', '1',
            audio_path
        ])
        
        subprocess.run(cmd, check=True)
    
    def transcribe(self, audio_path: str, language: str = None) -> dict:
        """Run Whisper transcription with word timestamps."""
        result = self.model.transcribe(
            audio_path,
            language=language if language != 'auto' else None,
            word_timestamps=True,
            verbose=False
        )
        
        return self._format_result(result)
    
    def _format_result(self, whisper_result: dict) -> dict:
        """Format Whisper output for our schema."""
        segments = []
        
        for segment in whisper_result['segments']:
            words = []
            if 'words' in segment:
                for word_info in segment['words']:
                    words.append({
                        'word': word_info['word'].strip(),
                        'start': round(word_info['start'], 3),
                        'end': round(word_info['end'], 3),
                        'confidence': word_info.get('probability', 1.0)
                    })
            
            segments.append({
                'start': round(segment['start'], 3),
                'end': round(segment['end'], 3),
                'text': segment['text'].strip(),
                'words': words
            })
        
        return {
            'segments': segments,
            'language': whisper_result.get('language', 'en'),
            'full_text': whisper_result.get('text', '').strip()
        }
    
    def process_job(self, job_payload: dict) -> dict:
        """Process a transcription job."""
        # Download video from object storage
        video_path = self._download_from_oci(
            job_payload['input_bucket'],
            job_payload['input_key']
        )
        
        # Extract audio segment
        audio_path = '/tmp/audio.wav'
        self.extract_audio(
            video_path,
            audio_path,
            job_payload.get('start_time'),
            job_payload.get('end_time')
        )
        
        # Transcribe
        result = self.transcribe(
            audio_path,
            job_payload.get('language', 'auto')
        )
        
        # Cleanup
        Path(video_path).unlink(missing_ok=True)
        Path(audio_path).unlink(missing_ok=True)
        
        return result
```

---

## Output Format

### Database Storage
Captions stored in `captions` table with word_timestamps JSONB:

```json
{
    "segments": [
        {
            "start": 0.0,
            "end": 2.84,
            "text": "Hello everyone welcome to the video",
            "words": [
                {"word": "Hello", "start": 0.0, "end": 0.52, "confidence": 0.98},
                {"word": "everyone", "start": 0.56, "end": 1.12, "confidence": 0.95},
                {"word": "welcome", "start": 1.20, "end": 1.68, "confidence": 0.97},
                {"word": "to", "start": 1.72, "end": 1.84, "confidence": 0.99},
                {"word": "the", "start": 1.88, "end": 2.04, "confidence": 0.98},
                {"word": "video", "start": 2.08, "end": 2.84, "confidence": 0.96}
            ]
        }
    ],
    "language": "en"
}
```

### SRT Export
```srt
1
00:00:00,000 --> 00:00:02,840
Hello everyone welcome to the video

2
00:00:02,900 --> 00:00:05,500
Today we're going to talk about...
```

### VTT Export
```vtt
WEBVTT

00:00:00.000 --> 00:00:02.840
Hello everyone welcome to the video

00:00:02.900 --> 00:00:05.500
Today we're going to talk about...
```

---

## Caption Editing UI Features

### 1. Transcript Editor
- Full text view
- Click word to jump to timestamp
- Edit text inline
- Auto-adjust timing when text changes

### 2. Timeline Editor
- Visual waveform display
- Drag segment boundaries
- Split/merge segments
- Adjust word timings

### 3. Preview
- Real-time preview with captions
- Word-by-word highlight animation
- Style preview

---

## Language Support

### Auto-Detection
Whisper automatically detects language. Works well for:
- English, Spanish, French, German, Portuguese
- Japanese, Korean, Chinese
- Arabic, Hindi, Russian
- 90+ other languages

### User Override
Allow users to specify language if auto-detection fails:
```json
{
    "language": "es",  // Force Spanish
    "task": "transcribe"  // vs "translate" to English
}
```

### Translation Option (Future)
Whisper can translate any language → English:
```python
result = model.transcribe(audio, task="translate")
```

---

## Performance Optimization

### 1. Chunked Processing
For long videos, split audio into chunks:
```python
# Split into 5-minute chunks
chunk_duration = 300  # seconds
chunks = split_audio(audio_path, chunk_duration)

# Process in parallel (if resources allow)
results = [transcribe(chunk) for chunk in chunks]

# Merge results with adjusted timestamps
final = merge_transcriptions(results, chunk_duration)
```

### 2. VAD (Voice Activity Detection)
Skip silent sections:
```python
result = model.transcribe(
    audio_path,
    vad_filter=True,  # Skip silence
    vad_parameters={
        "min_silence_duration_ms": 500
    }
)
```

### 3. Batch Processing
Queue multiple clips, process sequentially to avoid memory issues.

---

## Cost Analysis

### Self-Hosted (OCI)

| Instance Type | vCPU | Memory | GPU | Cost/hr | Processing Speed |
|---------------|------|--------|-----|---------|------------------|
| VM.Standard.E4.Flex | 4 | 16GB | - | ~$0.10 | ~0.5x realtime |
| VM.Standard.E4.Flex | 8 | 32GB | - | ~$0.20 | ~1x realtime |
| VM.GPU.A10.1 | 15 | 120GB | A10 | ~$2.00 | ~10x realtime |

**Estimate for 1000 videos/day (avg 3 min each):**
- CPU (8 vCPU): ~50 hours compute = $10/day
- GPU (A10): ~5 hours compute = $10/day

GPU becomes more cost-effective at scale.

### Managed API Comparison
- Deepgram: $0.0043/min = $12.90/day for 3000 min
- AssemblyAI: $0.0065/min = $19.50/day for 3000 min

**Verdict:** Self-hosted is cost-competitive and gives more control.

---

## Error Handling

### Common Issues

| Error | Cause | Resolution |
|-------|-------|------------|
| No speech detected | Silent video or music only | Return empty captions, notify user |
| Low confidence | Heavy accent, background noise | Return results with confidence scores |
| Language mismatch | Wrong auto-detection | Allow user to re-run with specified language |
| Memory error | Long video, large model | Use smaller model or chunk processing |

### Fallback Strategy
1. Try with specified model
2. On OOM, retry with smaller model
3. On failure, mark job as failed with clear error message

---

## Tier-Based Features

| Feature | Free | Pro | Business |
|---------|------|-----|----------|
| Model | small | medium | large-v3 |
| Languages | All | All | All |
| Word timestamps | ✓ | ✓ | ✓ |
| Edit captions | ✓ | ✓ | ✓ |
| Export SRT/VTT | - | ✓ | ✓ |
| Translation | - | - | ✓ |
| Priority queue | - | ✓ | ✓✓ |
