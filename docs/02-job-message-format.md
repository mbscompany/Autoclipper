# Job Message Format

## Overview
Messages pushed to OCI Queue for async processing by workers.

---

## Base Message Structure
```json
{
    "job_id": "uuid",
    "type": "download | proxy | transcribe | export",
    "priority": 0,
    "created_at": "2026-03-03T10:00:00Z",
    "payload": { ... }
}
```

---

## Job Types

### 1. Download Job (URL Import)
Triggered when user imports video via URL.

```json
{
    "job_id": "550e8400-e29b-41d4-a716-446655440000",
    "type": "download",
    "priority": 0,
    "created_at": "2026-03-03T10:00:00Z",
    "payload": {
        "project_id": "uuid",
        "user_id": "uuid",
        "source_url": "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
        "max_duration_seconds": 1200,
        "max_resolution": "1080p",
        "output_bucket": "autoclip-originals",
        "output_key": "users/{user_id}/projects/{project_id}/original.mp4",
        "callback_url": "https://api.autoclip.io/webhooks/job-complete"
    }
}
```

**Worker Actions:**
1. Validate URL with yt-dlp
2. Check duration doesn't exceed limit
3. Download video (best quality up to max_resolution)
4. Upload to OCI Object Storage
5. Extract metadata (duration, resolution, fps)
6. Call callback or update job status directly

---

### 2. Proxy Generation Job
Triggered after original video is stored.

```json
{
    "job_id": "550e8400-e29b-41d4-a716-446655440001",
    "type": "proxy",
    "priority": 0,
    "created_at": "2026-03-03T10:01:00Z",
    "payload": {
        "project_id": "uuid",
        "user_id": "uuid",
        "input_bucket": "autoclip-originals",
        "input_key": "users/{user_id}/projects/{project_id}/original.mp4",
        "output_bucket": "autoclip-proxies",
        "output_key": "users/{user_id}/projects/{project_id}/proxy.mp4",
        "thumbnail_key": "users/{user_id}/projects/{project_id}/thumb.jpg",
        "proxy_settings": {
            "resolution": "720p",
            "bitrate": "1500k",
            "fps": 30
        }
    }
}
```

**Worker Actions:**
1. Download original from Object Storage
2. Generate proxy with FFmpeg (720p, lower bitrate)
3. Generate thumbnail at 0:00 or middle frame
4. Upload proxy and thumbnail
5. Update project status to 'ready'

---

### 3. Transcription Job
Triggered when user requests auto-captions.

```json
{
    "job_id": "550e8400-e29b-41d4-a716-446655440002",
    "type": "transcribe",
    "priority": 1,
    "created_at": "2026-03-03T10:05:00Z",
    "payload": {
        "clip_id": "uuid",
        "project_id": "uuid",
        "user_id": "uuid",
        "input_bucket": "autoclip-originals",
        "input_key": "users/{user_id}/projects/{project_id}/original.mp4",
        "start_time": 10.5,
        "end_time": 45.2,
        "language": "auto",
        "model": "whisper-large-v3",
        "word_timestamps": true
    }
}
```

**Worker Actions:**
1. Download audio segment (or full file)
2. Extract audio with FFmpeg
3. Run Whisper transcription
4. Parse word-level timestamps
5. Store captions in database
6. Update job status

**Output Data:**
```json
{
    "segments": [
        {
            "start": 0.0,
            "end": 2.5,
            "text": "Hello everyone",
            "words": [
                {"word": "Hello", "start": 0.0, "end": 0.8},
                {"word": "everyone", "start": 0.9, "end": 2.5}
            ]
        }
    ],
    "language": "en",
    "confidence": 0.95
}
```

---

### 4. Export Job
Triggered when user initiates final render.

```json
{
    "job_id": "550e8400-e29b-41d4-a716-446655440003",
    "type": "export",
    "priority": 2,
    "created_at": "2026-03-03T10:10:00Z",
    "payload": {
        "export_id": "uuid",
        "clip_id": "uuid",
        "project_id": "uuid",
        "user_id": "uuid",
        "user_tier": "pro",
        "input_bucket": "autoclip-originals",
        "input_key": "users/{user_id}/projects/{project_id}/original.mp4",
        "output_bucket": "autoclip-exports",
        "output_key": "users/{user_id}/exports/{export_id}/final.mp4",
        "trim": {
            "start_time": 10.5,
            "end_time": 45.2
        },
        "aspect_ratio": "9:16",
        "resolution": {
            "width": 1080,
            "height": 1920
        },
        "crop": {
            "x": 0.5,
            "y": 0.5,
            "zoom": 1.0
        },
        "captions": {
            "enabled": true,
            "burn_in": true,
            "segments": [
                {
                    "start": 0.0,
                    "end": 2.5,
                    "text": "Hello everyone",
                    "words": [...]
                }
            ],
            "style": {
                "font_family": "Inter",
                "font_size": 48,
                "font_color": "#FFFFFF",
                "background_enabled": true,
                "background_color": "#000000",
                "background_opacity": 0.7,
                "position": "bottom",
                "animation": "word_highlight"
            }
        },
        "watermark": {
            "enabled": false,
            "image_key": "assets/watermark.png",
            "position": "bottom_right",
            "opacity": 0.5,
            "scale": 0.1
        },
        "output_format": "mp4",
        "video_codec": "h264",
        "audio_codec": "aac",
        "video_bitrate": "8000k",
        "audio_bitrate": "192k",
        "fps": 30
    }
}
```

**Worker Actions:**
1. Download original video
2. Apply trim (seek to start, duration)
3. Apply crop/scale for aspect ratio
4. Generate caption overlays (if burn_in)
5. Apply watermark (if enabled and free tier)
6. Encode final video
7. Generate SRT/VTT if captions not burned
8. Upload to Object Storage
9. Update export record with URL and metadata

---

## Priority Levels

| Priority | Description | Users |
|----------|-------------|-------|
| 0 | Low | Free tier |
| 1 | Normal | Pro tier |
| 2 | High | Business tier |
| 3 | Urgent | Admin/System |

---

## Status Updates

Workers should update job status in database:

```json
{
    "job_id": "uuid",
    "status": "processing",
    "progress": 45.5,
    "worker_id": "worker-01",
    "message": "Encoding video..."
}
```

Progress updates enable real-time UI feedback via WebSocket or polling.

---

## Error Handling

Failed jobs include error details:

```json
{
    "job_id": "uuid",
    "status": "failed",
    "error_code": "DOWNLOAD_FAILED",
    "error_message": "Video is private or unavailable",
    "retry_count": 3,
    "can_retry": false
}
```

**Retry Policy:**
- Download jobs: Retry 3x with exponential backoff
- Proxy jobs: Retry 2x
- Transcribe jobs: Retry 2x
- Export jobs: Retry 1x, then notify user
