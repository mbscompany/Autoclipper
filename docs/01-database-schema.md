# Database Schema

## Overview
PostgreSQL database for AutoClip platform.

---

## Tables

### 1. users
```sql
CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    display_name VARCHAR(100),
    avatar_url VARCHAR(500),
    tier VARCHAR(20) DEFAULT 'free', -- 'free', 'pro', 'business'
    exports_today INT DEFAULT 0,
    exports_reset_at TIMESTAMP WITH TIME ZONE,
    storage_used_bytes BIGINT DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_users_email ON users(email);
```

### 2. projects
```sql
CREATE TABLE projects (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title VARCHAR(255) NOT NULL DEFAULT 'Untitled Project',
    source_type VARCHAR(20) NOT NULL, -- 'upload', 'url'
    source_url VARCHAR(2000), -- Original URL if imported
    original_key VARCHAR(500), -- OCI Object Storage key for original
    proxy_key VARCHAR(500), -- OCI Object Storage key for proxy
    duration_seconds FLOAT,
    width INT,
    height INT,
    fps FLOAT,
    file_size_bytes BIGINT,
    status VARCHAR(30) DEFAULT 'pending', -- 'pending', 'downloading', 'processing', 'ready', 'error'
    error_message TEXT,
    thumbnail_key VARCHAR(500),
    delete_at TIMESTAMP WITH TIME ZONE, -- Auto-delete date
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_projects_user_id ON projects(user_id);
CREATE INDEX idx_projects_status ON projects(status);
CREATE INDEX idx_projects_delete_at ON projects(delete_at);
```

### 3. clips
```sql
CREATE TABLE clips (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title VARCHAR(255),
    start_time FLOAT NOT NULL, -- In seconds
    end_time FLOAT NOT NULL, -- In seconds
    aspect_ratio VARCHAR(10) DEFAULT '9:16', -- '9:16', '1:1', '16:9'
    crop_x FLOAT DEFAULT 0.5, -- 0-1 horizontal position
    crop_y FLOAT DEFAULT 0.5, -- 0-1 vertical position
    zoom FLOAT DEFAULT 1.0,
    order_index INT DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_clips_project_id ON clips(project_id);
```

### 4. captions
```sql
CREATE TABLE captions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    clip_id UUID NOT NULL REFERENCES clips(id) ON DELETE CASCADE,
    start_time FLOAT NOT NULL, -- Relative to clip start
    end_time FLOAT NOT NULL,
    text TEXT NOT NULL,
    word_timestamps JSONB, -- For word-level highlighting
    style JSONB DEFAULT '{}', -- Font, size, position, etc.
    order_index INT DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_captions_clip_id ON captions(clip_id);
```

### 5. caption_styles (presets)
```sql
CREATE TABLE caption_styles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES users(id) ON DELETE CASCADE, -- NULL for system presets
    name VARCHAR(100) NOT NULL,
    is_default BOOLEAN DEFAULT FALSE,
    style JSONB NOT NULL,
    -- style includes:
    -- font_family, font_size, font_weight, font_color
    -- background_enabled, background_color, background_opacity
    -- position ('top', 'center', 'bottom')
    -- text_align, stroke_enabled, stroke_color, stroke_width
    -- animation ('none', 'fade', 'word_highlight')
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_caption_styles_user_id ON caption_styles(user_id);
```

### 6. jobs
```sql
CREATE TABLE jobs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    project_id UUID REFERENCES projects(id) ON DELETE SET NULL,
    clip_id UUID REFERENCES clips(id) ON DELETE SET NULL,
    type VARCHAR(30) NOT NULL, -- 'download', 'proxy', 'transcribe', 'export'
    priority INT DEFAULT 0, -- Higher = more priority (paid users)
    status VARCHAR(30) DEFAULT 'queued', -- 'queued', 'processing', 'completed', 'failed'
    progress FLOAT DEFAULT 0, -- 0-100
    input_data JSONB NOT NULL,
    output_data JSONB, -- Result of job
    error_message TEXT,
    worker_id VARCHAR(100), -- Which worker picked this up
    started_at TIMESTAMP WITH TIME ZONE,
    completed_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_jobs_user_id ON jobs(user_id);
CREATE INDEX idx_jobs_status ON jobs(status);
CREATE INDEX idx_jobs_type ON jobs(type);
CREATE INDEX idx_jobs_priority_created ON jobs(priority DESC, created_at ASC);
```

### 7. exports
```sql
CREATE TABLE exports (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    clip_id UUID NOT NULL REFERENCES clips(id) ON DELETE CASCADE,
    job_id UUID REFERENCES jobs(id) ON DELETE SET NULL,
    export_key VARCHAR(500), -- OCI Object Storage key
    format VARCHAR(20) DEFAULT 'mp4',
    resolution VARCHAR(20), -- '1080x1920', '1080x1080', '1920x1080'
    file_size_bytes BIGINT,
    duration_seconds FLOAT,
    watermark_enabled BOOLEAN DEFAULT FALSE,
    captions_burned BOOLEAN DEFAULT FALSE,
    subtitle_key VARCHAR(500), -- SRT/VTT file if separate
    download_count INT DEFAULT 0,
    expires_at TIMESTAMP WITH TIME ZONE, -- Auto-delete export
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_exports_user_id ON exports(user_id);
CREATE INDEX idx_exports_clip_id ON exports(clip_id);
CREATE INDEX idx_exports_expires_at ON exports(expires_at);
```

### 8. usage_logs (for analytics & rate limiting)
```sql
CREATE TABLE usage_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    action VARCHAR(50) NOT NULL, -- 'upload', 'download_url', 'export', 'transcribe'
    metadata JSONB,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_usage_logs_user_id ON usage_logs(user_id);
CREATE INDEX idx_usage_logs_created_at ON usage_logs(created_at);
CREATE INDEX idx_usage_logs_action ON usage_logs(action);
```

---

## Default Caption Style JSON Structure
```json
{
    "font_family": "Inter",
    "font_size": 48,
    "font_weight": "bold",
    "font_color": "#FFFFFF",
    "background_enabled": true,
    "background_color": "#000000",
    "background_opacity": 0.7,
    "background_padding": 8,
    "position": "bottom",
    "margin_bottom": 100,
    "text_align": "center",
    "stroke_enabled": false,
    "stroke_color": "#000000",
    "stroke_width": 2,
    "animation": "word_highlight",
    "highlight_color": "#FFD700"
}
```

---

## Migrations
Use a migration tool like:
- **Prisma** (if using Node.js/NestJS)
- **Alembic** (if using Python/FastAPI)
