# FFmpeg Command Structure

## Overview
All video processing uses FFmpeg. Commands are constructed dynamically based on job parameters.

---

## 1. URL Download (yt-dlp)

### Basic Download
```bash
yt-dlp \
    -f "bestvideo[height<=1080]+bestaudio/best[height<=1080]" \
    --merge-output-format mp4 \
    -o "output.mp4" \
    "https://www.youtube.com/watch?v=VIDEO_ID"
```

### With Duration Limit
```bash
yt-dlp \
    -f "bestvideo[height<=1080]+bestaudio/best[height<=1080]" \
    --merge-output-format mp4 \
    --match-filter "duration <= 1200" \
    -o "output.mp4" \
    "URL"
```

### Get Video Info (Validation)
```bash
yt-dlp \
    --dump-json \
    --no-download \
    "URL"
```

Returns JSON with: title, duration, width, height, formats, etc.

---

## 2. Proxy Generation

### Standard Proxy (720p, 30fps, low bitrate)
```bash
ffmpeg -i input.mp4 \
    -vf "scale=1280:720:force_original_aspect_ratio=decrease,pad=1280:720:(ow-iw)/2:(oh-ih)/2" \
    -c:v libx264 \
    -preset fast \
    -crf 28 \
    -r 30 \
    -c:a aac \
    -b:a 128k \
    -movflags +faststart \
    proxy.mp4
```

### Generate Thumbnail
```bash
# At middle of video
ffmpeg -i input.mp4 \
    -ss 00:00:05 \
    -vframes 1 \
    -vf "scale=640:360:force_original_aspect_ratio=decrease,pad=640:360:(ow-iw)/2:(oh-ih)/2" \
    thumbnail.jpg

# Or at specific timestamp
ffmpeg -i input.mp4 \
    -ss 00:01:30 \
    -vframes 1 \
    -q:v 2 \
    thumbnail.jpg
```

---

## 3. Trimming

### Basic Trim (Fast Seek)
```bash
ffmpeg -ss 10.5 -i input.mp4 \
    -t 34.7 \
    -c copy \
    -avoid_negative_ts 1 \
    output.mp4
```

### Accurate Trim (Re-encode)
```bash
ffmpeg -i input.mp4 \
    -ss 10.5 \
    -to 45.2 \
    -c:v libx264 \
    -preset medium \
    -crf 18 \
    -c:a aac \
    -b:a 192k \
    output.mp4
```

---

## 4. Aspect Ratio Conversion

### 16:9 Source → 9:16 (Vertical)
```bash
# Center crop
ffmpeg -i input_1920x1080.mp4 \
    -vf "crop=ih*9/16:ih,scale=1080:1920" \
    -c:v libx264 \
    -preset medium \
    -crf 18 \
    -c:a aac \
    output_9x16.mp4
```

### With Custom Position (crop_x, crop_y)
```python
# Python calculation for crop position
# crop_x and crop_y are 0-1 values (0.5 = center)

input_w, input_h = 1920, 1080
target_ratio = 9/16  # vertical

# Calculate crop dimensions
crop_h = input_h
crop_w = int(crop_h * target_ratio)

# Calculate position with crop_x offset
max_offset_x = input_w - crop_w
offset_x = int(max_offset_x * crop_x)
offset_y = 0  # crop_y only matters if cropping height

# FFmpeg filter
filter = f"crop={crop_w}:{crop_h}:{offset_x}:{offset_y},scale=1080:1920"
```

### 16:9 Source → 1:1 (Square)
```bash
ffmpeg -i input_1920x1080.mp4 \
    -vf "crop=ih:ih:(iw-ih)/2:0,scale=1080:1080" \
    -c:v libx264 \
    -preset medium \
    -crf 18 \
    -c:a aac \
    output_square.mp4
```

### With Zoom
```python
# Apply zoom before crop
zoom = 1.2  # 20% zoom in

# Scale up first, then crop
filter = f"scale=iw*{zoom}:ih*{zoom},crop={crop_w}:{crop_h}:{offset_x}:{offset_y},scale=1080:1920"
```

---

## 5. Caption Burning (Hardcoded Subtitles)

### From SRT File
```bash
ffmpeg -i input.mp4 \
    -vf "subtitles=captions.srt:force_style='FontName=Inter,FontSize=24,PrimaryColour=&HFFFFFF,OutlineColour=&H000000,Outline=2,Alignment=2,MarginV=100'" \
    -c:v libx264 \
    -preset medium \
    -crf 18 \
    -c:a copy \
    output.mp4
```

### From ASS File (More Styling Control)
```bash
ffmpeg -i input.mp4 \
    -vf "ass=captions.ass" \
    -c:v libx264 \
    -preset medium \
    -crf 18 \
    -c:a copy \
    output.mp4
```

### Dynamic Caption Generation (for word-level highlighting)
Generate ASS file dynamically with proper styling:

```ass
[Script Info]
ScriptType: v4.00+
PlayResX: 1080
PlayResY: 1920

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Default,Inter,48,&H00FFFFFF,&H000000FF,&H00000000,&H80000000,1,0,0,0,100,100,0,0,3,2,0,2,10,10,100,1
Style: Highlight,Inter,48,&H0000D7FF,&H000000FF,&H00000000,&H80000000,1,0,0,0,100,100,0,0,3,2,0,2,10,10,100,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
Dialogue: 0,0:00:00.00,0:00:00.80,Highlight,,0,0,0,,Hello
Dialogue: 0,0:00:00.00,0:00:00.80,Default,,0,0,0,,{\pos(540,1720)} everyone
Dialogue: 0,0:00:00.80,0:00:02.50,Default,,0,0,0,,Hello
Dialogue: 0,0:00:00.80,0:00:02.50,Highlight,,0,0,0,,{\pos(540,1720)}everyone
```

### Word-by-Word Highlight Animation
```python
def generate_ass_with_highlights(captions, style):
    """Generate ASS file with word-by-word highlighting."""
    ass_content = []
    
    for segment in captions:
        words = segment['words']
        for i, word in enumerate(words):
            # Build line with current word highlighted
            line_parts = []
            for j, w in enumerate(words):
                if j == i:
                    line_parts.append(f"{{\\c&H00D7FF&}}{w['word']}{{\\c&HFFFFFF&}}")
                else:
                    line_parts.append(w['word'])
            
            full_line = ' '.join(line_parts)
            start = format_ass_time(word['start'])
            end = format_ass_time(word['end'])
            
            ass_content.append(
                f"Dialogue: 0,{start},{end},Default,,0,0,0,,{full_line}"
            )
    
    return ass_content
```

---

## 6. Watermark

### Image Watermark (Bottom Right)
```bash
ffmpeg -i input.mp4 -i watermark.png \
    -filter_complex "[1:v]scale=iw*0.1:-1,format=rgba,colorchannelmixer=aa=0.5[wm];[0:v][wm]overlay=W-w-20:H-h-20" \
    -c:v libx264 \
    -preset medium \
    -crf 18 \
    -c:a copy \
    output.mp4
```

### Text Watermark
```bash
ffmpeg -i input.mp4 \
    -vf "drawtext=text='AutoClip':fontsize=24:fontcolor=white@0.5:x=w-tw-20:y=h-th-20" \
    -c:v libx264 \
    -preset medium \
    -crf 18 \
    -c:a copy \
    output.mp4
```

---

## 7. Complete Export Pipeline

### Full Command Builder (Python)
```python
def build_export_command(job_payload):
    """Build complete FFmpeg command for export."""
    
    filters = []
    
    # 1. Trimming (input options)
    input_opts = []
    if job_payload.get('trim'):
        trim = job_payload['trim']
        input_opts.extend(['-ss', str(trim['start_time'])])
    
    # 2. Crop for aspect ratio
    crop = job_payload.get('crop', {})
    aspect = job_payload.get('aspect_ratio', '9:16')
    resolution = job_payload.get('resolution', {'width': 1080, 'height': 1920})
    
    crop_filter = build_crop_filter(
        aspect_ratio=aspect,
        crop_x=crop.get('x', 0.5),
        crop_y=crop.get('y', 0.5),
        zoom=crop.get('zoom', 1.0),
        output_w=resolution['width'],
        output_h=resolution['height']
    )
    filters.append(crop_filter)
    
    # 3. Captions (if burn-in)
    captions = job_payload.get('captions', {})
    if captions.get('enabled') and captions.get('burn_in'):
        # Generate ASS file first
        ass_path = generate_ass_file(captions['segments'], captions['style'])
        filters.append(f"ass={ass_path}")
    
    # 4. Watermark (if enabled)
    watermark = job_payload.get('watermark', {})
    if watermark.get('enabled'):
        # Handle watermark in filter_complex
        pass
    
    # Build command
    cmd = ['ffmpeg', '-y']
    cmd.extend(input_opts)
    cmd.extend(['-i', job_payload['input_path']])
    
    # Duration
    if job_payload.get('trim'):
        duration = job_payload['trim']['end_time'] - job_payload['trim']['start_time']
        cmd.extend(['-t', str(duration)])
    
    # Video filters
    if filters:
        cmd.extend(['-vf', ','.join(filters)])
    
    # Encoding settings
    cmd.extend([
        '-c:v', 'libx264',
        '-preset', 'medium',
        '-crf', '18',
        '-r', str(job_payload.get('fps', 30)),
        '-c:a', 'aac',
        '-b:a', job_payload.get('audio_bitrate', '192k'),
        '-movflags', '+faststart',
        job_payload['output_path']
    ])
    
    return cmd


def build_crop_filter(aspect_ratio, crop_x, crop_y, zoom, output_w, output_h):
    """Build crop filter string."""
    
    # This is a template - actual implementation needs input dimensions
    # which are obtained from ffprobe first
    
    if aspect_ratio == '9:16':
        # Vertical from horizontal source
        return f"scale=iw*{zoom}:ih*{zoom},crop=ih*9/16:ih:iw*{crop_x}-ih*9/32:0,scale={output_w}:{output_h}"
    elif aspect_ratio == '1:1':
        # Square
        return f"scale=iw*{zoom}:ih*{zoom},crop=min(iw\\,ih):min(iw\\,ih),scale={output_w}:{output_h}"
    else:  # 16:9
        return f"scale=iw*{zoom}:ih*{zoom},scale={output_w}:{output_h}:force_original_aspect_ratio=decrease,pad={output_w}:{output_h}:(ow-iw)/2:(oh-ih)/2"
```

---

## 8. Audio Extraction (for Transcription)

```bash
ffmpeg -i input.mp4 \
    -ss 10.5 \
    -t 34.7 \
    -vn \
    -acodec pcm_s16le \
    -ar 16000 \
    -ac 1 \
    audio.wav
```

---

## 9. Video Info (ffprobe)

```bash
ffprobe -v quiet \
    -print_format json \
    -show_format \
    -show_streams \
    input.mp4
```

Returns:
```json
{
    "streams": [
        {
            "codec_type": "video",
            "width": 1920,
            "height": 1080,
            "r_frame_rate": "30/1",
            "duration": "180.500000"
        },
        {
            "codec_type": "audio",
            "sample_rate": "48000",
            "channels": 2
        }
    ],
    "format": {
        "duration": "180.500000",
        "size": "157286400",
        "bit_rate": "6970000"
    }
}
```

---

## 10. Hardware Acceleration (OCI GPU Instances)

### NVIDIA NVENC (if available)
```bash
ffmpeg -hwaccel cuda -i input.mp4 \
    -vf "scale=1080:1920" \
    -c:v h264_nvenc \
    -preset p4 \
    -cq 20 \
    -c:a aac \
    output.mp4
```

### For cost efficiency, use CPU encoding with optimized settings:
```bash
ffmpeg -i input.mp4 \
    -c:v libx264 \
    -preset faster \  # Balance speed vs quality
    -crf 20 \
    -threads 4 \
    output.mp4
```

---

## Presets Reference

| Use Case | Preset | CRF | Notes |
|----------|--------|-----|-------|
| Proxy | fast | 28 | Quick, low quality |
| Export (Free) | faster | 22 | Balanced |
| Export (Pro) | medium | 18 | High quality |
| Export (Business) | slow | 16 | Best quality |
