'use client';

import { useState, useRef, useEffect, useCallback } from 'react';
import { VideoPlayer } from './VideoPlayer';
import { Timeline } from './Timeline';
import { ClipControls } from './ClipControls';
import { CaptionEditor } from './CaptionEditor';
import { ExportPanel } from './ExportPanel';

export interface Clip {
  id: string;
  startTime: number;
  endTime: number;
  label?: string;
}

export interface Caption {
  id: string;
  text: string;
  startTime: number;
  endTime: number;
  words?: { word: string; start: number; end: number }[];
}

interface VideoEditorProps {
  projectId: string;
  videoUrl: string;
  initialClips?: Clip[];
  initialCaptions?: Caption[];
  duration: number;
  onSave?: (clips: Clip[], captions: Caption[]) => void;
}

export function VideoEditor({
  projectId,
  videoUrl,
  initialClips = [],
  initialCaptions = [],
  duration,
  onSave,
}: VideoEditorProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [currentTime, setCurrentTime] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [clips, setClips] = useState<Clip[]>(initialClips);
  const [captions, setCaptions] = useState<Caption[]>(initialCaptions);
  const [selectedClipId, setSelectedClipId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'clips' | 'captions' | 'export'>('clips');
  const [zoom, setZoom] = useState(1);

  const selectedClip = clips.find((c) => c.id === selectedClipId);

  // Sync video time
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    const handleTimeUpdate = () => {
      setCurrentTime(video.currentTime);
    };

    const handlePlay = () => setIsPlaying(true);
    const handlePause = () => setIsPlaying(false);

    video.addEventListener('timeupdate', handleTimeUpdate);
    video.addEventListener('play', handlePlay);
    video.addEventListener('pause', handlePause);

    return () => {
      video.removeEventListener('timeupdate', handleTimeUpdate);
      video.removeEventListener('play', handlePlay);
      video.removeEventListener('pause', handlePause);
    };
  }, []);

  const seekTo = useCallback((time: number) => {
    if (videoRef.current) {
      videoRef.current.currentTime = Math.max(0, Math.min(time, duration));
    }
  }, [duration]);

  const togglePlay = useCallback(() => {
    if (videoRef.current) {
      if (isPlaying) {
        videoRef.current.pause();
      } else {
        videoRef.current.play();
      }
    }
  }, [isPlaying]);

  const createClip = useCallback(() => {
    const newClip: Clip = {
      id: `clip-${Date.now()}`,
      startTime: Math.max(0, currentTime - 5),
      endTime: Math.min(duration, currentTime + 25),
    };
    setClips((prev) => [...prev, newClip]);
    setSelectedClipId(newClip.id);
  }, [currentTime, duration]);

  const updateClip = useCallback((id: string, updates: Partial<Clip>) => {
    setClips((prev) =>
      prev.map((clip) => (clip.id === id ? { ...clip, ...updates } : clip))
    );
  }, []);

  const deleteClip = useCallback((id: string) => {
    setClips((prev) => prev.filter((clip) => clip.id !== id));
    if (selectedClipId === id) {
      setSelectedClipId(null);
    }
  }, [selectedClipId]);

  const updateCaption = useCallback((id: string, updates: Partial<Caption>) => {
    setCaptions((prev) =>
      prev.map((caption) => (caption.id === id ? { ...caption, ...updates } : caption))
    );
  }, []);

  const handleSave = useCallback(() => {
    onSave?.(clips, captions);
  }, [clips, captions, onSave]);

  // Get active caption for current time
  const activeCaption = captions.find(
    (c) => currentTime >= c.startTime && currentTime <= c.endTime
  );

  return (
    <div className="flex flex-col h-full bg-gray-900">
      {/* Top Bar */}
      <div className="flex items-center justify-between px-4 py-2 bg-gray-800 border-b border-gray-700">
        <div className="flex items-center gap-4">
          <h2 className="text-lg font-semibold text-white">Video Editor</h2>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setActiveTab('clips')}
              className={`px-3 py-1 text-sm rounded ${
                activeTab === 'clips'
                  ? 'bg-purple-600 text-white'
                  : 'text-gray-400 hover:text-white'
              }`}
            >
              Clips
            </button>
            <button
              onClick={() => setActiveTab('captions')}
              className={`px-3 py-1 text-sm rounded ${
                activeTab === 'captions'
                  ? 'bg-purple-600 text-white'
                  : 'text-gray-400 hover:text-white'
              }`}
            >
              Captions
            </button>
            <button
              onClick={() => setActiveTab('export')}
              className={`px-3 py-1 text-sm rounded ${
                activeTab === 'export'
                  ? 'bg-purple-600 text-white'
                  : 'text-gray-400 hover:text-white'
              }`}
            >
              Export
            </button>
          </div>
        </div>
        <button
          onClick={handleSave}
          className="px-4 py-1.5 bg-green-600 hover:bg-green-700 text-white text-sm rounded font-medium"
        >
          Save Changes
        </button>
      </div>

      {/* Main Content */}
      <div className="flex flex-1 overflow-hidden">
        {/* Video Preview */}
        <div className="flex-1 flex flex-col">
          <div className="flex-1 flex items-center justify-center bg-black p-4">
            <VideoPlayer
              ref={videoRef}
              src={videoUrl}
              caption={activeCaption}
            />
          </div>

          {/* Playback Controls */}
          <div className="flex items-center justify-center gap-4 py-3 bg-gray-800">
            <button
              onClick={() => seekTo(currentTime - 5)}
              className="p-2 text-gray-400 hover:text-white"
              title="Back 5s"
            >
              <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
                <path d="M8.445 14.832A1 1 0 0010 14v-2.798l5.445 3.63A1 1 0 0017 14V6a1 1 0 00-1.555-.832L10 8.798V6a1 1 0 00-1.555-.832l-6 4a1 1 0 000 1.664l6 4z" />
              </svg>
            </button>
            <button
              onClick={togglePlay}
              className="p-3 bg-purple-600 hover:bg-purple-700 rounded-full text-white"
            >
              {isPlaying ? (
                <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zM7 8a1 1 0 012 0v4a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v4a1 1 0 102 0V8a1 1 0 00-1-1z" clipRule="evenodd" />
                </svg>
              ) : (
                <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM9.555 7.168A1 1 0 008 8v4a1 1 0 001.555.832l3-2a1 1 0 000-1.664l-3-2z" clipRule="evenodd" />
                </svg>
              )}
            </button>
            <button
              onClick={() => seekTo(currentTime + 5)}
              className="p-2 text-gray-400 hover:text-white"
              title="Forward 5s"
            >
              <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
                <path d="M4.555 5.168A1 1 0 003 6v8a1 1 0 001.555.832L10 11.202V14a1 1 0 001.555.832l6-4a1 1 0 000-1.664l-6-4A1 1 0 0010 6v2.798L4.555 5.168z" />
              </svg>
            </button>
            <span className="text-white font-mono text-sm ml-4">
              {formatTime(currentTime)} / {formatTime(duration)}
            </span>
          </div>
        </div>

        {/* Right Panel */}
        <div className="w-80 bg-gray-800 border-l border-gray-700 overflow-y-auto">
          {activeTab === 'clips' && (
            <ClipControls
              clips={clips}
              selectedClipId={selectedClipId}
              onSelectClip={setSelectedClipId}
              onCreateClip={createClip}
              onUpdateClip={updateClip}
              onDeleteClip={deleteClip}
              onSeekTo={seekTo}
              duration={duration}
            />
          )}
          {activeTab === 'captions' && (
            <CaptionEditor
              captions={captions}
              currentTime={currentTime}
              onUpdateCaption={updateCaption}
              onSeekTo={seekTo}
            />
          )}
          {activeTab === 'export' && (
            <ExportPanel
              projectId={projectId}
              clips={clips}
              selectedClipId={selectedClipId}
            />
          )}
        </div>
      </div>

      {/* Timeline */}
      <Timeline
        duration={duration}
        currentTime={currentTime}
        clips={clips}
        captions={captions}
        selectedClipId={selectedClipId}
        zoom={zoom}
        onSeek={seekTo}
        onSelectClip={setSelectedClipId}
        onUpdateClip={updateClip}
        onZoomChange={setZoom}
      />
    </div>
  );
}

function formatTime(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  const ms = Math.floor((seconds % 1) * 100);
  return `${mins}:${secs.toString().padStart(2, '0')}.${ms.toString().padStart(2, '0')}`;
}
