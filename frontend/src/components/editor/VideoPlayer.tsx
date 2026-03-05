'use client';

import { forwardRef } from 'react';
import type { Caption } from './VideoEditor';

interface VideoPlayerProps {
  src: string;
  caption?: Caption;
}

export const VideoPlayer = forwardRef<HTMLVideoElement, VideoPlayerProps>(
  function VideoPlayer({ src, caption }, ref) {
    return (
      <div className="relative max-h-full max-w-full aspect-video">
        <video
          ref={ref}
          src={src}
          className="max-h-full max-w-full rounded-lg"
          playsInline
        />
        
        {/* Caption Overlay */}
        {caption && (
          <div className="absolute bottom-8 left-0 right-0 flex justify-center px-4">
            <div className="bg-black/80 px-4 py-2 rounded-lg">
              <p className="text-white text-xl font-bold text-center drop-shadow-lg">
                {caption.text}
              </p>
            </div>
          </div>
        )}
      </div>
    );
  }
);
