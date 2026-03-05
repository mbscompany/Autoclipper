# API Routes

## Base URL
```
https://api.autoclip.io/v1
```

---

## Authentication

### POST /auth/register
Create new account.
```json
Request:
{
    "email": "user@example.com",
    "password": "securepassword",
    "display_name": "Creator Name"
}

Response: 201
{
    "user": {
        "id": "uuid",
        "email": "user@example.com",
        "display_name": "Creator Name",
        "tier": "free"
    },
    "access_token": "jwt...",
    "refresh_token": "jwt..."
}
```

### POST /auth/login
```json
Request:
{
    "email": "user@example.com",
    "password": "securepassword"
}

Response: 200
{
    "user": {...},
    "access_token": "jwt...",
    "refresh_token": "jwt..."
}
```

### POST /auth/refresh
```json
Request:
{
    "refresh_token": "jwt..."
}

Response: 200
{
    "access_token": "jwt...",
    "refresh_token": "jwt..."
}
```

### POST /auth/logout
Invalidate refresh token.

### GET /auth/me
Get current user profile.

### PATCH /auth/me
Update profile (display_name, avatar).

---

## Projects

### GET /projects
List user's projects.
```
Query params:
- page (default: 1)
- limit (default: 20)
- status (filter: pending, ready, error)
- sort (created_at, updated_at)

Response: 200
{
    "projects": [
        {
            "id": "uuid",
            "title": "My TikTok Clips",
            "source_type": "url",
            "status": "ready",
            "thumbnail_url": "https://...",
            "duration_seconds": 180.5,
            "created_at": "2026-03-03T10:00:00Z"
        }
    ],
    "pagination": {
        "page": 1,
        "limit": 20,
        "total": 45
    }
}
```

### POST /projects
Create new project.
```json
Request:
{
    "title": "My TikTok Clips",
    "source_type": "url",
    "source_url": "https://www.youtube.com/watch?v=..."
}

Response: 201
{
    "project": {
        "id": "uuid",
        "title": "My TikTok Clips",
        "source_type": "url",
        "status": "downloading",
        ...
    },
    "job": {
        "id": "uuid",
        "type": "download",
        "status": "queued"
    }
}
```

### POST /projects/upload
Get presigned URL for direct upload.
```json
Request:
{
    "filename": "video.mp4",
    "content_type": "video/mp4",
    "file_size": 104857600
}

Response: 200
{
    "project_id": "uuid",
    "upload_url": "https://objectstorage.../presigned...",
    "upload_fields": {...},
    "expires_at": "2026-03-03T11:00:00Z"
}
```

### POST /projects/{id}/upload-complete
Notify backend that upload finished.
```json
Request:
{
    "project_id": "uuid"
}

Response: 200
{
    "project": {...},
    "job": {
        "id": "uuid",
        "type": "proxy",
        "status": "queued"
    }
}
```

### GET /projects/{id}
Get project details.
```json
Response: 200
{
    "project": {
        "id": "uuid",
        "title": "...",
        "status": "ready",
        "proxy_url": "https://...",
        "thumbnail_url": "https://...",
        "duration_seconds": 180.5,
        "width": 1920,
        "height": 1080,
        "fps": 30,
        "clips": [...],
        "delete_at": "2026-03-10T10:00:00Z"
    }
}
```

### PATCH /projects/{id}
Update project (title, etc).

### DELETE /projects/{id}
Delete project and all associated data.

---

## Clips

### GET /projects/{project_id}/clips
List clips in a project.

### POST /projects/{project_id}/clips
Create a new clip.
```json
Request:
{
    "title": "Intro Clip",
    "start_time": 10.5,
    "end_time": 45.2,
    "aspect_ratio": "9:16",
    "crop_x": 0.5,
    "crop_y": 0.5,
    "zoom": 1.0
}

Response: 201
{
    "clip": {
        "id": "uuid",
        "title": "Intro Clip",
        ...
    }
}
```

### GET /clips/{id}
Get clip details including captions.

### PATCH /clips/{id}
Update clip trim points, aspect ratio, crop.

### DELETE /clips/{id}
Delete clip.

---

## Captions

### POST /clips/{clip_id}/captions/generate
Generate auto-captions using Whisper.
```json
Request:
{
    "language": "auto"
}

Response: 202
{
    "job": {
        "id": "uuid",
        "type": "transcribe",
        "status": "queued"
    }
}
```

### GET /clips/{clip_id}/captions
Get captions for a clip.
```json
Response: 200
{
    "captions": [
        {
            "id": "uuid",
            "start_time": 0.0,
            "end_time": 2.5,
            "text": "Hello everyone",
            "words": [
                {"word": "Hello", "start": 0.0, "end": 0.8},
                {"word": "everyone", "start": 0.9, "end": 2.5}
            ]
        }
    ]
}
```

### PUT /clips/{clip_id}/captions
Replace all captions (after user edits).
```json
Request:
{
    "captions": [
        {
            "start_time": 0.0,
            "end_time": 2.5,
            "text": "Hey everyone!",
            "words": [...]
        }
    ]
}

Response: 200
{
    "captions": [...]
}
```

### POST /clips/{clip_id}/captions/import
Import SRT/VTT file.
```
Content-Type: multipart/form-data
file: captions.srt

Response: 200
{
    "captions": [...]
}
```

---

## Caption Styles

### GET /caption-styles
Get available caption styles (system + user).

### POST /caption-styles
Create custom style.

### PATCH /caption-styles/{id}
Update custom style.

### DELETE /caption-styles/{id}
Delete custom style.

---

## Exports

### POST /clips/{clip_id}/export
Initiate export render.
```json
Request:
{
    "resolution": "1080x1920",
    "captions_burned": true,
    "caption_style_id": "uuid",
    "watermark_enabled": false
}

Response: 202
{
    "export": {
        "id": "uuid",
        "status": "queued"
    },
    "job": {
        "id": "uuid",
        "type": "export",
        "status": "queued"
    }
}
```

### GET /exports
List user's exports.
```json
Response: 200
{
    "exports": [
        {
            "id": "uuid",
            "clip_id": "uuid",
            "project_title": "My Video",
            "clip_title": "Intro",
            "status": "completed",
            "download_url": "https://...",
            "thumbnail_url": "https://...",
            "resolution": "1080x1920",
            "duration_seconds": 34.7,
            "file_size_bytes": 15728640,
            "created_at": "2026-03-03T10:15:00Z",
            "expires_at": "2026-03-10T10:15:00Z"
        }
    ]
}
```

### GET /exports/{id}
Get export details.

### GET /exports/{id}/download
Get signed download URL.
```json
Response: 200
{
    "download_url": "https://objectstorage.../presigned...",
    "expires_at": "2026-03-03T11:00:00Z"
}
```

### DELETE /exports/{id}
Delete export.

---

## Jobs

### GET /jobs/{id}
Get job status (for polling).
```json
Response: 200
{
    "job": {
        "id": "uuid",
        "type": "export",
        "status": "processing",
        "progress": 65.5,
        "message": "Encoding video..."
    }
}
```

### GET /jobs
List user's recent jobs.

---

## WebSocket (Real-time Updates)

### WS /ws
Connect for real-time job updates.

**Authentication:**
Send JWT in first message or query param.

**Server Messages:**
```json
{
    "event": "job:progress",
    "data": {
        "job_id": "uuid",
        "progress": 75.0,
        "message": "Burning captions..."
    }
}

{
    "event": "job:completed",
    "data": {
        "job_id": "uuid",
        "type": "export",
        "result": {
            "export_id": "uuid",
            "download_url": "https://..."
        }
    }
}

{
    "event": "job:failed",
    "data": {
        "job_id": "uuid",
        "error": "Video unavailable"
    }
}
```

---

## Usage & Limits

### GET /usage
Get current usage stats.
```json
Response: 200
{
    "tier": "free",
    "exports_today": 3,
    "exports_limit": 5,
    "exports_reset_at": "2026-03-04T00:00:00Z",
    "storage_used_bytes": 524288000,
    "storage_limit_bytes": 2147483648,
    "projects_count": 8,
    "projects_limit": 10
}
```

---

## URL Validation

### POST /validate-url
Check if URL is supported before creating project.
```json
Request:
{
    "url": "https://www.youtube.com/watch?v=..."
}

Response: 200
{
    "valid": true,
    "platform": "youtube",
    "title": "Video Title",
    "duration_seconds": 360,
    "thumbnail_url": "https://...",
    "available": true
}

Response: 400
{
    "valid": false,
    "error": "Video is private or unavailable"
}
```

---

## Error Responses

All errors follow this format:
```json
{
    "error": {
        "code": "RATE_LIMIT_EXCEEDED",
        "message": "Daily export limit reached. Upgrade to Pro for unlimited exports.",
        "details": {
            "limit": 5,
            "used": 5,
            "reset_at": "2026-03-04T00:00:00Z"
        }
    }
}
```

**Common Error Codes:**
- `UNAUTHORIZED` - 401
- `FORBIDDEN` - 403
- `NOT_FOUND` - 404
- `VALIDATION_ERROR` - 422
- `RATE_LIMIT_EXCEEDED` - 429
- `QUOTA_EXCEEDED` - 403
- `VIDEO_TOO_LONG` - 400
- `UNSUPPORTED_FORMAT` - 400
- `DOWNLOAD_FAILED` - 400
- `PROCESSING_FAILED` - 500
