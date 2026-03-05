# AutoClip

A fast, social-ready video clipping platform for creators.

## Overview

AutoClip is a minimal video clipping + captions tool designed for:
- YouTube creators
- TikTok creators  
- Instagram Reels creators
- Social media marketers

**Focus:** Speed, simplicity, and social-ready exports.

---

## Features

### Core MVP
- **Upload System** - Direct upload or URL import (YouTube, TikTok, Instagram, etc.)
- **Proxy Generation** - Low-res preview for fast editing
- **Timeline Editor** - Trim, split, choose aspect ratio (9:16, 1:1, 16:9)
- **Auto Captions** - Whisper-powered speech-to-text with word-level timestamps
- **Export System** - Queue-based async rendering with download links

### Aspect Ratios
| Format | Resolution | Use Case |
|--------|------------|----------|
| 9:16 | 1080×1920 | TikTok, Reels, Shorts |
| 1:1 | 1080×1080 | Instagram Feed |
| 16:9 | 1920×1080 | YouTube |

---

## Tech Stack

| Layer | Technology |
|-------|------------|
| Frontend | Next.js (React) |
| Backend | NestJS (Node.js) |
| Database | PostgreSQL |
| Queue | OCI Queue |
| Storage | OCI Object Storage |
| Compute | OCI Container Instances |
| Video Processing | FFmpeg |
| Speech-to-Text | OpenAI Whisper |
| URL Download | yt-dlp |

---

## Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                         FRONTEND                                │
│                     Next.js Application                         │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌──────────┐       │
│  │  Upload  │  │ Timeline │  │ Caption  │  │  Export  │       │
│  │   Page   │  │  Editor  │  │  Editor  │  │  History │       │
│  └──────────┘  └──────────┘  └──────────┘  └──────────┘       │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│                          BACKEND                                │
│                      NestJS API Server                          │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌──────────┐       │
│  │   Auth   │  │ Projects │  │   Jobs   │  │ Exports  │       │
│  │  Module  │  │  Module  │  │  Module  │  │  Module  │       │
│  └──────────┘  └──────────┘  └──────────┘  └──────────┘       │
└─────────────────────────────────────────────────────────────────┘
                              │
              ┌───────────────┼───────────────┐
              ▼               ▼               ▼
┌──────────────────┐  ┌──────────────┐  ┌──────────────────┐
│   PostgreSQL     │  │  OCI Queue   │  │ OCI Object Storage│
│    Database      │  │              │  │  /originals       │
│  - Users         │  │ Job Messages │  │  /proxies         │
│  - Projects      │  │              │  │  /exports         │
│  - Clips         │  │              │  │                   │
│  - Captions      │  │              │  │                   │
│  - Jobs          │  │              │  │                   │
└──────────────────┘  └──────────────┘  └──────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│                       WORKER CONTAINERS                         │
│                    OCI Container Instances                      │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐         │
│  │   Download   │  │    Proxy     │  │   Export     │         │
│  │   Worker     │  │   Worker     │  │   Worker     │         │
│  │   (yt-dlp)   │  │  (FFmpeg)    │  │  (FFmpeg)    │         │
│  └──────────────┘  └──────────────┘  └──────────────┘         │
│  ┌──────────────┐                                              │
│  │ Transcription│                                              │
│  │   Worker     │                                              │
│  │  (Whisper)   │                                              │
│  └──────────────┘                                              │
└─────────────────────────────────────────────────────────────────┘
```

---

## Project Structure

```
autoclip/
├── docs/                    # Planning documentation
│   ├── 01-database-schema.md
│   ├── 02-job-message-format.md
│   ├── 03-api-routes.md
│   ├── 04-ffmpeg-commands.md
│   ├── 05-speech-to-text-plan.md
│   └── 06-monetization-model.md
│
├── frontend/                # Next.js application
│   ├── src/
│   │   ├── app/            # App router pages
│   │   ├── components/     # React components
│   │   ├── hooks/          # Custom hooks
│   │   ├── lib/            # Utilities
│   │   └── styles/         # CSS/Tailwind
│   └── package.json
│
├── backend/                 # NestJS API server
│   ├── src/
│   │   ├── auth/           # Authentication module
│   │   ├── projects/       # Projects module
│   │   ├── clips/          # Clips module
│   │   ├── captions/       # Captions module
│   │   ├── exports/        # Exports module
│   │   ├── jobs/           # Jobs module
│   │   └── common/         # Shared utilities
│   └── package.json
│
├── workers/                 # Worker containers
│   ├── download/           # yt-dlp download worker
│   ├── proxy/              # FFmpeg proxy worker
│   ├── transcribe/         # Whisper worker
│   └── export/             # FFmpeg export worker
│
├── infrastructure/          # OCI Terraform configs
│   ├── main.tf
│   ├── storage.tf
│   ├── compute.tf
│   └── networking.tf
│
└── docker-compose.yml       # Local development
```

---

## Development Order

### Phase 1: Foundation
1. [ ] Set up monorepo structure
2. [ ] Initialize Next.js frontend
3. [ ] Initialize NestJS backend
4. [ ] Set up PostgreSQL schema
5. [ ] Implement user authentication

### Phase 2: Upload & Storage
6. [ ] OCI Object Storage integration
7. [ ] Direct file upload
8. [ ] URL import (yt-dlp)
9. [ ] Proxy generation worker

### Phase 3: Editing
10. [ ] Video preview player
11. [ ] Timeline/trim UI
12. [ ] Aspect ratio conversion
13. [ ] Crop positioning

### Phase 4: Captions
14. [ ] Whisper transcription worker
15. [ ] Caption editor UI
16. [ ] Caption styling
17. [ ] Burn-in rendering

### Phase 5: Export & Polish
18. [ ] Export queue system
19. [ ] Export worker
20. [ ] Export history page
21. [ ] Real-time progress (WebSocket)

### Phase 6: Monetization
22. [ ] Tier system implementation
23. [ ] Stripe integration
24. [ ] Usage tracking & limits

---

## Quick Start

### Prerequisites
- Node.js 20+
- PostgreSQL 15+
- FFmpeg
- Docker (for workers)

### Local Development

```bash
# Clone repository
git clone https://github.com/yourusername/autoclip.git
cd autoclip

# Install dependencies
npm install

# Set up environment
cp .env.example .env
# Edit .env with your credentials

# Run database migrations
npm run db:migrate

# Start development servers
npm run dev
```

---

## Environment Variables

```env
# Database
DATABASE_URL=postgresql://user:pass@localhost:5432/autoclip

# OCI
OCI_TENANCY=ocid1.tenancy.oc1...
OCI_USER=ocid1.user.oc1...
OCI_FINGERPRINT=xx:xx:xx...
OCI_PRIVATE_KEY_PATH=~/.oci/oci_api_key.pem
OCI_REGION=us-ashburn-1
OCI_BUCKET_ORIGINALS=autoclip-originals
OCI_BUCKET_PROXIES=autoclip-proxies
OCI_BUCKET_EXPORTS=autoclip-exports

# Auth
JWT_SECRET=your-secret-key
JWT_EXPIRES_IN=7d

# Stripe
STRIPE_SECRET_KEY=sk_...
STRIPE_WEBHOOK_SECRET=whsec_...

# Workers
REDIS_URL=redis://localhost:6379
```

---

## License

Proprietary - All rights reserved.

---

## Links

- [Database Schema](docs/01-database-schema.md)
- [Job Message Format](docs/02-job-message-format.md)
- [API Routes](docs/03-api-routes.md)
- [FFmpeg Commands](docs/04-ffmpeg-commands.md)
- [Speech-to-Text Plan](docs/05-speech-to-text-plan.md)
- [Monetization Model](docs/06-monetization-model.md)
