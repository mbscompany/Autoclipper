'use client';

import { useRef, useEffect, useState, useCallback } from 'react';
import type { Clip, Caption } from './VideoEditor';

interface TimelineProps {
  duration: number;
  currentTime: number;
  clips: Clip[];
  captions: Caption[];
  selectedClipId: string | null;
  zoom: number;
  onSeek: (time: number) => void;
  onSelectClip: (id: string | null) => void;
  onUpdateClip: (id: string, updates: Partial<Clip>) => void;
  onZoomChange: (zoom: number) => void;
}

export function Timeline({
  duration,
  currentTime,
  clips,
  captions,
  selectedClipId,
  zoom,
  onSeek,
  onSelectClip,
  onUpdateClip,
  onZoomChange,
}: TimelineProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [dragType, setDragType] = useState<'seek' | 'clip-start' | 'clip-end' | 'clip-move' | null>(null);
  const [dragClipId, setDragClipId] = useState<string | null>(null);
  const [dragOffset, setDragOffset] = useState(0);

  const baseWidth = 1000; // Base timeline width at zoom 1
  const timelineWidth = baseWidth * zoom;
  const pixelsPerSecond = timelineWidth / duration;

  // Generate time markers
  const getTimeMarkers = () => {
    const markers: { time: number; label: string }[] = [];
    const interval = zoom > 2 ? 5 : zoom > 1 ? 10 : 30; // seconds
    for (let t = 0; t <= duration; t += interval) {
      markers.push({
        time: t,
        label: formatTimeShort(t),
      });
    }
    return markers;
  };

  const timeToX = (time: number) => time * pixelsPerSecond;
  const xToTime = (x: number) => x / pixelsPerSecond;

  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;

    const x = e.clientX - rect.left + (containerRef.current?.scrollLeft || 0);
    const time = xToTime(x);

    setIsDragging(true);
    setDragType('seek');
    onSeek(time);
  }, [onSeek, pixelsPerSecond]);

  const handleMouseMove = useCallback((e: React.MouseEvent) => {
    if (!isDragging || !containerRef.current) return;

    const rect = containerRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left + containerRef.current.scrollLeft;
    const time = Math.max(0, Math.min(duration, xToTime(x)));

    if (dragType === 'seek') {
      onSeek(time);
    } else if (dragType === 'clip-start' && dragClipId) {
      const clip = clips.find((c) => c.id === dragClipId);
      if (clip && time < clip.endTime - 1) {
        onUpdateClip(dragClipId, { startTime: time });
      }
    } else if (dragType === 'clip-end' && dragClipId) {
      const clip = clips.find((c) => c.id === dragClipId);
      if (clip && time > clip.startTime + 1) {
        onUpdateClip(dragClipId, { endTime: time });
      }
    } else if (dragType === 'clip-move' && dragClipId) {
      const clip = clips.find((c) => c.id === dragClipId);
      if (clip) {
        const clipDuration = clip.endTime - clip.startTime;
        const newStart = Math.max(0, Math.min(duration - clipDuration, time - dragOffset));
        onUpdateClip(dragClipId, {
          startTime: newStart,
          endTime: newStart + clipDuration,
        });
      }
    }
  }, [isDragging, dragType, dragClipId, dragOffset, clips, duration, onSeek, onUpdateClip, pixelsPerSecond]);

  const handleMouseUp = useCallback(() => {
    setIsDragging(false);
    setDragType(null);
    setDragClipId(null);
  }, []);

  useEffect(() => {
    if (isDragging) {
      document.addEventListener('mouseup', handleMouseUp);
      return () => document.removeEventListener('mouseup', handleMouseUp);
    }
  }, [isDragging, handleMouseUp]);

  const handleClipHandleMouseDown = (
    e: React.MouseEvent,
    clipId: string,
    type: 'start' | 'end'
  ) => {
    e.stopPropagation();
    setIsDragging(true);
    setDragType(type === 'start' ? 'clip-start' : 'clip-end');
    setDragClipId(clipId);
    onSelectClip(clipId);
  };

  const handleClipMouseDown = (e: React.MouseEvent, clip: Clip) => {
    e.stopPropagation();
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;

    const x = e.clientX - rect.left + (containerRef.current?.scrollLeft || 0);
    const clickTime = xToTime(x);
    
    setIsDragging(true);
    setDragType('clip-move');
    setDragClipId(clip.id);
    setDragOffset(clickTime - clip.startTime);
    onSelectClip(clip.id);
  };

  return (
    <div className="bg-gray-800 border-t border-gray-700">
      {/* Zoom Controls */}
      <div className="flex items-center justify-between px-4 py-2 border-b border-gray-700">
        <span className="text-sm text-gray-400">Timeline</span>
        <div className="flex items-center gap-2">
          <button
            onClick={() => onZoomChange(Math.max(0.5, zoom - 0.5))}
            className="p-1 text-gray-400 hover:text-white"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 12H4" />
            </svg>
          </button>
          <span className="text-xs text-gray-400 w-12 text-center">{zoom.toFixed(1)}x</span>
          <button
            onClick={() => onZoomChange(Math.min(5, zoom + 0.5))}
            className="p-1 text-gray-400 hover:text-white"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
          </button>
        </div>
      </div>

      {/* Timeline */}
      <div
        ref={containerRef}
        className="relative h-32 overflow-x-auto cursor-crosshair"
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
      >
        <div style={{ width: timelineWidth, minWidth: '100%' }} className="relative h-full">
          {/* Time Markers */}
          <div className="absolute top-0 left-0 right-0 h-6 bg-gray-900 border-b border-gray-700">
            {getTimeMarkers().map((marker) => (
              <div
                key={marker.time}
                className="absolute top-0 h-full flex flex-col justify-end"
                style={{ left: timeToX(marker.time) }}
              >
                <span className="text-[10px] text-gray-500 px-1">{marker.label}</span>
                <div className="w-px h-2 bg-gray-600" />
              </div>
            ))}
          </div>

          {/* Clips Track */}
          <div className="absolute top-8 left-0 right-0 h-10 bg-gray-850">
            {clips.map((clip) => (
              <div
                key={clip.id}
                className={`absolute top-1 h-8 rounded cursor-move ${
                  selectedClipId === clip.id
                    ? 'bg-purple-600 ring-2 ring-purple-400'
                    : 'bg-purple-700/70 hover:bg-purple-600/80'
                }`}
                style={{
                  left: timeToX(clip.startTime),
                  width: timeToX(clip.endTime - clip.startTime),
                }}
                onMouseDown={(e) => handleClipMouseDown(e, clip)}
              >
                {/* Start Handle */}
                <div
                  className="absolute left-0 top-0 bottom-0 w-2 bg-purple-400 rounded-l cursor-ew-resize hover:bg-purple-300"
                  onMouseDown={(e) => handleClipHandleMouseDown(e, clip.id, 'start')}
                />
                {/* End Handle */}
                <div
                  className="absolute right-0 top-0 bottom-0 w-2 bg-purple-400 rounded-r cursor-ew-resize hover:bg-purple-300"
                  onMouseDown={(e) => handleClipHandleMouseDown(e, clip.id, 'end')}
                />
                {/* Label */}
                <span className="absolute inset-0 flex items-center justify-center text-xs text-white truncate px-3">
                  {clip.label || `Clip ${clips.indexOf(clip) + 1}`}
                </span>
              </div>
            ))}
          </div>

          {/* Captions Track */}
          <div className="absolute top-20 left-0 right-0 h-6 bg-gray-850">
            {captions.map((caption) => (
              <div
                key={caption.id}
                className="absolute top-0 h-5 bg-yellow-600/50 hover:bg-yellow-600/70 rounded text-[10px] text-white flex items-center px-1 overflow-hidden"
                style={{
                  left: timeToX(caption.startTime),
                  width: Math.max(20, timeToX(caption.endTime - caption.startTime)),
                }}
              >
                {caption.text}
              </div>
            ))}
          </div>

          {/* Playhead */}
          <div
            className="absolute top-0 bottom-0 w-0.5 bg-red-500 pointer-events-none z-10"
            style={{ left: timeToX(currentTime) }}
          >
            <div className="absolute -top-0 -left-1.5 w-3 h-3 bg-red-500 rounded-sm" />
          </div>
        </div>
      </div>
    </div>
  );
}

function formatTimeShort(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}
