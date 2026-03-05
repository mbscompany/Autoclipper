'use client';

import type { Clip } from './VideoEditor';

interface ClipControlsProps {
  clips: Clip[];
  selectedClipId: string | null;
  onSelectClip: (id: string | null) => void;
  onCreateClip: () => void;
  onUpdateClip: (id: string, updates: Partial<Clip>) => void;
  onDeleteClip: (id: string) => void;
  onSeekTo: (time: number) => void;
  duration: number;
}

export function ClipControls({
  clips,
  selectedClipId,
  onSelectClip,
  onCreateClip,
  onUpdateClip,
  onDeleteClip,
  onSeekTo,
  duration,
}: ClipControlsProps) {
  const selectedClip = clips.find((c) => c.id === selectedClipId);

  return (
    <div className="p-4">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-white font-medium">Clips</h3>
        <button
          onClick={onCreateClip}
          className="px-3 py-1.5 bg-purple-600 hover:bg-purple-700 text-white text-sm rounded flex items-center gap-1"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
          New Clip
        </button>
      </div>

      {/* Clip List */}
      <div className="space-y-2 mb-4">
        {clips.length === 0 ? (
          <p className="text-gray-400 text-sm text-center py-4">
            No clips yet. Create one to get started.
          </p>
        ) : (
          clips.map((clip, index) => (
            <div
              key={clip.id}
              onClick={() => onSelectClip(clip.id)}
              className={`p-3 rounded cursor-pointer ${
                selectedClipId === clip.id
                  ? 'bg-purple-600/30 border border-purple-500'
                  : 'bg-gray-700 hover:bg-gray-600'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-white text-sm font-medium">
                  {clip.label || `Clip ${index + 1}`}
                </span>
                <span className="text-gray-400 text-xs">
                  {formatDuration(clip.endTime - clip.startTime)}
                </span>
              </div>
              <div className="text-gray-400 text-xs mt-1">
                {formatTime(clip.startTime)} - {formatTime(clip.endTime)}
              </div>
            </div>
          ))
        )}
      </div>

      {/* Selected Clip Editor */}
      {selectedClip && (
        <div className="border-t border-gray-700 pt-4">
          <h4 className="text-white text-sm font-medium mb-3">Edit Clip</h4>
          
          {/* Label */}
          <div className="mb-3">
            <label className="text-gray-400 text-xs block mb-1">Label</label>
            <input
              type="text"
              value={selectedClip.label || ''}
              onChange={(e) =>
                onUpdateClip(selectedClip.id, { label: e.target.value })
              }
              placeholder="Clip name..."
              className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded text-white text-sm"
            />
          </div>

          {/* Time Inputs */}
          <div className="grid grid-cols-2 gap-3 mb-3">
            <div>
              <label className="text-gray-400 text-xs block mb-1">Start</label>
              <TimeInput
                value={selectedClip.startTime}
                onChange={(time) => {
                  if (time < selectedClip.endTime - 1) {
                    onUpdateClip(selectedClip.id, { startTime: time });
                  }
                }}
                max={selectedClip.endTime - 1}
              />
            </div>
            <div>
              <label className="text-gray-400 text-xs block mb-1">End</label>
              <TimeInput
                value={selectedClip.endTime}
                onChange={(time) => {
                  if (time > selectedClip.startTime + 1 && time <= duration) {
                    onUpdateClip(selectedClip.id, { endTime: time });
                  }
                }}
                max={duration}
              />
            </div>
          </div>

          {/* Quick Actions */}
          <div className="flex gap-2 mb-3">
            <button
              onClick={() => onSeekTo(selectedClip.startTime)}
              className="flex-1 px-2 py-1.5 bg-gray-700 hover:bg-gray-600 text-white text-xs rounded"
            >
              Go to Start
            </button>
            <button
              onClick={() => onSeekTo(selectedClip.endTime)}
              className="flex-1 px-2 py-1.5 bg-gray-700 hover:bg-gray-600 text-white text-xs rounded"
            >
              Go to End
            </button>
          </div>

          {/* Delete */}
          <button
            onClick={() => onDeleteClip(selectedClip.id)}
            className="w-full px-3 py-2 bg-red-600/30 hover:bg-red-600/50 text-red-400 text-sm rounded"
          >
            Delete Clip
          </button>
        </div>
      )}
    </div>
  );
}

interface TimeInputProps {
  value: number;
  onChange: (value: number) => void;
  max: number;
}

function TimeInput({ value, onChange, max }: TimeInputProps) {
  const mins = Math.floor(value / 60);
  const secs = Math.floor(value % 60);
  const ms = Math.floor((value % 1) * 100);

  const handleChange = (field: 'mins' | 'secs' | 'ms', newValue: number) => {
    let newTime: number;
    if (field === 'mins') {
      newTime = newValue * 60 + secs + ms / 100;
    } else if (field === 'secs') {
      newTime = mins * 60 + newValue + ms / 100;
    } else {
      newTime = mins * 60 + secs + newValue / 100;
    }
    onChange(Math.max(0, Math.min(max, newTime)));
  };

  return (
    <div className="flex items-center gap-1">
      <input
        type="number"
        value={mins}
        onChange={(e) => handleChange('mins', parseInt(e.target.value) || 0)}
        min={0}
        className="w-10 px-1 py-2 bg-gray-700 border border-gray-600 rounded text-white text-sm text-center"
      />
      <span className="text-gray-400">:</span>
      <input
        type="number"
        value={secs}
        onChange={(e) => handleChange('secs', parseInt(e.target.value) || 0)}
        min={0}
        max={59}
        className="w-10 px-1 py-2 bg-gray-700 border border-gray-600 rounded text-white text-sm text-center"
      />
      <span className="text-gray-400">.</span>
      <input
        type="number"
        value={ms}
        onChange={(e) => handleChange('ms', parseInt(e.target.value) || 0)}
        min={0}
        max={99}
        className="w-10 px-1 py-2 bg-gray-700 border border-gray-600 rounded text-white text-sm text-center"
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

function formatDuration(seconds: number): string {
  if (seconds < 60) {
    return `${Math.round(seconds)}s`;
  }
  const mins = Math.floor(seconds / 60);
  const secs = Math.round(seconds % 60);
  return `${mins}m ${secs}s`;
}
