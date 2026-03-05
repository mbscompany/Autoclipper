'use client';

import { useState } from 'react';
import type { Caption } from './VideoEditor';

interface CaptionEditorProps {
  captions: Caption[];
  currentTime: number;
  onUpdateCaption: (id: string, updates: Partial<Caption>) => void;
  onSeekTo: (time: number) => void;
}

export function CaptionEditor({
  captions,
  currentTime,
  onUpdateCaption,
  onSeekTo,
}: CaptionEditorProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editText, setEditText] = useState('');

  const sortedCaptions = [...captions].sort((a, b) => a.startTime - b.startTime);

  const startEditing = (caption: Caption) => {
    setEditingId(caption.id);
    setEditText(caption.text);
  };

  const saveEdit = () => {
    if (editingId) {
      onUpdateCaption(editingId, { text: editText });
      setEditingId(null);
      setEditText('');
    }
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditText('');
  };

  const isActive = (caption: Caption) =>
    currentTime >= caption.startTime && currentTime <= caption.endTime;

  return (
    <div className="p-4">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-white font-medium">Captions</h3>
        <span className="text-xs text-gray-400">{captions.length} segments</span>
      </div>

      {captions.length === 0 ? (
        <div className="text-center py-8">
          <svg
            className="w-12 h-12 mx-auto text-gray-600 mb-3"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={1.5}
              d="M7 8h10M7 12h4m1 8l-4-4H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-3l-4 4z"
            />
          </svg>
          <p className="text-gray-400 text-sm mb-2">No captions yet</p>
          <p className="text-gray-500 text-xs">
            Generate captions from the project settings
          </p>
        </div>
      ) : (
        <div className="space-y-2 max-h-[calc(100vh-300px)] overflow-y-auto">
          {sortedCaptions.map((caption) => (
            <div
              key={caption.id}
              className={`p-3 rounded cursor-pointer transition-colors ${
                isActive(caption)
                  ? 'bg-yellow-600/30 border border-yellow-500'
                  : 'bg-gray-700 hover:bg-gray-600'
              }`}
              onClick={() => onSeekTo(caption.startTime)}
            >
              {/* Timestamp */}
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs text-gray-400">
                  {formatTime(caption.startTime)} - {formatTime(caption.endTime)}
                </span>
                {isActive(caption) && (
                  <span className="text-xs text-yellow-400 font-medium">Active</span>
                )}
              </div>

              {/* Caption Text */}
              {editingId === caption.id ? (
                <div className="space-y-2">
                  <textarea
                    value={editText}
                    onChange={(e) => setEditText(e.target.value)}
                    className="w-full px-2 py-1 bg-gray-800 border border-gray-600 rounded text-white text-sm resize-none"
                    rows={2}
                    autoFocus
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        saveEdit();
                      } else if (e.key === 'Escape') {
                        cancelEdit();
                      }
                    }}
                  />
                  <div className="flex gap-2">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        saveEdit();
                      }}
                      className="px-2 py-1 bg-green-600 hover:bg-green-700 text-white text-xs rounded"
                    >
                      Save
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        cancelEdit();
                      }}
                      className="px-2 py-1 bg-gray-600 hover:bg-gray-500 text-white text-xs rounded"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex items-start justify-between gap-2">
                  <p className="text-white text-sm flex-1">{caption.text}</p>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      startEditing(caption);
                    }}
                    className="p-1 text-gray-400 hover:text-white"
                    title="Edit caption"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"
                      />
                    </svg>
                  </button>
                </div>
              )}

              {/* Word-level timestamps preview */}
              {caption.words && caption.words.length > 0 && !editingId && (
                <div className="mt-2 flex flex-wrap gap-1">
                  {caption.words.slice(0, 5).map((word, idx) => (
                    <span
                      key={idx}
                      className={`text-xs px-1 rounded ${
                        currentTime >= word.start && currentTime <= word.end
                          ? 'bg-yellow-500 text-black'
                          : 'bg-gray-600 text-gray-300'
                      }`}
                    >
                      {word.word}
                    </span>
                  ))}
                  {caption.words.length > 5 && (
                    <span className="text-xs text-gray-500">
                      +{caption.words.length - 5} more
                    </span>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Caption Style Settings */}
      {captions.length > 0 && (
        <div className="mt-4 pt-4 border-t border-gray-700">
          <h4 className="text-white text-sm font-medium mb-3">Caption Style</h4>
          <div className="space-y-3">
            <div>
              <label className="text-gray-400 text-xs block mb-1">Font Size</label>
              <select className="w-full px-2 py-1.5 bg-gray-700 border border-gray-600 rounded text-white text-sm">
                <option value="small">Small</option>
                <option value="medium">Medium</option>
                <option value="large" selected>Large</option>
                <option value="xl">Extra Large</option>
              </select>
            </div>
            <div>
              <label className="text-gray-400 text-xs block mb-1">Position</label>
              <select className="w-full px-2 py-1.5 bg-gray-700 border border-gray-600 rounded text-white text-sm">
                <option value="bottom" selected>Bottom</option>
                <option value="center">Center</option>
                <option value="top">Top</option>
              </select>
            </div>
            <div>
              <label className="text-gray-400 text-xs block mb-1">Animation</label>
              <select className="w-full px-2 py-1.5 bg-gray-700 border border-gray-600 rounded text-white text-sm">
                <option value="none">None</option>
                <option value="highlight" selected>Word Highlight</option>
                <option value="karaoke">Karaoke</option>
                <option value="bounce">Bounce</option>
              </select>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function formatTime(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}
